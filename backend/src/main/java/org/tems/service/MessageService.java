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
import org.tems.dto.MessageResponse;
import org.tems.dto.MessageResponse.Link;
import org.tems.exception.ApiException;
import org.tems.service.Viewers.Viewer;

/** Messages the portal writes in a student's conversation with the Faculty Advisor. */
@Service
@Transactional
public class MessageService {
    private final JdbcClient jdbc;
    private final EmailOutboxDao outbox;
    private final TemsProperties settings;
    private final Clock clock;

    MessageService(JdbcClient jdbc, EmailOutboxDao outbox, TemsProperties settings, Clock clock) {
        this.jdbc = jdbc;
        this.outbox = outbox;
        this.settings = settings;
        this.clock = clock;
    }

    /**
     * The same text as a message and an email to every member student whose login is on. Saved together with the change that caused it.
     * The website shows an unread message under the bell, so there is no separate notification.
     */
    public void tellStudents(String subject, String body, Link link) {
        record Person(UUID studentId, String name, String email) {}
        var people = jdbc.sql("select s.id as student_id, s.name, u.email from students s join users u on u.id = s.user_id where u.active")
                .query(Person.class).list();
        String shortSubject = subject.length() > 200 ? subject.substring(0, 200) : subject;
        var now = OffsetDateTime.now(clock);
        for (var person : people) {
            jdbc.sql("insert into messages (id, student_id, sender, body, link_label, link_path, at) values (?, ?, 'faculty', ?, ?, ?, ?)")
                    .params(UUID.randomUUID(), person.studentId(), body, link.label(), link.to(), now).update();
            outbox.add(person.email(), shortSubject, "Hello " + person.name() + ",\n\n" + body + "\n\nSee the details in the portal:\n" + settings.website() + link.to() + "\n");
        }
    }

    /** A student sees their own conversation. The Faculty Advisor and HOD see all of them. */
    @Transactional(readOnly = true)
    public List<MessageResponse> all(Viewer viewer) {
        return jdbc.sql("select * from messages where :manages or student_id = :student order by at desc")
                .param("manages", viewer.manages()).param("student", viewer.studentId(), java.sql.Types.OTHER)
                .query((row, n) -> new MessageResponse(row.getObject("id", UUID.class), row.getObject("student_id", UUID.class), row.getString("sender"),
                        row.getString("body"), row.getString("link_path").isEmpty() ? null : new Link(row.getString("link_label"), row.getString("link_path")),
                        row.getObject("at", OffsetDateTime.class), row.getBoolean("read")))
                .list();
    }

    /** Marks what the other side wrote in one conversation as read. */
    public void read(Viewer viewer, UUID studentId) {
        if (!viewer.manages() && !studentId.equals(viewer.studentId())) throw ApiException.notFound("conversation");
        jdbc.sql("update messages set read = true where student_id = ? and sender = ? and not read")
                .params(studentId, viewer.manages() ? "student" : "faculty").update();
    }
}
