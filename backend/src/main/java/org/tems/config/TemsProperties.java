package org.tems.config;

import java.time.Duration;
import org.springframework.boot.context.properties.ConfigurationProperties;

@ConfigurationProperties("tems")
public record TemsProperties(String website, String mailFrom, boolean sendEmails, String filesDir, String zone, FirstAdvisor firstAdvisor, Jwt jwt) {
    public record Jwt(String secret, Duration validFor, boolean secureCookie) {}

    public record FirstAdvisor(String email, String name) {}
}
