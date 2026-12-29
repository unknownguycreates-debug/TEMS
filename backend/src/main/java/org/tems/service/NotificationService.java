package org.tems.service;

import java.time.Clock;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.tems.config.TemsProperties;
import org.tems.dao.EmailOutboxDao;
import org.tems.dto.NotificationResponse;
import org.tems.exception.ApiException;
import org.tems.service.Viewers.Viewer;

/** Tells members about something new, in the portal and by email. */
@Service
@Transactional
public class NotificationService {
    private final JdbcClient jdbc;
    private final EmailOutboxDao outbox;
    private final TemsProperties settings;
    private final Clock clock;

    NotificationService(JdbcClient jdbc, EmailOutboxDao outbox, TemsProperties settings, Clock clock) {
        this.jdbc = jdbc;
        this.outbox = outbox;
        this.settings = settings;
        this.clock = clock;
    }

    /** Every member student whose login is on. Saved together with the change that caused it. */
    public void tellStudents(String title, String body, String link) {
        record Person(UUID userId, String name, String email) {}
        var people = jdbc.sql("select u.id as user_id, s.name, u.email from students s join users u on u.id = s.user_id where u.active")
                .query(Person.class).list();
        String subject = title.length() > 200 ? title.substring(0, 200) : title;
        var now = OffsetDateTime.now(clock);
        for (var person : people) {
            jdbc.sql("insert into notifications (id, user_id, title, body, link, at) values (?, ?, ?, ?, ?, ?)")
                    .params(UUID.randomUUID(), person.userId(), title, body, link, now).update();
            outbox.add(person.email(), subject, """
                    Hello %s,

                    %s

                    %s

                    %s
                    """.formatted(person.name(), title, body, settings.website() + link));
        }
    }

    /** A line under the bell for one student. */
    public void tellStudent(UUID studentId, String title, String body, String link) {
        jdbc.sql("insert into notifications (id, user_id, title, body, link, at) select ?, s.user_id, ?, ?, ?, ? from students s where s.id = ?")
                .params(UUID.randomUUID(), title, body, link, OffsetDateTime.now(clock), studentId).update();
    }

    /** A line under the bell for every student, without an email. */
    public void showStudents(String title, String body, String link) {
        jdbc.sql("select s.id from students s join users u on u.id = s.user_id where u.active").query(UUID.class).list()
                .forEach(student -> tellStudent(student, title, body, link));
    }

    /** A line under the bell for the Faculty Advisor and HOD. */
    public void tellManagers(String title, String body, String link) {
        jdbc.sql("select id from users where role <> 'STUDENT' and active").query(UUID.class).list()
                .forEach(user -> jdbc.sql("insert into notifications (id, user_id, title, body, link, at) values (?, ?, ?, ?, ?, ?)")
                        .params(UUID.randomUUID(), user, title, body, link, OffsetDateTime.now(clock)).update());
    }

    public String nameOf(UUID studentId) {
        return jdbc.sql("select name from students where id = ?").param(studentId).query(String.class).single();
    }

    /** The newest of this person's own notifications. */
    @Transactional(readOnly = true)
    public List<NotificationResponse> mine(Viewer viewer) {
        // The website knows a student by their student id, and the Faculty Advisor and HOD as "faculty".
        String reader = viewer.manages() ? "faculty" : viewer.studentId().toString();
        return jdbc.sql("select id, title, body, link, at, read from notifications where user_id = ? order by at desc limit 50").param(viewer.userId())
                .query((row, n) -> new NotificationResponse(row.getObject("id", UUID.class), row.getString("title"), row.getString("body"),
                        row.getObject("at", OffsetDateTime.class), row.getString("link"), reader, row.getBoolean("read") ? List.of(reader) : List.of()))
                .list();
    }

    public void read(Viewer viewer, UUID id) {
        int changed = jdbc.sql("update notifications set read = true where id = ? and user_id = ?").params(id, viewer.userId()).update();
        if (changed == 0) throw ApiException.notFound("notification");
    }
}
