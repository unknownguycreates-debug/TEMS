package org.tems.dao;

import java.time.Clock;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

/** The email queue. An email is saved together with the change that caused it, and sent a few seconds later. */
@Repository
public class EmailOutboxDao {
    public record Waiting(UUID id, String recipient, String subject, String body, int attempts) {}

    private final JdbcClient jdbc;
    private final Clock clock;

    EmailOutboxDao(JdbcClient jdbc, Clock clock) {
        this.jdbc = jdbc;
        this.clock = clock;
    }

    public void add(String recipient, String subject, String body) {
        var now = OffsetDateTime.now(clock);
        jdbc.sql("insert into email_outbox (id, recipient, subject, body, status, next_attempt, created_at) values (?, ?, ?, ?, 'PENDING', ?, ?)")
                .params(UUID.randomUUID(), recipient, subject, body, now, now).update();
    }

    public List<Waiting> findWaiting() {
        return jdbc.sql("select id, recipient, subject, body, attempts from email_outbox where status = 'PENDING' and next_attempt <= ? order by created_at limit 20")
                .param(OffsetDateTime.now(clock)).query(Waiting.class).list();
    }

    /** The text is erased, because it may hold a login link. */
    public void markSent(UUID id, OffsetDateTime at) {
        jdbc.sql("update email_outbox set status = 'SENT', body = '', attempts = attempts + 1, sent_at = ? where id = ?").params(at, id).update();
    }

    public void markFailed(UUID id, boolean giveUp, OffsetDateTime nextAttempt) {
        jdbc.sql("update email_outbox set status = ?, attempts = attempts + 1, next_attempt = ?, body = case when ? then '' else body end where id = ?")
                .params(giveUp ? "FAILED" : "PENDING", nextAttempt, giveUp, id).update();
    }
}
