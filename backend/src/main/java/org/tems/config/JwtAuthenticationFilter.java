package org.tems.config;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.filter.OncePerRequestFilter;
import org.tems.service.TokenService;

/** Reads the token of each request. The role comes from the database, so a change to it counts at once. */
class JwtAuthenticationFilter extends OncePerRequestFilter {
    private final TokenService tokens;

    JwtAuthenticationFilter(TokenService tokens) {
        this.tokens = tokens;
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain) throws ServletException, IOException {
        tokens.userOf(request).ifPresent(user -> {
            var context = SecurityContextHolder.createEmptyContext();
            context.setAuthentication(UsernamePasswordAuthenticationToken.authenticated(user.getId().toString(), null, user.getRole().authorities()));
            SecurityContextHolder.setContext(context);
        });
        chain.doFilter(request, response);
    }
}
