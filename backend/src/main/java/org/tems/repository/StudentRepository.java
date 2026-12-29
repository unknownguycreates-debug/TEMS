package org.tems.repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.tems.entity.Student;

public interface StudentRepository extends JpaRepository<Student, UUID> {
    @EntityGraph(attributePaths = "user")
    List<Student> findAllByOrderByName();

    @EntityGraph(attributePaths = "user")
    Optional<Student> findByUserId(UUID userId);

    Optional<Student> findByEnrollmentIgnoreCase(String enrollment);

    boolean existsByPhotoId(UUID photoId);
}
