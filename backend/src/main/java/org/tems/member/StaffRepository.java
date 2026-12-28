package org.tems.member;

import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

interface StaffRepository extends JpaRepository<Staff, UUID> {
    @EntityGraph(attributePaths = "user")
    List<Staff> findAllByOrderByName();

    @EntityGraph(attributePaths = "user")
    Optional<Staff> findByUserId(UUID userId);
}
