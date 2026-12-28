package org.tems.mail;

import java.time.Clock;
import java.time.OffsetDateTime;
import java.util.UUID;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;

/** Queues an email. It is saved together with the change that caused it, and sent a few seconds later. */
@Component
public class Outbox {
    private final JdbcClient jdbc;
    private final Clock clock;

    Outbox(JdbcClient jdbc, Clock clock) {
        this.jdbc = jdbc;
        this.clock = clock;
    }

    public void add(String recipient, String subject, String body) {
        var now = OffsetDateTime.now(clock);
        jdbc.sql("insert into email_outbox (id, recipient, subject, body, status, next_attempt, created_at) values (?, ?, ?, ?, 'PENDING', ?, ?)")
                .params(UUID.randomUUID(), recipient, subject, body, now, now).update();
    }
}
