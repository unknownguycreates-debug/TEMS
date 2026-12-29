package org.tems.repository;

import jakarta.persistence.LockModeType;
import java.time.Instant;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.tems.entity.LoginToken;

public interface LoginTokenRepository extends JpaRepository<LoginToken, UUID> {
    /** Locked, so a link opened twice at the same moment still works only once. */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    Optional<LoginToken> findByTokenHash(String tokenHash);

    boolean existsByUserIdAndPurposeAndCreatedAtAfter(UUID userId, LoginToken.Purpose purpose, Instant after);

    @Modifying(flushAutomatically = true)
    @Query("update LoginToken t set t.usedAt = :now where t.user.id = :userId and t.usedAt is null")
    void cancelAll(UUID userId, Instant now);

    @Modifying(flushAutomatically = true)
    @Query("update LoginToken t set t.usedAt = :now where t.user.id = :userId and t.purpose = :purpose and t.usedAt is null")
    void cancelEarlier(UUID userId, LoginToken.Purpose purpose, Instant now);
}
