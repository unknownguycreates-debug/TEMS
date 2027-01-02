package org.tems.service;

import java.time.Clock;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.Locale;
import java.time.format.DateTimeFormatter;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.tems.config.TemsProperties;
import org.tems.dao.AuditLogDao;
import org.tems.dto.ActivityDtos.Activity;
import org.tems.dto.ActivityDtos.BudgetLine;
import org.tems.dto.ActivityDtos.Decision;
import org.tems.dto.ActivityDtos.Feedback;
import org.tems.dto.ActivityDtos.Line;
import org.tems.dto.ActivityDtos.Participant;
import org.tems.dto.ActivityDtos.Rate;
import org.tems.dto.ActivityDtos.Report;
import org.tems.dto.ActivityDtos.Save;
import org.tems.exception.ApiException;
import org.tems.service.FileStore.Owner;
import org.tems.service.Viewers.Viewer;

/** Activities: proposed, approved or sent back, registered for, conducted and reported. */
@Service
@Transactional
public class ActivityService {
    record Held(String title, LocalDate date, int seats, String status, UUID proposedBy) {
        boolean open() {
            return status.equals("Proposed") || status.equals("Returned");
        }
    }

    private final JdbcClient jdbc;
    private final FileStore files;
    private final EventTeamService teams;
    private final AuditLogDao audit;
    private final NotificationService notifications;
    private final Clock clock;
    private final ZoneId zone;

    ActivityService(JdbcClient jdbc, FileStore files, EventTeamService teams, AuditLogDao audit, NotificationService notifications, Clock clock, TemsProperties settings) {
        this.jdbc = jdbc;
        this.files = files;
        this.teams = teams;
        this.audit = audit;
        this.notifications = notifications;
        this.clock = clock;
        this.zone = ZoneId.of(settings.zone());
    }

    /** Money and other people's feedback are only for the Faculty Advisor and HOD. */
    @Transactional(readOnly = true)
    public List<Activity> all(Viewer viewer) {
        record Member(UUID activityId, UUID studentId) {}
        record Joined(UUID activityId, UUID studentId, String attendance) {}
        record Money(UUID activityId, UUID id, String head, java.math.BigDecimal planned, java.math.BigDecimal actual) {}
        record Said(UUID activityId, UUID studentId, int rating, String comment) {}
        var conductors = group(jdbc.sql("select activity_id, student_id from activity_conductors").query(Member.class).list(), Member::activityId);
        var joined = group(jdbc.sql("select activity_id, student_id, attendance from registrations").query(Joined.class).list(), Joined::activityId);
        var money = group(jdbc.sql("select activity_id, id, head, planned, actual from budget_lines order by added").query(Money.class).list(), Money::activityId);
        var said = group(jdbc.sql("select activity_id, student_id, rating, comment from activity_feedback").query(Said.class).list(), Said::activityId);
        var attached = files.attached(Owner.ACTIVITY);
        var bills = files.attached(Owner.BUDGET_LINE);
        return jdbc.sql("select * from activities order by date, time")
                .query((row, n) -> {
                    UUID id = row.getObject("id", UUID.class);
                    UUID proposer = row.getObject("proposed_by", UUID.class);
                    boolean full = viewer.manages() || (proposer != null && proposer.equals(viewer.studentId()));
                    String status = row.getString("status");
                    if (!full && status.equals("Returned")) return null;
                    return new Activity(id, row.getString("title"), row.getString("category"), row.getString("description"),
                            row.getObject("date", LocalDate.class), row.getString("time"), row.getString("venue"), row.getInt("seats"), status,
                            proposer == null ? "" : proposer.toString(), full ? row.getString("remark") : "",
                            conductors.getOrDefault(id, List.of()).stream().map(Member::studentId).toList(),
                            joined.getOrDefault(id, List.of()).stream().map(j -> new Participant(j.studentId(), j.attendance())).toList(),
                            viewer.manages() ? money.getOrDefault(id, List.of()).stream().map(m -> new BudgetLine(m.id(), m.head(), m.planned(), m.actual(), bills.getOrDefault(m.id(), List.of()))).toList() : List.of(),
                            row.getString("report"), attached.getOrDefault(id, List.of()),
                            said.getOrDefault(id, List.of()).stream().filter(f -> viewer.manages() || f.studentId().equals(viewer.studentId()))
                                    .map(f -> new Feedback(f.studentId(), f.rating(), f.comment())).toList(),
                            List.of());
                }).list().stream().filter(a -> a != null).toList();
    }

    /** Added by the Faculty Advisor or HOD it is approved at once. Proposed by a student it waits. */
    public UUID add(Viewer viewer, Save body) {
        UUID id = UUID.randomUUID();
        jdbc.sql("insert into activities (id, title, category, description, date, time, venue, seats, status, proposed_by) values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)")
                .params(id, body.title().strip(), body.category().strip(), body.description().strip(), body.date(), body.time(), body.venue().strip(), body.seats(),
                        viewer.manages() ? "Approved" : "Proposed", viewer.studentId()).update();
        conductors(id, body.conductedBy());
        audit.add(viewer.userId(), viewer.manages() ? "activity added" : "activity proposed", body.title());
        if (viewer.manages()) announce(id);
        else notifications.tellManagers("Activity to approve", body.title().strip() + ", from " + notifications.nameOf(viewer.studentId()) + ".", "/activities/" + id);
        return id;
    }

    public void change(Viewer viewer, UUID id, Save body) {
        Held held = find(id);
        if (!viewer.manages()) {
            ownProposal(viewer, held);
            jdbc.sql("update activities set status = 'Proposed', remark = '' where id = ?").param(id).update();
        }
        jdbc.sql("update activities set title = ?, category = ?, description = ?, date = ?, time = ?, venue = ?, seats = ? where id = ?")
                .params(body.title().strip(), body.category().strip(), body.description().strip(), body.date(), body.time(), body.venue().strip(), body.seats(), id).update();
        conductors(id, body.conductedBy());
        audit.add(viewer.userId(), "activity changed", body.title());
        if (!viewer.manages() && held.status().equals("Returned"))
            notifications.tellManagers("Proposal resubmitted", body.title().strip() + ", from " + notifications.nameOf(viewer.studentId()) + ".", "/activities/" + id);
    }

    public void delete(Viewer viewer, UUID id) {
        Held held = find(id);
        if (!viewer.manages()) ownProposal(viewer, held);
        jdbc.sql("delete from activities where id = ?").param(id).update();
        audit.add(viewer.userId(), "activity deleted", held.title());
    }

    /** Approving can give the activity its event dashboard in the same step, so both are saved or neither is. */
    public void decide(Viewer viewer, UUID id, Decision decision) {
        Held held = find(id);
        if (!held.status().equals("Proposed")) throw ApiException.invalid("This activity is not waiting for approval.");
        if (!decision.approved() && decision.remark().isBlank()) throw ApiException.invalid("Say what should change.");
        if (!decision.approved() && decision.team() != null) throw ApiException.invalid("Only an approved activity can have an event dashboard.");
        jdbc.sql("update activities set status = ?, remark = ? where id = ?")
                .params(decision.approved() ? "Approved" : "Returned", decision.approved() ? "" : decision.remark().strip(), id).update();
        audit.add(viewer.userId(), decision.approved() ? "activity approved" : "activity sent back", held.title());
        if (decision.team() != null) teams.create(viewer, id, held.title(), decision.team());
        if (decision.approved()) announce(id);
        if (held.proposedBy() != null)
            notifications.tellStudent(held.proposedBy(), decision.approved() ? "Activity approved" : "Proposal needs changes",
                    decision.approved() ? held.title() : held.title() + ". " + decision.remark().strip(), "/activities/" + id);
    }

    /** Tells every student that registration is open. An activity entered after its day is not announced. */
    private void announce(UUID id) {
        record Open(String title, LocalDate date, String time, String venue) {}
        var a = jdbc.sql("select title, date, time, venue from activities where id = ?").param(id).query(Open.class).single();
        if (a.date().isBefore(today())) return;
        notifications.tellStudents("Registration is open: " + a.title(), "%s at %s, %s.".formatted(
                a.date().format(DateTimeFormatter.ofPattern("d MMM yyyy", Locale.ENGLISH)), a.time(),
                a.venue().isEmpty() ? "venue to be announced" : a.venue()), "/activities/" + id);
    }

    public void complete(Viewer viewer, UUID id) {
        Held held = find(id);
        if (!held.status().equals("Approved")) throw ApiException.invalid("Only an approved activity can be marked as conducted.");
        if (held.date().isAfter(today())) throw ApiException.invalid("This activity has not happened yet.");
        if (teams.isOpen(id)) throw ApiException.invalid("This activity has an open event dashboard. Close the event there instead.");
        jdbc.sql("update activities set status = 'Completed' where id = ?").param(id).update();
        audit.add(viewer.userId(), "activity conducted", held.title());
    }

    /** A student registers only themself, while registration is open. The Faculty Advisor and HOD register anyone. */
    public void register(Viewer viewer, UUID id, UUID studentId) {
        Held held = find(id); // Locked, so the last seat goes to one person only.
        UUID student = viewer.manages() ? studentId : viewer.studentId();
        if (student == null) throw ApiException.invalid("Choose a member.");
        if (held.open()) throw ApiException.invalid("Registration is not open.");
        if (!viewer.manages()) {
            if (!held.status().equals("Approved") || held.date().isBefore(today())) throw ApiException.invalid("Registration is closed.");
            checkSeats(id, held);
        }
        enrol(id, student);
    }

    void checkSeats(UUID id, Held held) {
        if (count("select count(*) from registrations where activity_id = ?", id) >= held.seats()) throw ApiException.invalid("All seats are taken.");
    }

    void enrol(UUID id, UUID student) {
        if (count("select count(*) from students s join users u on u.id = s.user_id where s.id = ? and u.active", student) == 0) throw ApiException.notFound("member");
        jdbc.sql("insert into registrations (activity_id, student_id) values (?, ?) on conflict do nothing").params(id, student).update();
    }

    public void unregister(Viewer viewer, UUID id, UUID studentId) {
        Held held = find(id);
        if (!viewer.manages()) {
            if (!studentId.equals(viewer.studentId())) throw ApiException.forbidden("You can cancel only your own registration.");
            boolean present = count("select count(*) from registrations where activity_id = ? and attendance <> 'Pending' and student_id = '" + studentId + "'", id) > 0;
            if (!held.status().equals("Approved") || held.date().isBefore(today()) || present) throw ApiException.invalid("The registration can no longer be cancelled.");
        }
        jdbc.sql("delete from registrations where activity_id = ? and student_id = ?").params(id, studentId).update();
    }

    public void attendance(Viewer viewer, UUID id, UUID studentId, String attendance) {
        Held held = find(id);
        if (held.open() || held.date().isAfter(today())) throw ApiException.invalid("Attendance is marked on or after the day of the activity.");
        int changed = jdbc.sql("update registrations set attendance = ? where activity_id = ? and student_id = ?").params(attendance, id, studentId).update();
        if (changed == 0) throw ApiException.notFound("registration");
        audit.add(viewer.userId(), "attendance marked", held.title() + ": " + attendance);
    }

    public void rate(Viewer viewer, UUID id, Rate body) {
        Held held = find(id);
        boolean present = viewer.studentId() != null && jdbc.sql("select exists (select 1 from registrations where activity_id = ? and student_id = ? and attendance = 'Present')")
                .params(id, viewer.studentId()).query(Boolean.class).single();
        if (!held.status().equals("Completed") || !present) throw ApiException.forbidden("Only members who were present can leave feedback.");
        jdbc.sql("""
                insert into activity_feedback (activity_id, student_id, rating, comment) values (?, ?, ?, ?)
                on conflict (activity_id, student_id) do update set rating = excluded.rating, comment = excluded.comment
                """).params(id, viewer.studentId(), body.rating(), body.comment().strip()).update();
    }

    /** Adds a budget line, or changes it when lineId is given. */
    public void budget(Viewer viewer, UUID id, UUID lineId, Line line) {
        Held held = find(id);
        UUID saved = lineId == null ? UUID.randomUUID() : lineId;
        if (lineId == null) {
            jdbc.sql("insert into budget_lines (id, activity_id, head, planned, actual) values (?, ?, ?, ?, ?)")
                    .params(saved, id, line.head().strip(), line.planned(), line.actual()).update();
        } else if (jdbc.sql("update budget_lines set head = ?, planned = ?, actual = ? where id = ? and activity_id = ?")
                .params(line.head().strip(), line.planned(), line.actual(), lineId, id).update() == 0) {
            throw ApiException.notFound("budget line");
        }
        if (line.files() != null) files.attach(Owner.BUDGET_LINE, saved, viewer.userId(), line.files());
        audit.add(viewer.userId(), "budget changed", held.title());
    }

    public void removeLine(Viewer viewer, UUID id, UUID lineId) {
        Held held = find(id);
        jdbc.sql("delete from budget_lines where id = ? and activity_id = ?").params(lineId, id).update();
        audit.add(viewer.userId(), "budget line deleted", held.title());
    }

    public void report(Viewer viewer, UUID id, Report body) {
        Held held = find(id);
        if (!held.status().equals("Completed")) throw ApiException.invalid("Write the report after the activity is conducted.");
        jdbc.sql("update activities set report = ? where id = ?").params(body.report().strip(), id).update();
        files.attach(Owner.ACTIVITY, id, viewer.userId(), body.files());
        audit.add(viewer.userId(), "activity report saved", held.title());
    }

    /** Also locks the activity until the change is saved, so changes to it and to its event dashboard happen one after the other. */
    Held find(UUID id) {
        return jdbc.sql("select title, date, seats, status, proposed_by from activities where id = ? for update").param(id).query(Held.class).optional()
                .orElseThrow(() -> ApiException.notFound("activity"));
    }

    private static void ownProposal(Viewer viewer, Held held) {
        if (held.proposedBy() == null || !held.proposedBy().equals(viewer.studentId()) || !held.open())
            throw ApiException.forbidden("You can change only your own proposal, before it is approved.");
    }

    private void conductors(UUID id, List<UUID> students) {
        jdbc.sql("delete from activity_conductors where activity_id = ?").param(id).update();
        students.stream().distinct().forEach(s -> jdbc.sql("insert into activity_conductors values (?, ?)").params(id, s).update());
    }

    private long count(String sql, UUID id) {
        return jdbc.sql(sql).param(id).query(Long.class).single();
    }

    LocalDate today() {
        return LocalDate.ofInstant(clock.instant(), zone);
    }

    private static <T> Map<UUID, List<T>> group(List<T> rows, Function<T, UUID> key) {
        return rows.stream().collect(Collectors.groupingBy(key));
    }
}
