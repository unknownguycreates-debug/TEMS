package org.tems.config;

import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.config.annotation.web.configurers.CsrfConfigurer;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.security.crypto.factory.PasswordEncoderFactories;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.AnonymousAuthenticationFilter;
import org.tems.service.TokenService;

/** Everything needs a login except the few addresses listed here. Who may do what is written on each controller method. */
@Configuration
@EnableMethodSecurity
class SecurityConfig {
    @Bean
    SecurityFilterChain security(HttpSecurity http, TokenService tokens) throws Exception {
        return http
                .authorizeHttpRequests(a -> a
                        .requestMatchers(HttpMethod.GET, "/api/health", "/api/auth/me").permitAll()
                        .requestMatchers(HttpMethod.POST, "/api/auth/login", "/api/auth/forgot", "/api/auth/link", "/api/auth/password").permitAll()
                        .anyRequest().authenticated())
                // Other websites cannot send requests in a member's name: the page must repeat a token from a cookie that only it can read.
                .csrf(CsrfConfigurer::spa)
                .sessionManagement(s -> s.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                .addFilterBefore(new JwtAuthenticationFilter(tokens), AnonymousAuthenticationFilter.class)
                .requestCache(AbstractHttpConfigurer::disable)
                .formLogin(AbstractHttpConfigurer::disable)
                .httpBasic(AbstractHttpConfigurer::disable)
                .logout(l -> l.logoutUrl("/api/auth/logout").addLogoutHandler((request, response, auth) -> tokens.end(request, response))
                        .logoutSuccessHandler((request, response, auth) -> response.setStatus(HttpStatus.NO_CONTENT.value())))
                .exceptionHandling(e -> e
                        .authenticationEntryPoint((request, response, x) -> refuse(response, HttpStatus.UNAUTHORIZED, "Please sign in."))
                        .accessDeniedHandler((request, response, x) -> refuse(response, HttpStatus.FORBIDDEN, "You do not have access to this.")))
                .build();
    }

    private static void refuse(HttpServletResponse response, HttpStatus status, String message) throws IOException {
        response.setStatus(status.value());
        response.setContentType(MediaType.APPLICATION_JSON_VALUE);
        response.setCharacterEncoding("UTF-8");
        response.getWriter().write("{\"error\":\"" + message + "\"}");
    }

    @Bean
    PasswordEncoder passwordEncoder() {
        return PasswordEncoderFactories.createDelegatingPasswordEncoder();
    }

    /** Sign-in goes through AuthController. This only stops Spring Boot from creating its default user. */
    @Bean
    UserDetailsService noDefaultUser() {
        return name -> {
            throw new UsernameNotFoundException(name);
        };
    }
}
