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

    public record Failed(UUID id, String recipient, String subject, int attempts, String error, OffsetDateTime date) {}

    private final JdbcClient jdbc;
    private final Clock clock;

    EmailOutboxDao(JdbcClient jdbc, Clock clock) {
        this.jdbc = jdbc;
        this.clock = clock;
    }

    public void add(String recipient, String subject, String body) {
        insert(recipient, subject, body, 1, null);
    }

    /** For password emails. They are sent before anything else, so a large mailing never keeps someone locked out. */
    public void addFirst(String recipient, String subject, String body) {
        insert(recipient, subject, body, 0, null);
    }

    /** Does nothing when an email with this key was ever queued. */
    public void addOnce(String key, String recipient, String subject, String body) {
        insert(recipient, subject, body, 1, key);
    }

    private void insert(String recipient, String subject, String body, int priority, String key) {
        var now = OffsetDateTime.now(clock);
        String shortSubject = subject.length() > 200 ? subject.substring(0, 200) : subject;
        jdbc.sql("""
                insert into email_outbox (id, recipient, subject, body, status, next_attempt, created_at, priority, dedupe_key)
                values (?, ?, ?, ?, 'PENDING', ?, ?, ?, ?) on conflict (dedupe_key) do nothing
                """).params(UUID.randomUUID(), recipient, shortSubject, body, now, now, priority, key).update();
    }

    /** The next emails to send, never more than what is left of the daily limit. */
    public List<Waiting> findWaiting(int dailyLimit, OffsetDateTime dayStart) {
        int sent = jdbc.sql("select count(*) from email_outbox where status = 'SENT' and sent_at >= ?").param(dayStart).query(Integer.class).single();
        return jdbc.sql("select id, recipient, subject, body, attempts from email_outbox where status = 'PENDING' and next_attempt <= ? order by priority, created_at limit ?")
                .params(OffsetDateTime.now(clock), Math.max(0, Math.min(20, dailyLimit - sent))).query(Waiting.class).list();
    }

    public List<Failed> findFailed() {
        return jdbc.sql("select id, recipient, subject, attempts, last_error as error, created_at as date from email_outbox where status = 'FAILED' order by created_at desc limit 200")
                .query(Failed.class).list();
    }

    /** The text is erased, because it may hold a login link. */
    public void markSent(UUID id, OffsetDateTime at) {
        jdbc.sql("update email_outbox set status = 'SENT', body = '', attempts = attempts + 1, sent_at = ? where id = ?").params(at, id).update();
    }

    public void markFailed(UUID id, boolean giveUp, OffsetDateTime nextAttempt, String error) {
        jdbc.sql("update email_outbox set status = ?, attempts = attempts + 1, next_attempt = ?, body = case when ? then '' else body end, last_error = ? where id = ?")
                .params(giveUp ? "FAILED" : "PENDING", nextAttempt, giveUp, error, id).update();
    }
}
