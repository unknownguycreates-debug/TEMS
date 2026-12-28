package org.tems.account;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.Base64;
import java.util.HexFormat;
import java.util.UUID;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.session.FindByIndexNameSessionRepository;
import org.springframework.session.Session;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.tems.account.LoginToken.Purpose;
import org.tems.common.AuditLog;
import org.tems.common.Problem;
import org.tems.common.TemsProperties;
import org.tems.mail.Outbox;

/** Passwords, invites and signed-in devices. */
@Service
@Transactional
public class AccountService {
    static final int MAX_FAILED_LOGINS = 5;
    static final Duration LOCK = Duration.ofMinutes(15);
    private static final Duration BETWEEN_RESETS = Duration.ofMinutes(2);

    private final UserRepository users;
    private final LoginTokenRepository tokens;
    private final PasswordEncoder passwords;
    private final FindByIndexNameSessionRepository<? extends Session> sessions;
    private final Outbox outbox;
    private final AuditLog audit;
    private final TemsProperties settings;
    private final Clock clock;
    private final SecureRandom random = new SecureRandom();
    /** Checked when no such login exists, so the answer takes equally long and does not reveal who is a member. */
    private final String decoyHash;

    AccountService(UserRepository users, LoginTokenRepository tokens, PasswordEncoder passwords, FindByIndexNameSessionRepository<? extends Session> sessions,
            Outbox outbox, AuditLog audit, TemsProperties settings, Clock clock) {
        this.users = users;
        this.tokens = tokens;
        this.passwords = passwords;
        this.sessions = sessions;
        this.outbox = outbox;
        this.audit = audit;
        this.settings = settings;
        this.clock = clock;
        this.decoyHash = passwords.encode(UUID.randomUUID().toString());
    }

    /**
     * Returns the user when the login and password are right, or null. Every refusal looks the same from outside.
     * It returns instead of throwing, because an exception would undo the count of failed logins.
     */
    public User checkPassword(String login, String password) {
        Instant now = clock.instant();
        User user = users.findForLogin(login.strip()).orElse(null);
        boolean canSignIn = user != null && user.isActive() && user.getPasswordHash() != null;
        boolean right = passwords.matches(password, canSignIn ? user.getPasswordHash() : decoyHash);
        if (!canSignIn || (user.getLockedUntil() != null && now.isBefore(user.getLockedUntil()))) return null;
        if (!right) {
            int failed = user.getFailedLogins() + 1;
            boolean lock = failed >= MAX_FAILED_LOGINS;
            user.setFailedLogins(lock ? 0 : failed);
            user.setLockedUntil(lock ? now.plus(LOCK) : null);
            if (lock) audit.add(null, "login locked", user.getEmail());
            return null;
        }
        user.setFailedLogins(0);
        user.setLockedUntil(null);
        return user;
    }

    /** Creates a login without a password. The person sets one through the emailed link. */
    public User create(String email, Role role) {
        checkEmailIsFree(email);
        return users.save(new User(email, role, clock.instant()));
    }

    public void invite(User user, String name) {
        if (!user.isActive()) throw Problem.invalid("This login is switched off. Switch it on first.");
        if (user.getPasswordHash() != null) throw Problem.invalid(name + " has already set a password.");
        sendLink(user, Purpose.INVITE, "Your IEEE student branch portal login", """
                Hello %s,

                You now have a login for the IEEE Student Branch Management Portal. Open this link to set your password:

                %s

                The link works once, for 7 days. After that, ask the Faculty Advisor for a new one.
                """, name);
    }

    /** Sends a link if this email or college ID belongs to an active login. The caller never learns whether it does. */
    public void forgotPassword(String login) {
        users.findForLogin(login.strip()).filter(User::isActive).ifPresent(user -> {
            if (tokens.existsByUserIdAndPurposeAndCreatedAtAfter(user.getId(), Purpose.RESET, clock.instant().minus(BETWEEN_RESETS))) return;
            sendLink(user, Purpose.RESET, "Set a new password", """
                    Hello,

                    Someone asked for a new password for your login on the IEEE Student Branch Management Portal. Open this link to set one:

                    %2$s

                    The link works once, for 30 minutes. If you did not ask for this, ignore this email. Your password stays the same.
                    """, "");
        });
    }

    private void sendLink(User user, Purpose purpose, String subject, String body, String name) {
        Instant now = clock.instant();
        // Only links of the same kind, or anyone could cancel a member's invite by asking for a new password.
        tokens.cancelEarlier(user.getId(), purpose, now);
        byte[] bytes = new byte[32];
        random.nextBytes(bytes);
        String token = Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
        tokens.save(new LoginToken(user, hash(token), purpose, now));
        // The part after # never leaves the browser, so the token does not end up in server logs.
        outbox.add(user.getEmail(), subject, body.formatted(name, settings.website() + "/set-password#" + token));
    }

    /** The email address a link belongs to, so the person sees which login they are setting a password for. */
    public String emailForLink(String token) {
        return workingToken(token).getUser().getEmail();
    }

    /** Sets the password, and signs the person out everywhere in case someone else knew the old one. */
    public void setPasswordWithLink(String token, String password) {
        LoginToken link = workingToken(token);
        setPassword(link.getUser(), password);
        audit.add(link.getUser().getId(), link.getPurpose() == Purpose.INVITE ? "password set" : "password reset", link.getUser().getEmail());
    }

    public void changePassword(UUID userId, String current, String next) {
        User user = users.findById(userId).orElseThrow();
        if (!passwords.matches(current, user.getPasswordHash())) throw Problem.invalid("Your current password is not right.");
        setPassword(user, next);
        audit.add(userId, "password changed", user.getEmail());
    }

    void setPassword(User user, String password) {
        if (password.length() < 10) throw Problem.invalid("Use at least 10 characters for the password.");
        // The scrambling method ignores everything after 72 bytes.
        if (password.getBytes(StandardCharsets.UTF_8).length > 72) throw Problem.invalid("This password is too long. Use at most 72 characters.");
        if (password.equalsIgnoreCase(user.getEmail())) throw Problem.invalid("Do not use your email as the password.");
        user.setPasswordHash(passwords.encode(password));
        user.setFailedLogins(0);
        user.setLockedUntil(null);
        tokens.cancelAll(user.getId(), clock.instant());
        signOutEverywhere(user.getId());
    }

    /** The old address is told, so nobody can quietly take over a login by changing its email. */
    public void changeEmail(User user, String email) {
        if (user.getEmail().equals(email)) return;
        if (!user.getEmail().equalsIgnoreCase(email)) checkEmailIsFree(email);
        outbox.add(user.getEmail(), "Your portal email was changed", """
                Hello,

                The email of your IEEE Student Branch Management Portal login was changed to %s. If you did not expect this, tell the Faculty Advisor.
                """.formatted(email));
        user.setEmail(email);
        // Links sent to the old address must not open the login any more.
        tokens.cancelAll(user.getId(), clock.instant());
    }

    public void setActive(User user, boolean active) {
        user.setActive(active);
        if (!active) {
            tokens.cancelAll(user.getId(), clock.instant());
            signOutEverywhere(user.getId());
        }
    }

    private void signOutEverywhere(UUID userId) {
        sessions.findByPrincipalName(userId.toString()).keySet().forEach(sessions::deleteById);
    }

    private void checkEmailIsFree(String email) {
        if (users.existsByEmailIgnoreCase(email)) throw Problem.taken("Another login already uses " + email + ".");
    }

    private LoginToken workingToken(String token) {
        return tokens.findByTokenHash(hash(token)).filter(t -> t.worksAt(clock.instant()))
                .orElseThrow(() -> Problem.invalid("This link has expired or was already used. Ask for a new one."));
    }

    private static String hash(String token) {
        try {
            return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(token.getBytes(StandardCharsets.UTF_8)));
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }
}
