package org.tems.service;

import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.List;
import java.util.Locale;
import java.util.UUID;
import java.util.stream.Collectors;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.tems.dao.AuditLogDao;
import org.tems.dto.LockerDtos.Answer;
import org.tems.dto.LockerDtos.Applicant;
import org.tems.dto.LockerDtos.Apply;
import org.tems.dto.LockerDtos.Decision;
import org.tems.dto.LockerDtos.Opportunity;
import org.tems.dto.LockerDtos.Resource;
import org.tems.dto.LockerDtos.SaveOpportunity;
import org.tems.dto.LockerDtos.SaveResource;
import org.tems.dto.MessageResponse.Link;
import org.tems.exception.ApiException;
import org.tems.service.FileStore.Owner;
import org.tems.service.Viewers.Viewer;
import tools.jackson.databind.json.JsonMapper;

/** The digital locker. Nothing is shown to members until the Faculty Advisor or HOD has verified it. */
@Service
@Transactional
public class LockerService {
    private static final DateTimeFormatter DAY = DateTimeFormatter.ofPattern("d MMMM yyyy", Locale.ENGLISH);

    /** What deciding on an application needs to know, locked until it is saved. */
    private record Held(String title, String type, String status, LocalDate deadline, String applyOn, String departments, int minYear, String documents) {}

    private final JdbcClient jdbc;
    private final ActivityService activities;
    private final FileStore files;
    private final AuditLogDao audit;
    private final JsonMapper json;
    private final NotificationService notifications;
    private final MessageService messages;

    LockerService(JdbcClient jdbc, ActivityService activities, FileStore files, AuditLogDao audit, JsonMapper json, NotificationService notifications,
            MessageService messages) {
        this.jdbc = jdbc;
        this.activities = activities;
        this.files = files;
        this.audit = audit;
        this.json = json;
        this.notifications = notifications;
        this.messages = messages;
    }

    /** A student sees what is verified, what they applied to, and what they suggested. Of the applications, only their own. */
    @Transactional(readOnly = true)
    public List<Opportunity> opportunities(Viewer viewer) {
        record Sent(UUID id, UUID opportunityId, UUID studentId, LocalDate date, String statement, String answers, String status) {}
        var attached = files.attached(Owner.APPLICATION);
        var sent = jdbc.sql("select id, opportunity_id, student_id, date, statement, answers::text as answers, status from applications order by date, id").query(Sent.class).list().stream()
                .filter(a -> viewer.manages() || a.studentId().equals(viewer.studentId()))
                .collect(Collectors.groupingBy(Sent::opportunityId));
        return jdbc.sql("select * from opportunities order by deadline nulls last, title").query((row, n) -> {
            UUID id = row.getObject("id", UUID.class);
            LocalDate deadline = row.getObject("deadline", LocalDate.class);
            UUID by = row.getObject("suggested_by", UUID.class);
            return new Opportunity(id, row.getString("title"), row.getString("provider"), row.getString("type"), row.getString("description"),
                    row.getString("amount"), deadline == null ? "" : deadline.toString(), row.getString("link"), row.getString("apply_on"),
                    departments(row.getString("departments")), row.getInt("min_year"), row.getString("documents"), row.getString("status"),
                    by == null ? "" : by.toString(), row.getString("remark"),
                    sent.getOrDefault(id, List.of()).stream()
                            .map(a -> new Applicant(a.studentId(), a.date(), a.statement(), List.of(json.readValue(a.answers(), Answer[].class)), attached.getOrDefault(a.id(), List.of()), a.status())).toList());
        }).list().stream()
                .filter(o -> viewer.manages() || o.status().equals("Verified") || !o.applicants().isEmpty()
                        || o.suggestedBy().equals(String.valueOf(viewer.studentId())))
                .toList();
    }

    /** Anyone may add one. A student's is kept as their suggestion. */
    public UUID create(Viewer viewer, SaveOpportunity b) {
        UUID id = UUID.randomUUID();
        jdbc.sql("""
                insert into opportunities (id, title, provider, type, description, amount, deadline, link, apply_on, departments, min_year, documents, suggested_by)
                values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?::jsonb, ?, ?, ?)
                """).params(id, b.title().strip(), b.provider().strip(), b.type(), b.description().strip(), b.amount().strip(), b.deadline(), b.link(),
                b.applyOn(), json.writeValueAsString(b.departments()), b.minYear(), b.documents().strip(), viewer.studentId()).update();
        audit.add(viewer.userId(), viewer.manages() ? "opportunity added" : "opportunity suggested", b.title().strip());
        if (!viewer.manages()) notifications.tellManagers("Opportunity to verify", b.title().strip(), "/locker/" + id);
        return id;
    }

    public void save(Viewer viewer, UUID id, SaveOpportunity b) {
        find(id);
        jdbc.sql("""
                update opportunities set title = ?, provider = ?, type = ?, description = ?, amount = ?, deadline = ?, link = ?, apply_on = ?,
                    departments = ?::jsonb, min_year = ?, documents = ? where id = ?
                """).params(b.title().strip(), b.provider().strip(), b.type(), b.description().strip(), b.amount().strip(), b.deadline(), b.link(),
                b.applyOn(), json.writeValueAsString(b.departments()), b.minYear(), b.documents().strip(), id).update();
        audit.add(viewer.userId(), "opportunity changed", b.title().strip());
    }

    public void decide(Viewer viewer, UUID id, Decision body) {
        var held = find(id);
        if (!held.status().equals("To verify")) throw ApiException.invalid("This opportunity has already been decided.");
        String remark = body.verified() ? "" : body.remark().strip();
        if (!body.verified() && remark.isEmpty()) throw ApiException.invalid("Say why it is not suitable.");
        jdbc.sql("update opportunities set status = ?, remark = ? where id = ?").params(body.verified() ? "Verified" : "Declined", remark, id).update();
        audit.add(viewer.userId(), body.verified() ? "opportunity verified" : "opportunity declined", held.title());
        if (body.verified()) announce(id);
        else jdbc.sql("select suggested_by from opportunities where id = ? and suggested_by is not null").param(id).query(UUID.class).optional()
                .ifPresent(student -> notifications.tellStudent(student, "Opportunity not published", held.title() + ". " + remark, "/locker/" + id));
    }

    /** Tells every student, also those who cannot apply. An opportunity is verified once, so this happens once. One whose last date has passed is not announced. */
    private void announce(UUID id) {
        record Open(String title, String provider, String type, String amount, LocalDate deadline, String departments, int minYear, String applyOn) {}
        var o = jdbc.sql("select title, provider, type, amount, deadline, departments::text as departments, min_year, apply_on from opportunities where id = ?")
                .param(id).query(Open.class).single();
        if (o.deadline() != null && o.deadline().isBefore(activities.today())) return;
        var departments = departments(o.departments());
        String text = """
                %s from %s is open.

                Type: %s
                Amount or benefit: %s
                Last date to apply: %s
                Who can apply: %s, %s
                Apply on: %s""".formatted(o.title(), o.provider(), o.type(), o.amount().isEmpty() ? "See the official page" : o.amount(),
                o.deadline() == null ? "No fixed date" : o.deadline().format(DAY),
                departments.isEmpty() ? "All departments" : String.join(", ", departments), o.minYear() > 1 ? "year " + o.minYear() + " and above" : "all years",
                o.applyOn().equals("Portal") ? "This portal" : "The official site");
        messages.tellStudents("New opportunity: " + o.title(), text, new Link(o.title(), "/locker/" + id));
    }

    public void close(Viewer viewer, UUID id) {
        var held = find(id);
        if (!held.status().equals("Verified")) throw ApiException.invalid("Only a verified opportunity can be closed.");
        jdbc.sql("update opportunities set status = 'Closed' where id = ?").param(id).update();
        audit.add(viewer.userId(), "opportunity closed", held.title());
    }

    public void delete(Viewer viewer, UUID id) {
        var held = find(id);
        jdbc.sql("delete from opportunities where id = ?").param(id).update();
        audit.add(viewer.userId(), "opportunity deleted", held.title());
    }

    /** For the official site this only records that the student applied there, with proof. */
    public void apply(Viewer viewer, UUID id, Apply body) {
        if (viewer.studentId() == null) throw ApiException.forbidden("Only member students apply.");
        var held = find(id);
        if (!held.status().equals("Verified") || (held.deadline() != null && held.deadline().isBefore(activities.today())))
            throw ApiException.invalid("Applications are closed.");
        record Profile(int year, String department) {}
        var profile = jdbc.sql("select year, department from students where id = ?").param(viewer.studentId()).query(Profile.class).single();
        var departments = departments(held.departments());
        if (profile.year() < held.minYear() || (!departments.isEmpty() && !departments.contains(profile.department())))
            throw ApiException.forbidden("You cannot apply for this one.");
        var answers = held.applyOn().equals("Portal") ? answered(held, body) : outside(body);
        UUID application = UUID.randomUUID();
        int added = jdbc.sql("insert into applications (id, opportunity_id, student_id, date, answers) values (?, ?, ?, ?, ?::jsonb) on conflict (opportunity_id, student_id) do nothing")
                .params(application, id, viewer.studentId(), activities.today(), json.writeValueAsString(answers)).update();
        if (added == 0) throw ApiException.invalid("You have already applied.");
        files.attach(Owner.APPLICATION, application, viewer.userId(), body.files());
        notifications.tellManagers("New application", notifications.nameOf(viewer.studentId()) + " applied for " + held.title() + ".", "/locker/" + id);
    }

    /** Every question of this type of opportunity, in order, and at least one document. */
    private static List<Answer> answered(Held held, Apply body) {
        var form = ApplicationForm.of(held.type());
        if (!body.answers().stream().map(Answer::question).toList().equals(form.questions()))
            throw ApiException.invalid("The questions have changed. Refresh the page and apply again.");
        for (var a : body.answers()) if (a.answer().isBlank()) throw ApiException.invalid("Answer this question: " + a.question());
        if (body.files().isEmpty()) throw ApiException.invalid("Attach at least one file: " + (held.documents().isEmpty() ? form.documents() : held.documents()));
        return body.answers().stream().map(a -> new Answer(a.question(), a.answer().strip())).toList();
    }

    /** Applied on the official site: this keeps the proof, and the application number when there is one. */
    private static List<Answer> outside(Apply body) {
        if (body.files().isEmpty()) throw ApiException.invalid("Attach at least one file: " + ApplicationForm.PROOF);
        return body.answers().stream().filter(a -> a.question().equals(ApplicationForm.APPLICATION_NUMBER) && !a.answer().isBlank()).limit(1)
                .map(a -> new Answer(a.question(), a.answer().strip())).toList();
    }

    public void applicantStatus(Viewer viewer, UUID id, UUID studentId, String status) {
        var held = find(id);
        int changed = jdbc.sql("update applications set status = ? where opportunity_id = ? and student_id = ?").params(status, id, studentId).update();
        if (changed == 0) throw ApiException.notFound("application");
        audit.add(viewer.userId(), "application marked " + status.toLowerCase(), held.title());
        notifications.tellStudent(studentId, "Application: " + status.toLowerCase(), held.title(), "/locker/" + id);
    }

    @Transactional(readOnly = true)
    public List<Resource> resources() {
        var attached = files.attached(Owner.RESOURCE);
        return jdbc.sql("select * from resources order by date desc, title").query((row, n) -> {
            UUID id = row.getObject("id", UUID.class);
            return new Resource(id, row.getString("title"), row.getString("category"), row.getString("description"), row.getString("link"),
                    attached.getOrDefault(id, List.of()), row.getObject("date", LocalDate.class));
        }).list();
    }

    public void addResource(Viewer viewer, SaveResource b) {
        UUID id = UUID.randomUUID();
        jdbc.sql("insert into resources (id, title, category, description, link, date) values (?, ?, ?, ?, ?, ?)")
                .params(id, b.title().strip(), b.category(), b.description().strip(), b.link(), activities.today()).update();
        files.attach(Owner.RESOURCE, id, viewer.userId(), b.files());
        audit.add(viewer.userId(), "resource added", b.title().strip());
        notifications.tellStudents("New in the Digital Locker: " + b.title().strip(), b.description().strip(), "/locker/resources");
    }

    public void saveResource(Viewer viewer, UUID id, SaveResource b) {
        int changed = jdbc.sql("update resources set title = ?, category = ?, description = ?, link = ? where id = ?")
                .params(b.title().strip(), b.category(), b.description().strip(), b.link(), id).update();
        if (changed == 0) throw ApiException.notFound("resource");
        files.attach(Owner.RESOURCE, id, viewer.userId(), b.files());
        audit.add(viewer.userId(), "resource changed", b.title().strip());
    }

    public void deleteResource(Viewer viewer, UUID id) {
        String title = jdbc.sql("delete from resources where id = ? returning title").param(id).query(String.class).optional()
                .orElseThrow(() -> ApiException.notFound("resource"));
        audit.add(viewer.userId(), "resource deleted", title);
    }

    private Held find(UUID id) {
        return jdbc.sql("select title, type, status, deadline, apply_on, departments::text as departments, min_year, documents from opportunities where id = ? for update")
                .param(id).query(Held.class).optional().orElseThrow(() -> ApiException.notFound("opportunity"));
    }

    private List<String> departments(String stored) {
        return List.of(json.readValue(stored, String[].class));
    }
}
