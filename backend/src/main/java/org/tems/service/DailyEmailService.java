package org.tems.service;

import java.time.Clock;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.time.temporal.ChronoUnit;
import java.util.Locale;
import java.util.UUID;
import java.util.concurrent.TimeUnit;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.tems.config.TemsProperties;
import org.tems.dao.EmailOutboxDao;

/**
 * The emails the portal sends by itself at 8 in the morning: a task due tomorrow, an overdue task (the day after, then every 3 days),
 * and an activity tomorrow that the member registered for. It looks every 15 minutes, so a server that was off at 8 catches up,
 * and each email carries a key that stops it going out twice.
 */
@Service
@Transactional
public class DailyEmailService {
    private static final LocalTime FROM = LocalTime.of(8, 0);
    private static final DateTimeFormatter DAY = DateTimeFormatter.ofPattern("d MMM yyyy", Locale.ENGLISH);

    private final JdbcClient jdbc;
    private final EmailOutboxDao outbox;
    private final TemsProperties settings;
    private final Clock clock;

    DailyEmailService(JdbcClient jdbc, EmailOutboxDao outbox, TemsProperties settings, Clock clock) {
        this.jdbc = jdbc;
        this.outbox = outbox;
        this.settings = settings;
        this.clock = clock;
    }

    @Scheduled(fixedDelay = 15, timeUnit = TimeUnit.MINUTES)
    void everyMorning() {
        var now = clock.instant().atZone(ZoneId.of(settings.zone()));
        if (!now.toLocalTime().isBefore(FROM)) queue(now.toLocalDate());
    }

    /** Queues whatever is due on this day. */
    public void queue(LocalDate today) {
        record Task(UUID id, String title, LocalDate due, String name, String email, String path) {}
        // Tasks with proof waiting or already done are left alone. Event tasks count while their event is open.
        var tasks = jdbc.sql("""
                select t.id, t.title, t.due, s.name, u.email, '/tasks/' || t.id as path
                from tasks t join students s on s.id = t.student_id join users u on u.id = s.user_id
                where u.active and t.status in ('To do', 'In progress')
                union all
                select t.id, t.title, t.due, s.name, u.email, '/events/' || e.id || '/tasks' as path
                from event_tasks t join events e on e.id = t.event_id join students s on s.id = t.student_id join users u on u.id = s.user_id
                where u.active and e.status = 'Open' and t.status <> 'Done'
                """).query(Task.class).list();
        for (var t : tasks) {
            long late = ChronoUnit.DAYS.between(t.due(), today);
            String subject;
            String text;
            if (late == -1) {
                subject = "Due tomorrow: " + t.title();
                text = "Your task \"" + t.title() + "\" is due tomorrow, " + t.due().format(DAY) + ".";
            } else if (late >= 1 && (late - 1) % 3 == 0) {
                subject = "Overdue: " + t.title();
                text = "Your task \"" + t.title() + "\" was due on " + t.due().format(DAY) + " and is not finished yet.";
            } else continue;
            send("task:" + t.id() + ":" + today, t.email(), subject, t.name(), text, t.path());
        }

        record Visit(UUID activityId, UUID studentId, String title, String time, String venue, String name, String email) {}
        var visits = jdbc.sql("""
                select a.id as activity_id, s.id as student_id, a.title, a.time, a.venue, s.name, u.email
                from registrations r join activities a on a.id = r.activity_id join students s on s.id = r.student_id join users u on u.id = s.user_id
                where u.active and a.status = 'Approved' and a.date = ?
                """).param(today.plusDays(1)).query(Visit.class).list();
        for (var v : visits) {
            send("activity:" + v.activityId() + ":" + v.studentId() + ":" + today, v.email(), "Tomorrow: " + v.title(), v.name(),
                    "You are registered for \"" + v.title() + "\", tomorrow at " + v.time() + ", " + (v.venue().isEmpty() ? "venue to be announced" : v.venue()) + ".",
                    "/activities/" + v.activityId());
        }
    }

    private void send(String key, String email, String subject, String name, String text, String path) {
        outbox.addOnce(key, email, subject, "Hello " + name + ",\n\n" + text + "\n\n" + settings.website() + path + "\n");
    }
}
