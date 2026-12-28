package org.tems.account;

import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import java.time.Duration;
import java.time.Instant;
import java.util.UUID;

/** A link from an invite or password email. It works once. */
@Entity
@Table(name = "login_tokens")
class LoginToken {
    enum Purpose {
        INVITE(Duration.ofDays(7)), RESET(Duration.ofMinutes(30));

        final Duration validFor;

        Purpose(Duration validFor) {
            this.validFor = validFor;
        }
    }

    @Id
    private UUID id;
    @ManyToOne(optional = false)
    private User user;
    private String tokenHash;
    @Enumerated(EnumType.STRING)
    private Purpose purpose;
    private Instant createdAt;
    private Instant expiresAt;
    private Instant usedAt;

    protected LoginToken() {}

    LoginToken(User user, String tokenHash, Purpose purpose, Instant now) {
        this.id = UUID.randomUUID();
        this.user = user;
        this.tokenHash = tokenHash;
        this.purpose = purpose;
        this.createdAt = now;
        this.expiresAt = now.plus(purpose.validFor);
    }

    User getUser() { return user; }
    Purpose getPurpose() { return purpose; }

    boolean worksAt(Instant now) {
        return usedAt == null && now.isBefore(expiresAt) && user.isActive();
    }
}
