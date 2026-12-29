package org.tems.repository;

import jakarta.persistence.LockModeType;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.tems.entity.Role;
import org.tems.entity.User;

public interface UserRepository extends JpaRepository<User, UUID> {
    Optional<User> findByEmailIgnoreCase(String email);

    boolean existsByEmailIgnoreCase(String email);

    boolean existsByRole(Role role);

    /** Finds a login by email or college ID. The row stays locked, so guesses sent at the same moment are all counted. */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select u from User u where lower(u.email) = lower(:login) or u.id in (select s.user.id from Student s where lower(s.enrollment) = lower(:login))")
    Optional<User> findForLogin(String login);
}
