package org.tems.service;

import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.tems.dao.AuditLogDao;
import org.tems.dao.PositionDao;
import org.tems.dao.PositionDao.Held;
import org.tems.dto.PositionResponse;
import org.tems.entity.Student;
import org.tems.exception.ApiException;
import org.tems.repository.StudentRepository;

@Service
@Transactional
public class PositionService {
    private final PositionDao positions;
    private final StudentRepository students;
    private final AuditLogDao audit;

    private final NotificationService notifications;
    PositionService(PositionDao positions, StudentRepository students, AuditLogDao audit, NotificationService notifications) {
        this.notifications = notifications;
        this.positions = positions;
        this.students = students;
        this.audit = audit;
    }

    @Transactional(readOnly = true)
    public List<PositionResponse> all() {
        return positions.all();
    }

    /** Gives a member one position, or none. Whoever held it before moves to its history. */
    public void set(UUID by, UUID studentId, UUID positionId, LocalDate since) {
        Student student = students.findById(studentId).orElseThrow(() -> ApiException.notFound("member"));
        List<Held> all = positions.lockAll();
        Held next = positionId == null ? null
                : all.stream().filter(p -> p.id().equals(positionId)).findFirst().orElseThrow(() -> ApiException.notFound("position"));
        if (next != null && studentId.equals(next.holderId())) return;
        if (next != null && !student.getUser().isActive()) throw ApiException.invalid("This login is switched off. Switch it on first.");
        // Every term that ends here: what the member held, and whoever held the new position.
        var ending = all.stream().filter(p -> p.holderId() != null && (p.holderId().equals(studentId) || p.equals(next))).toList();
        for (Held p : ending) {
            if (since.isBefore(p.since())) throw ApiException.invalid("The date is before the current term of " + p.name() + " began, on " + p.since() + ".");
        }
        ending.forEach(p -> positions.vacate(p, since));
        if (next != null) {
            positions.assign(next.id(), studentId, since);
            notifications.tellStudent(studentId, "You are now " + next.name(), "See your duties on your profile.", "/profile");
        }
        audit.add(by, "position changed", student.getName() + ": " + (next == null ? "no position" : next.name()));
    }
}
