package org.tems.service;

import java.time.Clock;
import java.time.Duration;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;
import java.util.stream.Collectors;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.tems.dao.AuditLogDao;
import org.tems.dto.AttendanceDtos.Code;
import org.tems.dto.AttendanceDtos.Mark;
import org.tems.dto.AttendanceDtos.Session;
import org.tems.dto.AttendanceDtos.Start;
import org.tems.exception.ApiException;
import org.tems.service.Viewers.Viewer;

/** Attendance sessions, and marking yourself present with the code of a session or an event. */
@Service
@Transactional
public class AttendanceService {
    private static final int MAX_WRONG_CODES = 5;
    private static final Duration LOCK = Duration.ofMinutes(15);

    private final JdbcClient jdbc;
    private final ActivityService activities;
    private final AttendanceCodes codes;
    private final AuditLogDao audit;
    private final Clock clock;

    AttendanceService(JdbcClient jdbc, ActivityService activities, AttendanceCodes codes, AuditLogDao audit, Clock clock) {
        this.jdbc = jdbc;
        this.activities = activities;
        this.codes = codes;
        this.audit = audit;
        this.clock = clock;
    }

    /** The Faculty Advisor and HOD see everything. A student sees the sessions they are expected at, with their own mark and no code. */
    @Transactional(readOnly = true)
    public List<Session> all(Viewer viewer) {
        record Marked(UUID sessionId, UUID studentId, String status) {}
        record Row(UUID id, String title, LocalDate date, OffsetDateTime startedAt, String code) {}
        var marks = jdbc.sql("select m.session_id, m.student_id, m.status from attendance_marks m join students s on s.id = m.student_id order by s.name")
                .query(Marked.class).list().stream()
                .filter(m -> viewer.manages() || m.studentId().equals(viewer.studentId()))
                .collect(Collectors.groupingBy(Marked::sessionId));
        return jdbc.sql("select id, title, date, started_at, code from attendance_sessions order by started_at desc").query(Row.class).list().stream()
                .filter(s -> viewer.manages() || marks.containsKey(s.id()))
                .map(s -> new Session(s.id(), s.title(), s.date(), s.startedAt(), viewer.manages() ? s.code() : "",
                        marks.getOrDefault(s.id(), List.of()).stream().map(m -> new Mark(m.studentId(), m.status())).toList()))
                .toList();
    }

    public UUID start(Viewer viewer, Start body) {
        UUID id = UUID.randomUUID();
        String title = body.title().strip();
        jdbc.sql("insert into attendance_sessions (id, title, date, started_at, code) values (?, ?, ?, ?, ?)")
                .params(id, title, activities.today(), OffsetDateTime.now(clock), codes.next()).update();
        if (body.members().isEmpty()) {
            jdbc.sql("insert into attendance_marks (session_id, student_id) select ?, id from students").param(id).update();
        } else {
            for (UUID student : body.members().stream().distinct().toList()) {
                int added = jdbc.sql("insert into attendance_marks (session_id, student_id) select ?, id from students where id = ?").params(id, student).update();
                if (added == 0) throw ApiException.invalid("Choose members of the branch.");
            }
        }
        audit.add(viewer.userId(), "attendance session started", title);
        return id;
    }

    /** Replaces the code of a running session. The earlier one stops working. */
    public void newCode(Viewer viewer, UUID id) {
        String title = jdbc.sql("update attendance_sessions set code = ? where id = ? and code <> '' returning title").params(codes.next(), id)
                .query(String.class).optional().orElseThrow(() -> ApiException.invalid("This session has ended."));
        audit.add(viewer.userId(), "attendance code changed", title);
    }

    /** Ends the session and marks everyone who did not answer absent. */
    public void end(Viewer viewer, UUID id) {
        String title = jdbc.sql("update attendance_sessions set code = '' where id = ? returning title").param(id)
                .query(String.class).optional().orElseThrow(() -> ApiException.notFound("attendance session"));
        jdbc.sql("update attendance_marks set status = 'Absent' where session_id = ? and status = 'Pending'").param(id).update();
        audit.add(viewer.userId(), "attendance session ended", title);
    }

    public void mark(Viewer viewer, UUID id, UUID studentId, String status) {
        int changed = jdbc.sql("update attendance_marks set status = ? where session_id = ? and student_id = ?").params(status, id, studentId).update();
        if (changed == 0) throw ApiException.notFound("member of this session");
        audit.add(viewer.userId(), "attendance changed", title(id));
    }

    public void delete(Viewer viewer, UUID id) {
        String title = jdbc.sql("delete from attendance_sessions where id = ? returning title").param(id)
                .query(String.class).optional().orElseThrow(() -> ApiException.notFound("attendance session"));
        audit.add(viewer.userId(), "attendance session deleted", title);
    }

    /** Marks this student present at the session or event with this code, and returns its title. A refusal must not undo the count of wrong codes. */
    @Transactional(noRollbackFor = ApiException.class)
    public String markPresent(Viewer viewer, Code body) {
        if (viewer.studentId() == null) throw ApiException.forbidden("Only member students mark their attendance with a code.");
        // Locked, so codes sent at the same moment are counted one by one.
        String collegeId = jdbc.sql("select enrollment from students where id = ? for no key update").param(viewer.studentId()).query(String.class).single();
        if (!AttendanceCodes.clean(collegeId).equals(AttendanceCodes.clean(body.collegeId())))
            throw ApiException.invalid("This is not your college ID. You can only mark your own attendance.");
        var now = OffsetDateTime.now(clock);
        boolean locked = jdbc.sql("select exists (select 1 from code_tries where student_id = ? and locked_until > ?)")
                .params(viewer.studentId(), now).query(Boolean.class).single();
        if (locked) throw ApiException.invalid("Too many wrong codes. Wait 15 minutes, or ask the person taking attendance to mark you present.");
        String code = AttendanceCodes.clean(body.code());

        record Found(UUID id, String title) {}
        // The session or event is locked too, so nobody is marked present after attendance has ended.
        var session = jdbc.sql("select id, title from attendance_sessions where code = ? and code <> '' for share")
                .param(code).query(Found.class).optional().orElse(null);
        var event = session != null ? null : jdbc.sql("""
                select a.id, a.title from events e join activities a on a.id = e.activity_id
                where e.code = ? and e.code <> '' and e.status = 'Open' for share of e
                """).param(code).query(Found.class).optional().orElse(null);
        if (session == null && event == null) {
            countWrongCode(viewer.studentId(), now);
            throw ApiException.invalid("No open attendance session has this code. Check it with the person who gave it to you.");
        }
        jdbc.sql("delete from code_tries where student_id = ?").param(viewer.studentId()).update();
        var found = session != null ? session : event;
        int marked = jdbc.sql(session != null
                        ? "update attendance_marks set status = 'Present' where session_id = ? and student_id = ?"
                        : "update registrations set attendance = 'Present' where activity_id = ? and student_id = ?")
                .params(found.id(), viewer.studentId()).update();
        if (marked == 0) throw ApiException.invalid(session != null
                ? "You are not on the list for " + found.title() + ". Ask the Faculty Advisor."
                : "You are not registered for " + found.title() + ". Ask the event team to register you.");
        return found.title();
    }

    private void countWrongCode(UUID studentId, OffsetDateTime now) {
        int failed = jdbc.sql("""
                insert into code_tries (student_id, failed) values (?, 1)
                on conflict (student_id) do update set failed = code_tries.failed + 1 returning failed
                """).param(studentId).query(Integer.class).single();
        if (failed >= MAX_WRONG_CODES) jdbc.sql("update code_tries set failed = 0, locked_until = ? where student_id = ?").params(now.plus(LOCK), studentId).update();
    }

    private String title(UUID id) {
        return jdbc.sql("select title from attendance_sessions where id = ?").param(id).query(String.class).single();
    }
}
