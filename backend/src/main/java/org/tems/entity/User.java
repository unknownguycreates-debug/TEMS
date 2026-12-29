package org.tems.entity;

import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;
import org.hibernate.annotations.DynamicUpdate;

/** One login. The person's name and details are in their student or staff profile. */
@Entity
@DynamicUpdate // Saves only what changed, so a slow request cannot put an old token version back.
@Table(name = "users")
public class User {
    @Id
    private UUID id;
    private String email;
    private String passwordHash;
    @Enumerated(EnumType.STRING)
    private Role role;
    private boolean active;
    private int failedLogins;
    private Instant lockedUntil;
    private Instant createdAt;
    private int tokenVersion;

    protected User() {}

    public User(String email, Role role, Instant now) {
        this.id = UUID.randomUUID();
        this.email = email;
        this.role = role;
        this.active = true;
        this.createdAt = now;
    }

    /** Ends every login this person has. */
    public void endAllLogins() { tokenVersion++; }

    public int getTokenVersion() { return tokenVersion; }
    public UUID getId() { return id; }
    public String getEmail() { return email; }
    public void setEmail(String email) { this.email = email; }
    public String getPasswordHash() { return passwordHash; }
    public void setPasswordHash(String passwordHash) { this.passwordHash = passwordHash; }
    public Role getRole() { return role; }
    public boolean isActive() { return active; }
    public void setActive(boolean active) { this.active = active; }
    public int getFailedLogins() { return failedLogins; }
    public void setFailedLogins(int failedLogins) { this.failedLogins = failedLogins; }
    public Instant getLockedUntil() { return lockedUntil; }
    public void setLockedUntil(Instant lockedUntil) { this.lockedUntil = lockedUntil; }
}
