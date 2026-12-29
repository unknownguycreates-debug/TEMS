package org.tems.service;

import java.math.BigDecimal;
import java.security.SecureRandom;
import java.time.Clock;
import java.time.Duration;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;
import java.util.stream.Stream;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.tems.dao.AuditLogDao;
import org.tems.dto.EventDtos.Code;
import org.tems.dto.EventDtos.Create;
import org.tems.dto.EventDtos.Event;
import org.tems.dto.EventDtos.EventReport;
import org.tems.dto.EventDtos.ReportMember;
import org.tems.dto.EventDtos.ReportTask;
import org.tems.dto.EventDtos.SaveTask;
import org.tems.dto.EventDtos.Task;
import org.tems.dto.EventDtos.Update;
import org.tems.exception.ApiException;
import org.tems.service.ActivityService.Held;
import org.tems.service.FileStore.Owner;
import org.tems.service.Viewers.Viewer;
import tools.jackson.databind.json.JsonMapper;

/** Event dashboards. The Faculty Advisor and HOD always have access, and the team only while the event is open. */
@Service
@Transactional
public class EventService {
    private static final int MAX_WRONG_CODES = 5;
    private static final Duration LOCK = Duration.ofMinutes(15);
    /** Letters and digits that look or sound alike, such as O and 0, are left out because the code is read aloud and typed. */
    private static final String SYMBOLS = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

    /** An event that this person may work on. */
    private record Entered(UUID activityId, Held activity) {}

    private final JdbcClient jdbc;
    private final ActivityService activities;
    private final EventTeamService teams;
    private final FileStore files;
    private final AuditLogDao audit;
    private final JsonMapper json;
    private final Clock clock;
    private final SecureRandom random = new SecureRandom();

    EventService(JdbcClient jdbc, ActivityService activities, EventTeamService teams, FileStore files, AuditLogDao audit, JsonMapper json, Clock clock) {
        this.jdbc = jdbc;
        this.activities = activities;
        this.teams = teams;
        this.files = files;
        this.audit = audit;
        this.json = json;
        this.clock = clock;
    }

    @Transactional(readOnly = true)
    public List<Event> all(Viewer viewer) {
        record Member(UUID eventId, UUID studentId) {}
        record Job(UUID eventId, UUID id, String title, UUID studentId, LocalDate due, String status) {}
        record Said(UUID eventId, UUID id, String by, String body, OffsetDateTime at) {}
        record Row(UUID id, UUID activityId, String status, String code) {}
        var team = group(jdbc.sql("select event_id, student_id from event_team").query(Member.class).list(), Member::eventId);
        var tasks = group(jdbc.sql("select event_id, id, title, student_id, due, status from event_tasks order by added").query(Job.class).list(), Job::eventId);
        var updates = group(jdbc.sql("""
                select e.event_id, e.id, coalesce(s.name, t.name) as by, e.body, e.at from event_updates e
                left join students s on s.user_id = e.user_id left join staff t on t.user_id = e.user_id order by e.at desc
                """).query(Said.class).list(), Said::eventId);
        var attached = files.attached(Owner.EVENT);
        return jdbc.sql("select id, activity_id, status, code from events").query(Row.class).list().stream()
                .map(e -> new Event(e.id(), e.activityId(), team.getOrDefault(e.id(), List.of()).stream().map(Member::studentId).toList(), e.status(), e.code(),
                        tasks.getOrDefault(e.id(), List.of()).stream().map(t -> new Task(t.id(), t.title(), t.studentId(), t.due(), t.status())).toList(),
                        updates.getOrDefault(e.id(), List.of()).stream().map(u -> new Update(u.id(), u.by(), u.body(), u.at())).toList(),
                        attached.getOrDefault(e.id(), List.of())))
                .filter(e -> viewer.manages() || (e.status().equals("Open") && e.team().contains(viewer.studentId()))).toList();
    }

    public UUID create(Viewer viewer, Create body) {
        Held activity = activities.find(body.activityId());
        if (!activity.status().equals("Approved")) throw ApiException.invalid("Only an approved activity can have an event dashboard.");
        return teams.create(viewer, body.activityId(), activity.title(), body.team());
    }

    public void team(Viewer viewer, UUID id, List<UUID> team) {
        teams.set(viewer, id, enter(viewer, id).activity().title(), team);
    }

    public void delete(Viewer viewer, UUID id) {
        Held activity = activities.find(activityOf(id));
        if (isOpen(id)) throw ApiException.invalid("Close the event before you delete its dashboard.");
        jdbc.sql("delete from events where id = ?").param(id).update();
        audit.add(viewer.userId(), "event dashboard deleted", activity.title());
    }

    /** Adds a task, or changes it when taskId is given. A task can stay with someone who has left the team. */
    public void task(Viewer viewer, UUID id, UUID taskId, SaveTask body) {
        enter(viewer, id);
        boolean allowed = exists("select exists (select 1 from event_team where event_id = ? and student_id = ?)", id, body.studentId())
                || exists("select exists (select 1 from event_tasks where id = ? and event_id = ? and student_id = ?)", taskId, id, body.studentId());
        if (!allowed) throw ApiException.invalid("Choose someone on the event team.");
        if (taskId == null) {
            jdbc.sql("insert into event_tasks (id, event_id, title, student_id, due) values (?, ?, ?, ?, ?)")
                    .params(UUID.randomUUID(), id, body.title().strip(), body.studentId(), body.due()).update();
        } else {
            changed(jdbc.sql("update event_tasks set title = ?, student_id = ?, due = ? where id = ? and event_id = ?")
                    .params(body.title().strip(), body.studentId(), body.due(), taskId, id).update());
        }
    }

    /** A student moves only their own task. Everything else about a task is up to the Faculty Advisor and HOD. */
    public void taskStatus(Viewer viewer, UUID id, UUID taskId, String status) {
        enter(viewer, id);
        if (!viewer.manages() && !exists("select exists (select 1 from event_tasks where id = ? and event_id = ? and student_id = ?)", taskId, id, viewer.studentId()))
            throw ApiException.forbidden("You can change the status of your own tasks only.");
        changed(jdbc.sql("update event_tasks set status = ? where id = ? and event_id = ?").params(status, taskId, id).update());
    }

    public void removeTask(Viewer viewer, UUID id, UUID taskId) {
        enter(viewer, id);
        changed(jdbc.sql("delete from event_tasks where id = ? and event_id = ?").params(taskId, id).update());
    }

    public void post(Viewer viewer, UUID id, String body) {
        enter(viewer, id);
        jdbc.sql("insert into event_updates (id, event_id, user_id, body, at) values (?, ?, ?, ?, ?)")
                .params(UUID.randomUUID(), id, viewer.userId(), body.strip(), OffsetDateTime.now(clock)).update();
    }

    public void addFiles(Viewer viewer, UUID id, List<UUID> added) {
        enter(viewer, id);
        var earlier = jdbc.sql("select file_id from event_files where event_id = ?").param(id).query(UUID.class).list();
        files.attach(Owner.EVENT, id, viewer.userId(), Stream.concat(earlier.stream(), added.stream()).toList());
    }

    public void removeFile(Viewer viewer, UUID id, UUID fileId) {
        enter(viewer, id);
        jdbc.sql("delete from event_files where event_id = ? and file_id = ?").params(id, fileId).update();
    }

    /** Only the Faculty Advisor and HOD can go over the number of seats. */
    public void register(Viewer viewer, UUID id, UUID studentId) {
        var event = enter(viewer, id);
        if (!viewer.manages()) activities.checkSeats(event.activityId(), event.activity());
        activities.enrol(event.activityId(), studentId);
        audit.add(viewer.userId(), "member registered", event.activity().title());
    }

    public void attendance(Viewer viewer, UUID id, UUID studentId, String attendance) {
        activities.attendance(viewer, enter(viewer, id).activityId(), studentId, attendance);
    }

    /** Opens attendance with a code, or replaces the code. The earlier one stops working. */
    public void startAttendance(Viewer viewer, UUID id) {
        var event = enter(viewer, id);
        if (event.activity().date().isAfter(activities.today())) throw ApiException.invalid("Attendance starts on the day of the event.");
        String code = random.ints(6, 0, SYMBOLS.length()).mapToObj(i -> String.valueOf(SYMBOLS.charAt(i))).collect(Collectors.joining());
        jdbc.sql("update events set code = ? where id = ?").params(code, id).update();
        audit.add(viewer.userId(), "event attendance started", event.activity().title());
    }

    public void endAttendance(Viewer viewer, UUID id) {
        var event = enter(viewer, id);
        jdbc.sql("update events set code = '' where id = ?").param(id).update();
        markRestAbsent(event.activityId());
        audit.add(viewer.userId(), "event attendance ended", event.activity().title());
    }

    /** Marks this student present at the event with this code, and returns its title. A refusal must not undo the count of wrong codes. */
    @Transactional(noRollbackFor = ApiException.class)
    public String markPresent(Viewer viewer, Code body) {
        if (viewer.studentId() == null) throw ApiException.forbidden("Only member students mark their attendance with a code.");
        // Locked, so codes sent at the same moment are counted one by one.
        String collegeId = jdbc.sql("select enrollment from students where id = ? for no key update").param(viewer.studentId()).query(String.class).single();
        if (!clean(collegeId).equals(clean(body.collegeId()))) throw ApiException.invalid("This is not your college ID. You can only mark your own attendance.");
        var now = OffsetDateTime.now(clock);
        if (exists("select exists (select 1 from code_tries where student_id = ? and locked_until > ?)", viewer.studentId(), now))
            throw ApiException.invalid("Too many wrong codes. Wait 15 minutes, or ask the event team to mark you present.");
        record Found(UUID activityId, String title) {}
        // The event is locked too, so nobody is marked present after attendance has ended.
        var found = jdbc.sql("select a.id as activity_id, a.title from events e join activities a on a.id = e.activity_id where e.code = ? and e.status = 'Open' for share of e")
                .param(clean(body.code())).query(Found.class).optional().orElse(null);
        if (found == null) {
            int failed = jdbc.sql("""
                    insert into code_tries (student_id, failed) values (?, 1)
                    on conflict (student_id) do update set failed = code_tries.failed + 1 returning failed
                    """).param(viewer.studentId()).query(Integer.class).single();
            if (failed >= MAX_WRONG_CODES) jdbc.sql("update code_tries set failed = 0, locked_until = ? where student_id = ?").params(now.plus(LOCK), viewer.studentId()).update();
            throw ApiException.invalid("No open attendance session has this code. Check it with the person who gave it to you.");
        }
        jdbc.sql("delete from code_tries where student_id = ?").param(viewer.studentId()).update();
        int marked = jdbc.sql("update registrations set attendance = 'Present' where activity_id = ? and student_id = ?")
                .params(found.activityId(), viewer.studentId()).update();
        if (marked == 0) throw ApiException.invalid("You are not registered for " + found.title() + ". Ask the event team to register you.");
        return found.title();
    }

    /** Ends the event: marks the rest absent, completes the activity and saves the report. */
    public UUID close(Viewer viewer, UUID id) {
        var event = enter(viewer, id);
        UUID activityId = event.activityId();
        jdbc.sql("update events set status = 'Closed', code = '' where id = ?").param(id).update();
        markRestAbsent(activityId);
        activities.complete(viewer, activityId);

        var team = jdbc.sql("select s.name from event_team t join students s on s.id = t.student_id where t.event_id = ? order by s.name").param(id).query(String.class).list();
        var members = jdbc.sql("select s.name, s.department, r.attendance from registrations r join students s on s.id = r.student_id where r.activity_id = ? order by s.name")
                .param(activityId).query(ReportMember.class).list();
        var tasks = jdbc.sql("select t.title, s.name as by, t.status from event_tasks t join students s on s.id = t.student_id where t.event_id = ? order by t.added")
                .param(id).query(ReportTask.class).list();
        UUID report = UUID.randomUUID();
        jdbc.sql("""
                insert into event_reports (id, activity_id, title, category, date, venue, seats, closed_on, team, members, tasks, updates, planned, spent)
                select ?, a.id, a.title, a.category, a.date, a.venue, a.seats, ?, ?::jsonb, ?::jsonb, ?::jsonb,
                    (select count(*) from event_updates u where u.event_id = ?),
                    (select coalesce(sum(planned), 0) from budget_lines b where b.activity_id = a.id),
                    (select coalesce(sum(actual), 0) from budget_lines b where b.activity_id = a.id)
                from activities a where a.id = ?
                """).params(report, activities.today(), json.writeValueAsString(team), json.writeValueAsString(members), json.writeValueAsString(tasks), id, activityId).update();
        jdbc.sql("insert into event_report_files select ?, file_id from event_files where event_id = ?").params(report, id).update();
        audit.add(viewer.userId(), "event closed", event.activity().title());
        return report;
    }

    /** Only the Faculty Advisor and HOD read event reports. Students get an empty list. */
    @Transactional(readOnly = true)
    public List<EventReport> reports(Viewer viewer) {
        if (!viewer.manages()) return List.of();
        var attached = files.attached(Owner.EVENT_REPORT);
        return jdbc.sql("select * from event_reports order by date desc").query((row, n) -> {
            UUID id = row.getObject("id", UUID.class);
            UUID activity = row.getObject("activity_id", UUID.class);
            return new EventReport(id, activity == null ? "" : activity.toString(), row.getString("title"), row.getString("category"),
                    row.getObject("date", LocalDate.class), row.getString("venue"), row.getInt("seats"), row.getObject("closed_on", LocalDate.class),
                    List.of(json.readValue(row.getString("team"), String[].class)), List.of(json.readValue(row.getString("members"), ReportMember[].class)),
                    List.of(json.readValue(row.getString("tasks"), ReportTask[].class)), row.getInt("updates"), attached.getOrDefault(id, List.of()),
                    row.getObject("planned", BigDecimal.class), row.getObject("spent", BigDecimal.class));
        }).list();
    }

    public void deleteReport(Viewer viewer, UUID id) {
        String title = jdbc.sql("delete from event_reports where id = ? returning title").param(id).query(String.class).optional()
                .orElseThrow(() -> ApiException.notFound("event report"));
        audit.add(viewer.userId(), "event report deleted", title);
    }

    /** Checks that this person may work on the event, and locks its activity. Others are not told that the dashboard exists. */
    private Entered enter(Viewer viewer, UUID id) {
        UUID activityId = activityOf(id);
        Held activity = activities.find(activityId);
        boolean open = isOpen(id);
        boolean onTeam = !viewer.manages() && exists("select exists (select 1 from event_team where event_id = ? and student_id = ?)", id, viewer.studentId());
        if (!viewer.manages() && !(open && onTeam)) throw ApiException.notFound("event dashboard");
        if (!open) throw ApiException.invalid("This event is closed.");
        return new Entered(activityId, activity);
    }

    private UUID activityOf(UUID id) {
        return jdbc.sql("select activity_id from events where id = ?").param(id).query(UUID.class).optional().orElseThrow(() -> ApiException.notFound("event dashboard"));
    }

    private boolean isOpen(UUID id) {
        return exists("select exists (select 1 from events where id = ? and status = 'Open')", id);
    }

    private void markRestAbsent(UUID activityId) {
        jdbc.sql("update registrations set attendance = 'Absent' where activity_id = ? and attendance = 'Pending'").param(activityId).update();
    }

    private boolean exists(String sql, Object... params) {
        return jdbc.sql(sql).params(params).query(Boolean.class).single();
    }

    private static void changed(int rows) {
        if (rows == 0) throw ApiException.notFound("event task");
    }

    private static String clean(String text) {
        return text.replaceAll("\\s", "").toUpperCase(Locale.ROOT);
    }

    private static <T> Map<UUID, List<T>> group(List<T> rows, Function<T, UUID> key) {
        return rows.stream().collect(Collectors.groupingBy(key));
    }
}
