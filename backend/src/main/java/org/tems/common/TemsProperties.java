package org.tems.common;

import org.springframework.boot.context.properties.ConfigurationProperties;

@ConfigurationProperties("tems")
public record TemsProperties(String website, String mailFrom, boolean sendEmails, FirstAdvisor firstAdvisor) {
    public record FirstAdvisor(String email, String name) {}
}
