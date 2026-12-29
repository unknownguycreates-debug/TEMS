package org.tems.dao;

import java.sql.Timestamp;
import java.time.Instant;
import java.util.UUID;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

/** Tokens signed out before their time. */
@Repository
public class RevokedTokenDao {
    private final JdbcClient jdbc;

    RevokedTokenDao(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    public void add(UUID id, Instant expiresAt, Instant now) {
        // An expired token is refused anyway, so its row can go.
        jdbc.sql("delete from revoked_tokens where expires_at < ?").param(Timestamp.from(now)).update();
        jdbc.sql("insert into revoked_tokens (id, expires_at) values (?, ?) on conflict do nothing").params(id, Timestamp.from(expiresAt)).update();
    }

    public boolean contains(UUID id) {
        return jdbc.sql("select exists (select 1 from revoked_tokens where id = ?)").param(id).query(Boolean.class).single();
    }
}
