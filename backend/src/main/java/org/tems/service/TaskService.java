package org.tems.service;

import org.tems.dto.MessageResponse.Link;
import java.util.Locale;
import java.time.format.DateTimeFormatter;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.tems.dao.AuditLogDao;
import org.tems.dto.TaskDtos.Assign;
import org.tems.dto.TaskDtos.Decision;
import org.tems.dto.TaskDtos.Proof;
import org.tems.dto.TaskDtos.SaveSprint;
import org.tems.dto.TaskDtos.SaveTask;
import org.tems.dto.TaskDtos.SendProof;
import org.tems.dto.TaskDtos.Sprint;
import org.tems.dto.TaskDtos.Task;
import org.tems.exception.ApiException;
import org.tems.service.FileStore.Owner;
import org.tems.service.Viewers.Viewer;

/** Sprints and tasks. The Faculty Advisor and HOD plan and check them; a student works on their own. */
@Service
@Transactional
public class TaskService {
    private static final DateTimeFormatter DAY = DateTimeFormatter.ofPattern("d MMM yyyy", Locale.ENGLISH);

    /** A task as it is now, locked until the change is saved. */
    private record Held(UUID studentId, String title, String status) {}

    private final JdbcClient jdbc;
    private final ActivityService activities;
    private final FileStore files;
    private final AuditLogDao audit;

    private final NotificationService notifications;
    private final MessageService messages;
    TaskService(JdbcClient jdbc, ActivityService activities, FileStore files, AuditLogDao audit, NotificationService notifications, MessageService messages) {
        this.messages = messages;
        this.notifications = notifications;
        this.jdbc = jdbc;
        this.activities = activities;
        this.files = files;
        this.audit = audit;
    }

    @Transactional(readOnly = true)
    public List<Sprint> sprints() {
        return jdbc.sql("select id, name, goal, start_date as start, end_date as \"end\" from sprints order by start_date desc").query(Sprint.class).list();
    }

    /** Students get their own tasks only. */
    @Transactional(readOnly = true)
    public List<Task> tasks(Viewer viewer) {
        record Sent(UUID taskId, String link, String note, LocalDate date) {}
        var proofs = jdbc.sql("select task_id, link, note, date from task_proofs").query(Sent.class).list().stream()
                .collect(Collectors.toMap(Sent::taskId, Function.identity()));
        var attached = files.attached(Owner.TASK);
        return jdbc.sql("select * from tasks order by due, title").query((row, n) -> {
            UUID id = row.getObject("id", UUID.class);
            var sent = proofs.get(id);
            LocalDate done = row.getObject("done_on", LocalDate.class);
            return new Task(id, row.getObject("sprint_id", UUID.class), row.getObject("student_id", UUID.class), row.getString("title"),
                    row.getString("description"), row.getString("proof_needed"), row.getObject("due", LocalDate.class), row.getString("priority"),
                    row.getInt("points"), row.getString("status"),
                    sent == null ? null : new Proof(attached.getOrDefault(id, List.of()), sent.link(), sent.note(), sent.date()),
                    row.getString("remark"), done == null ? "" : done.toString());
        }).list().stream().filter(t -> viewer.manages() || t.studentId().equals(viewer.studentId())).toList();
    }

    public UUID createSprint(Viewer viewer, SaveSprint body) {
        UUID id = UUID.randomUUID();
        jdbc.sql("insert into sprints (id, name, goal, start_date, end_date) values (?, ?, ?, ?, ?)")
                .params(id, body.name().strip(), body.goal().strip(), body.start(), lastDay(body)).update();
        audit.add(viewer.userId(), "sprint created", body.name().strip());
        return id;
    }

    public void saveSprint(Viewer viewer, UUID id, SaveSprint body) {
        int changed = jdbc.sql("update sprints set name = ?, goal = ?, start_date = ?, end_date = ? where id = ?")
                .params(body.name().strip(), body.goal().strip(), body.start(), lastDay(body), id).update();
        if (changed == 0) throw ApiException.notFound("sprint");
        audit.add(viewer.userId(), "sprint changed", body.name().strip());
    }

    /** Its tasks and their proof go with it. */
    public void deleteSprint(Viewer viewer, UUID id) {
        String name = jdbc.sql("delete from sprints where id = ? returning name").param(id).query(String.class).optional()
                .orElseThrow(() -> ApiException.notFound("sprint"));
        audit.add(viewer.userId(), "sprint deleted", name);
    }

    public void assign(Viewer viewer, Assign body) {
        checkSprint(body.sprintId());
        for (UUID student : body.studentIds().stream().distinct().toList()) {
            checkStudent(student);
            UUID task = UUID.randomUUID();
            jdbc.sql("insert into tasks (id, sprint_id, student_id, title, description, proof_needed, due, priority, points) values (?, ?, ?, ?, ?, ?, ?, ?, ?)")
                    .params(task, body.sprintId(), student, body.title().strip(), body.description().strip(), body.proofNeeded().strip(),
                            body.due(), body.priority(), body.points()).update();
            notifications.tellStudent(student, "New task for you", body.title().strip() + ". Due " + body.due().format(DAY) + ".", "/tasks/" + task);
        }
        audit.add(viewer.userId(), "task assigned", body.title().strip());
    }

    /** A task given to another student starts afresh, without the earlier student's proof. */
    public void save(Viewer viewer, UUID id, SaveTask body) {
        var held = find(id);
        checkSprint(body.sprintId());
        checkStudent(body.studentId());
        record Before(String description, String proofNeeded, LocalDate due) {}
        var before = jdbc.sql("select description, proof_needed, due from tasks where id = ?").param(id).query(Before.class).single();
        jdbc.sql("update tasks set sprint_id = ?, student_id = ?, title = ?, description = ?, proof_needed = ?, due = ?, priority = ?, points = ? where id = ?")
                .params(body.sprintId(), body.studentId(), body.title().strip(), body.description().strip(), body.proofNeeded().strip(),
                        body.due(), body.priority(), body.points(), id).update();
        if (!held.studentId().equals(body.studentId())) {
            jdbc.sql("delete from task_proofs where task_id = ?").param(id).update();
            jdbc.sql("update tasks set status = 'To do', remark = '', done_on = null where id = ?").param(id).update();
            notifications.tellStudent(body.studentId(), "New task for you", body.title().strip() + ". Due " + body.due().format(DAY) + ".", "/tasks/" + id);
            notifications.tellStudent(held.studentId(), "Task given to another student", held.title(), "/tasks");
        } else {
            var changes = new StringBuilder();
            if (!held.title().equals(body.title().strip())) changes.append("\nNew name: ").append(body.title().strip());
            if (!before.due().equals(body.due())) changes.append("\nNew due date: ").append(body.due().format(DAY)).append(", earlier ").append(before.due().format(DAY));
            if (!before.description().equals(body.description().strip())) changes.append("\nWhat needs to be done: ").append(body.description().strip());
            if (!before.proofNeeded().equals(body.proofNeeded().strip())) changes.append("\nProof needed: ").append(body.proofNeeded().strip());
            if (!changes.isEmpty()) messages.tell(held.studentId(), "I have changed your task \"" + body.title().strip() + "\"." + changes, new Link(body.title().strip(), "/tasks/" + id));
        }
        audit.add(viewer.userId(), "task changed", body.title().strip());
    }

    public void delete(Viewer viewer, UUID id) {
        var held = find(id);
        jdbc.sql("delete from tasks where id = ?").param(id).update();
        audit.add(viewer.userId(), "task deleted", held.title());
    }

    /** Between To do and In progress. A student cannot reopen an accepted task. */
    public void move(Viewer viewer, UUID id, String status) {
        var held = findOwn(viewer, id);
        if (!viewer.manages() && held.status().equals("Done")) throw ApiException.invalid("This task is already accepted.");
        jdbc.sql("update tasks set status = ?, done_on = null where id = ?").params(status, id).update();
        if (viewer.manages()) audit.add(viewer.userId(), "task moved", held.title());
    }

    /** The student of the task sends it for review, or replaces what they sent. */
    public void prove(Viewer viewer, UUID id, SendProof body) {
        var held = findOwn(viewer, id);
        if (!held.studentId().equals(viewer.studentId())) throw ApiException.forbidden("Only the student of this task uploads its proof.");
        if (held.status().equals("Done")) throw ApiException.invalid("This task is already accepted.");
        if (body.files().isEmpty() && body.link().isEmpty()) throw ApiException.invalid("Add at least one file or a link.");
        jdbc.sql("""
                insert into task_proofs (task_id, link, note, date) values (?, ?, ?, ?)
                on conflict (task_id) do update set link = excluded.link, note = excluded.note, date = excluded.date
                """).params(id, body.link(), body.note().strip(), activities.today()).update();
        files.attach(Owner.TASK, id, viewer.userId(), body.files());
        jdbc.sql("update tasks set status = 'In review' where id = ?").param(id).update();
        notifications.tellManagers("Task ready for review", held.title() + ", by " + notifications.nameOf(held.studentId()) + ".", "/tasks/" + id);
    }

    public void decide(Viewer viewer, UUID id, Decision body) {
        var held = find(id);
        if (!held.status().equals("In review")) throw ApiException.invalid("There is no proof waiting for this task.");
        String remark = body.remark().strip();
        if (body.accepted()) {
            jdbc.sql("update tasks set status = 'Done', done_on = ?, remark = '' where id = ?").params(activities.today(), id).update();
        } else {
            if (remark.isEmpty()) throw ApiException.invalid("Say what should change.");
            jdbc.sql("update tasks set status = 'In progress', remark = ? where id = ?").params(remark, id).update();
        }
        audit.add(viewer.userId(), body.accepted() ? "task accepted" : "task sent back", held.title());
        messages.tell(held.studentId(), body.accepted() ? "I have accepted your work on \"" + held.title() + "\". Well done." : "\"" + held.title() + "\" needs changes: " + remark,
                new Link(held.title(), "/tasks/" + id));
    }

    private Held find(UUID id) {
        return jdbc.sql("select student_id, title, status from tasks where id = ? for update").param(id).query(Held.class).optional()
                .orElseThrow(() -> ApiException.notFound("task"));
    }

    /** Other students are not told that the task exists. */
    private Held findOwn(Viewer viewer, UUID id) {
        var held = find(id);
        if (!viewer.manages() && !held.studentId().equals(viewer.studentId())) throw ApiException.notFound("task");
        return held;
    }

    private void checkSprint(UUID id) {
        if (!jdbc.sql("select exists (select 1 from sprints where id = ?)").param(id).query(Boolean.class).single())
            throw ApiException.invalid("Choose a sprint.");
    }

    private void checkStudent(UUID id) {
        if (!jdbc.sql("select exists (select 1 from students where id = ?)").param(id).query(Boolean.class).single())
            throw ApiException.invalid("Choose members of the branch.");
    }

    private static LocalDate lastDay(SaveSprint body) {
        return body.end().isBefore(body.start()) ? body.start() : body.end();
    }
}
