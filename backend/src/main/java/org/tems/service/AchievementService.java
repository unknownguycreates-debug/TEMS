package org.tems.service;

import java.util.List;
import java.util.UUID;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.tems.dao.AuditLogDao;
import org.tems.dto.AchievementDtos.Achievement;
import org.tems.dto.AchievementDtos.Decision;
import org.tems.dto.AchievementDtos.Save;
import org.tems.exception.ApiException;
import org.tems.service.FileStore.Owner;
import org.tems.service.Viewers.Viewer;

/** A student adds an achievement with evidence, and the Faculty Advisor verifies it or sends it back. */
@Service
@Transactional
public class AchievementService {
    private record Held(UUID studentId, String title, String status) {}

    private final JdbcClient jdbc;
    private final FileStore files;
    private final AuditLogDao audit;

    private final NotificationService notifications;
    AchievementService(JdbcClient jdbc, FileStore files, AuditLogDao audit, NotificationService notifications) {
        this.notifications = notifications;
        this.jdbc = jdbc;
        this.files = files;
        this.audit = audit;
    }

    /** Others see only verified achievements, without the evidence. */
    @Transactional(readOnly = true)
    public List<Achievement> all(Viewer viewer) {
        var evidence = files.attached(Owner.ACHIEVEMENT);
        return jdbc.sql("select * from achievements order by date desc, title")
                .query((row, n) -> {
                    UUID id = row.getObject("id", UUID.class);
                    UUID student = row.getObject("student_id", UUID.class);
                    boolean full = viewer.manages() || student.equals(viewer.studentId());
                    if (!full && !row.getString("status").equals("Verified")) return null;
                    return new Achievement(id, student, row.getString("type"), row.getString("title"), row.getString("issuer"),
                            row.getObject("date", java.time.LocalDate.class), row.getString("description"),
                            full ? evidence.getOrDefault(id, List.of()) : List.of(), row.getString("status"), full ? row.getString("remark") : "");
                }).list().stream().filter(a -> a != null).toList();
    }

    public void add(Viewer viewer, Save body) {
        if (viewer.studentId() == null) throw ApiException.forbidden("Only a student adds their own achievements.");
        UUID id = UUID.randomUUID();
        jdbc.sql("insert into achievements (id, student_id, type, title, issuer, date, description, status) values (?, ?, ?, ?, ?, ?, ?, 'Pending')")
                .params(id, viewer.studentId(), body.type(), body.title().strip(), body.issuer().strip(), body.date(), body.description().strip()).update();
        files.attach(Owner.ACHIEVEMENT, id, viewer.userId(), body.evidence());
        toCheck(viewer, body.title().strip());
    }

    /** A changed achievement is checked again. */
    public void change(Viewer viewer, UUID id, Save body) {
        own(viewer, id);
        jdbc.sql("update achievements set type = ?, title = ?, issuer = ?, date = ?, description = ?, status = 'Pending', remark = '' where id = ?")
                .params(body.type(), body.title().strip(), body.issuer().strip(), body.date(), body.description().strip(), id).update();
        files.attach(Owner.ACHIEVEMENT, id, viewer.userId(), body.evidence());
        audit.add(viewer.userId(), "achievement changed", body.title());
        toCheck(viewer, body.title().strip());
    }

    public void delete(Viewer viewer, UUID id) {
        Held held = own(viewer, id);
        jdbc.sql("delete from achievements where id = ?").param(id).update();
        audit.add(viewer.userId(), "achievement deleted", held.title());
    }

    public void decide(Viewer viewer, UUID id, Decision decision) {
        Held held = find(id);
        if (!held.status().equals("Pending")) throw ApiException.invalid("This achievement was already decided.");
        if (!decision.verified() && decision.remark().isBlank()) throw ApiException.invalid("Say what is missing.");
        jdbc.sql("update achievements set status = ?, remark = ? where id = ?")
                .params(decision.verified() ? "Verified" : "Rejected", decision.remark().strip(), id).update();
        audit.add(viewer.userId(), decision.verified() ? "achievement verified" : "achievement sent back", held.title());
        notifications.tellStudent(held.studentId(), decision.verified() ? "Achievement verified" : "Achievement needs changes",
                decision.remark().isBlank() ? held.title() : held.title() + ". " + decision.remark().strip(), "/achievements");
    }

    private void toCheck(Viewer viewer, String title) {
        notifications.tellManagers("Achievement to verify", notifications.nameOf(viewer.studentId()) + " submitted \"" + title + "\".", "/achievements");
    }

    private Held find(UUID id) {
        return jdbc.sql("select student_id, title, status from achievements where id = ? for update").param(id).query(Held.class).optional()
                .orElseThrow(() -> ApiException.notFound("achievement"));
    }

    /** The student's own achievement, which is not verified yet. */
    private Held own(Viewer viewer, UUID id) {
        Held held = find(id);
        if (!held.studentId().equals(viewer.studentId())) throw ApiException.forbidden("This is not your achievement.");
        if (held.status().equals("Verified")) throw ApiException.invalid("A verified achievement cannot be changed.");
        return held;
    }
}
