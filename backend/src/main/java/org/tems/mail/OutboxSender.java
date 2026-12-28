package org.tems.mail;

import java.time.Clock;
import java.time.OffsetDateTime;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.mail.MailException;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.tems.common.TemsProperties;

/** Sends waiting emails one by one. A failed one is tried again after 1, 2, 4... minutes, and given up after 8 tries. */
@Component
@ConditionalOnProperty("tems.send-emails")
class OutboxSender {
    private static final Logger log = LoggerFactory.getLogger(OutboxSender.class);
    private static final int MAX_ATTEMPTS = 8;

    private record Waiting(UUID id, String recipient, String subject, String body, int attempts) {}

    private final JdbcClient jdbc;
    private final JavaMailSender mail;
    private final TemsProperties settings;
    private final Clock clock;

    OutboxSender(JdbcClient jdbc, JavaMailSender mail, TemsProperties settings, Clock clock) {
        this.jdbc = jdbc;
        this.mail = mail;
        this.settings = settings;
        this.clock = clock;
    }

    @Scheduled(fixedDelay = 3000)
    void sendWaiting() {
        jdbc.sql("select id, recipient, subject, body, attempts from email_outbox where status = 'PENDING' and next_attempt <= ? order by created_at limit 20")
                .param(OffsetDateTime.now(clock)).query(Waiting.class).list().forEach(this::send);
    }

    private void send(Waiting email) {
        var message = new SimpleMailMessage();
        message.setFrom(settings.mailFrom());
        message.setTo(email.recipient());
        message.setSubject(email.subject());
        message.setText(email.body());
        var now = OffsetDateTime.now(clock);
        try {
            mail.send(message);
            jdbc.sql("update email_outbox set status = 'SENT', body = '', attempts = attempts + 1, sent_at = ? where id = ?").params(now, email.id()).update();
        } catch (MailException e) {
            boolean giveUp = email.attempts() + 1 >= MAX_ATTEMPTS;
            log.warn("Email {} was not sent, try {}{}: {}", email.id(), email.attempts() + 1, giveUp ? ", giving up" : "", e.getMessage());
            jdbc.sql("update email_outbox set status = ?, attempts = attempts + 1, next_attempt = ?, body = case when ? then '' else body end where id = ?")
                    .params(giveUp ? "FAILED" : "PENDING", now.plusMinutes(1L << email.attempts()), giveUp, email.id()).update();
        }
    }
}
