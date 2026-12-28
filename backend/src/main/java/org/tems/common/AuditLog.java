package org.tems.common;

import java.time.Clock;
import java.time.OffsetDateTime;
import java.util.UUID;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;

/** Keeps who did what, and when. Never write passwords or login links to it. */
@Component
public class AuditLog {
    private final JdbcClient jdbc;
    private final Clock clock;

    AuditLog(JdbcClient jdbc, Clock clock) {
        this.jdbc = jdbc;
        this.clock = clock;
    }

    public void add(UUID userId, String action, String subject) {
        jdbc.sql("insert into audit_log (at, user_id, action, subject) values (?, ?, ?, ?)")
                .params(OffsetDateTime.now(clock), userId, action, subject).update();
    }
}
