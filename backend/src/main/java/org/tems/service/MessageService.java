package org.tems.service;

import org.tems.service.FileStore.Owner;
import org.tems.dto.SendMessage;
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

/** The private conversation between each student and the Faculty Advisor. The HOD has no access to it. */
@Service
@Transactional
public class MessageService {
    private static final long MAX_FILE = 10 * 1024 * 1024;

    private final JdbcClient jdbc;
    private final EmailOutboxDao outbox;
    private final TemsProperties settings;
    private final Clock clock;
    private final FileStore files;

    MessageService(JdbcClient jdbc, EmailOutboxDao outbox, TemsProperties settings, Clock clock, FileStore files) {
        this.files = files;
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

    /** Puts a message from the advisor in one student's chat, without an email. */
    public void tell(UUID studentId, String body, Link link) {
        insert(UUID.randomUUID(), studentId, "faculty", body, link);
    }

    /** A typed message. A student writes in their own conversation only. */
    public void send(Viewer viewer, UUID studentId, SendMessage message) {
        checkMayOpen(viewer, studentId);
        String body = message.body().strip();
        if (body.isEmpty() && message.files().isEmpty()) throw ApiException.invalid("Write a message or attach a file.");
        for (UUID file : message.files()) {
            boolean tooBig = jdbc.sql("select exists (select 1 from files where id = ? and size > ?)").params(file, MAX_FILE).query(Boolean.class).single();
            if (tooBig) throw ApiException.invalid("A file in a chat can be at most 10 MB.");
        }
        UUID id = UUID.randomUUID();
        var link = message.link() == null ? null : new Link(message.link().label(), message.link().to());
        insert(id, studentId, viewer.advisor() ? "faculty" : "student", body, link);
        files.attach(Owner.MESSAGE, id, viewer.userId(), message.files());
    }

    /** A student sees their own conversation, the Faculty Advisor all of them, and the HOD none. */
    @Transactional(readOnly = true)
    public List<MessageResponse> all(Viewer viewer) {
        var attached = files.attached(Owner.MESSAGE);
        return jdbc.sql("select * from messages where :advisor or student_id = :student order by at desc")
                .param("advisor", viewer.advisor()).param("student", viewer.studentId(), java.sql.Types.OTHER)
                .query((row, n) -> {
                    UUID id = row.getObject("id", UUID.class);
                    return new MessageResponse(id, row.getObject("student_id", UUID.class), row.getString("sender"),
                            row.getString("body"), row.getString("link_path").isEmpty() ? null : new Link(row.getString("link_label"), row.getString("link_path")),
                            row.getObject("at", OffsetDateTime.class), row.getBoolean("read"), attached.getOrDefault(id, List.of()));
                }).list();
    }

    /** Marks what the other side wrote in one conversation as read. */
    public void read(Viewer viewer, UUID studentId) {
        checkMayOpen(viewer, studentId);
        jdbc.sql("update messages set read = true where student_id = ? and sender = ? and not read")
                .params(studentId, viewer.advisor() ? "student" : "faculty").update();
    }

    private void insert(UUID id, UUID studentId, String sender, String body, Link link) {
        jdbc.sql("insert into messages (id, student_id, sender, body, link_label, link_path, at) values (?, ?, ?, ?, ?, ?, ?)")
                .params(id, studentId, sender, body, link == null ? "" : link.label(), link == null ? "" : link.to(), OffsetDateTime.now(clock)).update();
    }

    private void checkMayOpen(Viewer viewer, UUID studentId) {
        boolean theirs = viewer.advisor()
                ? jdbc.sql("select exists (select 1 from students where id = ?)").param(studentId).query(Boolean.class).single()
                : studentId.equals(viewer.studentId());
        if (!theirs) throw ApiException.notFound("conversation");
    }
}
