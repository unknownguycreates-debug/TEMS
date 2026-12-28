package org.tems.member;

import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

interface StudentRepository extends JpaRepository<Student, UUID> {
    @EntityGraph(attributePaths = "user")
    List<Student> findAllByOrderByName();

    @EntityGraph(attributePaths = "user")
    Optional<Student> findByUserId(UUID userId);

    Optional<Student> findByEnrollmentIgnoreCase(String enrollment);
}
