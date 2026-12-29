package org.tems.service;

import java.time.Clock;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.time.format.DateTimeFormatter;
import java.util.List;
import java.util.Locale;
import java.util.UUID;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.tems.config.TemsProperties;
import org.tems.dao.AuditLogDao;
import org.tems.dao.EmailOutboxDao;
import org.tems.dto.ReminderDtos.Reminder;
import org.tems.dto.ReminderDtos.Save;
import org.tems.exception.ApiException;
import org.tems.service.Viewers.Viewer;

/** Reminders from the Faculty Advisor or HOD, and what each person has read. */
@Service
@Transactional
public class ReminderService {
    private static final DateTimeFormatter DAY = DateTimeFormatter.ofPattern("d MMM yyyy", Locale.ENGLISH);

    private final JdbcClient jdbc;
    private final EmailOutboxDao outbox;
    private final AuditLogDao audit;
    private final TemsProperties settings;
    private final Clock clock;

    ReminderService(JdbcClient jdbc, EmailOutboxDao outbox, AuditLogDao audit, TemsProperties settings, Clock clock) {
        this.jdbc = jdbc;
        this.outbox = outbox;
        this.audit = audit;
        this.settings = settings;
        this.clock = clock;
    }

    /** Managers see every reminder. A student sees those meant for them. */
    @Transactional(readOnly = true)
    public List<Reminder> all(Viewer viewer) {
        return jdbc.sql("""
                select r.id, r.title, r.body, r.date, r.audience, coalesce(s.name, '') as by from reminders r
                left join staff s on s.user_id = r.created_by
                where :manages or r.audience in ('all', 'student', cast(:student as text))
                    or exists (select 1 from registrations g where r.audience = 'activity:' || g.activity_id and g.student_id = cast(:student as uuid))
                order by r.date, r.created_at
                """).param("manages", viewer.manages()).param("student", viewer.studentId() == null ? null : viewer.studentId().toString(), java.sql.Types.VARCHAR)
                .query(Reminder.class).list();
    }

    /** Members are emailed as soon as it is posted. It appears under the bell on its date. */
    public UUID add(Viewer viewer, Save body) {
        UUID id = UUID.randomUUID();
        jdbc.sql("insert into reminders (id, title, body, date, audience, created_by, created_at) values (?, ?, ?, ?, ?, ?, ?)")
                .params(id, body.title().strip(), body.body().strip(), body.date(), body.audience(), viewer.userId(), OffsetDateTime.now(clock)).update();
        email(body);
        audit.add(viewer.userId(), "reminder posted", body.title().strip());
        return id;
    }

    /** A changed reminder is unread again, and is not emailed a second time. */
    public void change(Viewer viewer, UUID id, Save body) {
        int changed = jdbc.sql("update reminders set title = ?, body = ?, date = ?, audience = ? where id = ?")
                .params(body.title().strip(), body.body().strip(), body.date(), body.audience(), id).update();
        if (changed == 0) throw ApiException.notFound("reminder");
        jdbc.sql("delete from read_marks where item_id = ?").param(id).update();
        audit.add(viewer.userId(), "reminder changed", body.title().strip());
    }

    public void delete(Viewer viewer, UUID id) {
        String title = jdbc.sql("delete from reminders where id = ? returning title").param(id).query(String.class).optional()
                .orElseThrow(() -> ApiException.notFound("reminder"));
        jdbc.sql("delete from read_marks where item_id = ?").param(id).update();
        audit.add(viewer.userId(), "reminder deleted", title);
    }

    @Transactional(readOnly = true)
    public List<UUID> read(Viewer viewer) {
        return jdbc.sql("select item_id from read_marks where user_id = ?").param(viewer.userId()).query(UUID.class).list();
    }

    public void markRead(Viewer viewer, UUID item) {
        jdbc.sql("insert into read_marks (user_id, item_id) values (?, ?) on conflict do nothing").params(viewer.userId(), item).update();
    }

    private void email(Save reminder) {
        record Person(UUID id, String name, String email) {}
        String audience = reminder.audience();
        if (audience.equals("faculty")) return;
        var people = jdbc.sql("""
                select s.id, s.name, u.email from students s join users u on u.id = s.user_id
                where u.active and (:audience in ('all', 'student', cast(s.id as text))
                    or exists (select 1 from registrations g where g.student_id = s.id and :audience = 'activity:' || g.activity_id))
                """).param("audience", audience).query(Person.class).list();
        for (var p : people) {
            outbox.add(p.email(), "Reminder: " + reminder.title().strip(), "Hello %s,\n\n%s\n\nDate: %s\n\n%s\n"
                    .formatted(p.name(), reminder.body().strip(), date(reminder.date()), settings.website() + "/reminders"));
        }
    }

    private static String date(LocalDate date) {
        return date.format(DAY);
    }
}
