package org.tems.service;

import java.util.HashSet;
import java.util.List;
import java.util.UUID;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.tems.config.TemsProperties;
import org.tems.dao.AuditLogDao;
import org.tems.dao.EmailOutboxDao;
import org.tems.exception.ApiException;
import org.tems.service.Viewers.Viewer;

/** Gives an activity its event dashboard, and decides who is on the team. Callers have locked the activity. */
@Service
@Transactional
public class EventTeamService {
    private final JdbcClient jdbc;
    private final EmailOutboxDao outbox;
    private final AuditLogDao audit;
    private final TemsProperties settings;

    private final NotificationService notifications;
    EventTeamService(JdbcClient jdbc, EmailOutboxDao outbox, AuditLogDao audit, TemsProperties settings, NotificationService notifications) {
        this.notifications = notifications;
        this.jdbc = jdbc;
        this.outbox = outbox;
        this.audit = audit;
        this.settings = settings;
    }

    public UUID create(Viewer viewer, UUID activityId, String title, List<UUID> team) {
        if (exists("select exists (select 1 from events where activity_id = ?)", activityId)) throw ApiException.taken("This activity already has an event dashboard.");
        UUID id = UUID.randomUUID();
        jdbc.sql("insert into events (id, activity_id, status) values (?, ?, 'Open')").params(id, activityId).update();
        audit.add(viewer.userId(), "event dashboard created", title);
        set(viewer, id, title, team);
        return id;
    }

    /** Only the members added now get an email. One whose login was switched off later may stay, but not be added. */
    public void set(Viewer viewer, UUID eventId, String title, List<UUID> team) {
        var earlier = new HashSet<>(jdbc.sql("select student_id from event_team where event_id = ?").param(eventId).query(UUID.class).list());
        jdbc.sql("delete from event_team where event_id = ?").param(eventId).update();
        for (UUID student : new HashSet<>(team)) {
            if (!earlier.contains(student)) invite(eventId, title, student);
            jdbc.sql("insert into event_team values (?, ?)").params(eventId, student).update();
        }
        if (!earlier.equals(new HashSet<>(team))) audit.add(viewer.userId(), "event team changed", title);
    }

    public boolean isOpen(UUID activityId) {
        return exists("select exists (select 1 from events where activity_id = ? and status = 'Open')", activityId);
    }

    private void invite(UUID eventId, String title, UUID student) {
        record Person(String name, String email) {}
        var person = jdbc.sql("select s.name, u.email from students s join users u on u.id = s.user_id where s.id = ? and u.active").param(student)
                .query(Person.class).optional().orElseThrow(() -> ApiException.notFound("member"));
        notifications.tellStudent(student, "You are on an event team", "You can now open the dashboard of " + title + ".", "/events/" + eventId);
        outbox.add(person.email(), "You are on an event team", """
                Hello %s,

                You are on the team of "%s". Open its dashboard to see the tasks, updates and files:

                %s

                Sign in with your normal login. The dashboard is open to you until the event is closed.
                """.formatted(person.name(), title, settings.website() + "/events/" + eventId));
    }

    private boolean exists(String sql, UUID id) {
        return jdbc.sql(sql).param(id).query(Boolean.class).single();
    }
}
