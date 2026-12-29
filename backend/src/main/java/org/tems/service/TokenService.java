package org.tems.service;

import jakarta.servlet.http.Cookie;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.nio.charset.StandardCharsets;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.Arrays;
import java.util.Optional;
import java.util.UUID;
import javax.crypto.SecretKey;
import javax.crypto.spec.SecretKeySpec;
import org.springframework.http.HttpHeaders;
import org.springframework.http.ResponseCookie;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.JwsHeader;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.jwt.JwtClaimsSet;
import org.springframework.security.oauth2.jwt.JwtEncoder;
import org.springframework.security.oauth2.jwt.JwtEncoderParameters;
import org.springframework.security.oauth2.jwt.JwtException;
import org.springframework.security.oauth2.jwt.JwtTimestampValidator;
import org.springframework.security.oauth2.jwt.NimbusJwtDecoder;
import org.springframework.security.oauth2.jwt.NimbusJwtEncoder;
import org.springframework.stereotype.Service;
import org.tems.config.TemsProperties;
import org.tems.dao.RevokedTokenDao;
import org.tems.entity.User;
import org.tems.repository.UserRepository;

/**
 * Logins as JSON Web Tokens. The token travels in a cookie that page scripts cannot read.
 * A good signature is not enough: the account must still be on, and the token not ended by a sign-out or a new password.
 */
@Service
public class TokenService {
    public static final String COOKIE = "TEMS_TOKEN";

    private final UserRepository users;
    private final RevokedTokenDao revoked;
    private final Clock clock;
    private final Duration validFor;
    private final boolean secureCookie;
    private final JwtEncoder encoder;
    private final NimbusJwtDecoder decoder;

    TokenService(UserRepository users, RevokedTokenDao revoked, Clock clock, TemsProperties settings) {
        this.users = users;
        this.revoked = revoked;
        this.clock = clock;
        this.validFor = settings.jwt().validFor();
        this.secureCookie = settings.jwt().secureCookie();
        byte[] secret = settings.jwt().secret().getBytes(StandardCharsets.UTF_8);
        if (secret.length < 32) throw new IllegalStateException("JWT_SECRET must be at least 32 characters long.");
        SecretKey key = new SecretKeySpec(secret, "HmacSHA256");
        this.encoder = NimbusJwtEncoder.withSecretKey(key).build();
        this.decoder = NimbusJwtDecoder.withSecretKey(key).macAlgorithm(MacAlgorithm.HS256).build();
        var times = new JwtTimestampValidator();
        times.setClock(clock);
        decoder.setJwtValidator(times);
    }

    /** Signs this browser in. */
    public void issue(User user, HttpServletResponse response) {
        Instant now = clock.instant();
        var claims = JwtClaimsSet.builder()
                .id(UUID.randomUUID().toString())
                .subject(user.getId().toString())
                .issuedAt(now)
                .expiresAt(now.plus(validFor))
                .claim("ver", user.getTokenVersion())
                .build();
        String token = encoder.encode(JwtEncoderParameters.from(JwsHeader.with(MacAlgorithm.HS256).build(), claims)).getTokenValue();
        setCookie(response, token, validFor);
    }

    /** The person this request is signed in as, if its token is still good. */
    public Optional<User> userOf(HttpServletRequest request) {
        return read(request)
                .filter(jwt -> !revoked.contains(UUID.fromString(jwt.getId())))
                .flatMap(jwt -> users.findById(UUID.fromString(jwt.getSubject()))
                        .filter(user -> user.isActive() && jwt.<Number>getClaim("ver").intValue() == user.getTokenVersion()));
    }

    /** Signs this browser out, and makes a copy of its token useless too. */
    public void end(HttpServletRequest request, HttpServletResponse response) {
        read(request).ifPresent(jwt -> revoked.add(UUID.fromString(jwt.getId()), jwt.getExpiresAt(), clock.instant()));
        clear(response);
    }

    public void clear(HttpServletResponse response) {
        setCookie(response, "", Duration.ZERO);
    }

    private Optional<Jwt> read(HttpServletRequest request) {
        Cookie[] cookies = request.getCookies();
        if (cookies == null) return Optional.empty();
        return Arrays.stream(cookies).filter(c -> c.getName().equals(COOKIE)).findFirst().flatMap(c -> {
            try {
                return Optional.of(decoder.decode(c.getValue()));
            } catch (JwtException e) {
                return Optional.empty(); // Changed, expired or not ours: the same as not signed in.
            }
        });
    }

    private void setCookie(HttpServletResponse response, String value, Duration maxAge) {
        var cookie = ResponseCookie.from(COOKIE, value).httpOnly(true).secure(secureCookie).sameSite("Lax").path("/").maxAge(maxAge).build();
        response.addHeader(HttpHeaders.SET_COOKIE, cookie.toString());
    }
}
