package org.tems.service;

import org.tems.entity.Role;
import java.util.UUID;
import org.springframework.stereotype.Component;
import org.tems.entity.Student;
import org.tems.entity.User;
import org.tems.repository.StudentRepository;
import org.tems.repository.UserRepository;

/** Who is asking. */
@Component
public class Viewers {
    /** studentId is empty for the Faculty Advisor and HOD. Private chats are open to the advisor only, not the HOD. */
    public record Viewer(UUID userId, boolean manages, boolean advisor, UUID studentId) {}

    private final UserRepository users;
    private final StudentRepository students;

    Viewers(UserRepository users, StudentRepository students) {
        this.users = users;
        this.students = students;
    }

    public Viewer of(String userId) {
        User user = users.findById(UUID.fromString(userId)).orElseThrow();
        boolean manages = user.getRole().manages();
        return new Viewer(user.getId(), manages, user.getRole() == Role.FACULTY, manages ? null : students.findByUserId(user.getId()).map(Student::getId).orElseThrow());
    }
}
