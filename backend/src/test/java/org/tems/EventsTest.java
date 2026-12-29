package org.tems;

import static org.assertj.core.api.Assertions.assertThat;

import io.zonky.test.db.postgres.embedded.EmbeddedPostgres;
import java.io.IOException;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.time.ZoneId;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.Callable;
import java.util.concurrent.Executors;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.stream.Stream;
import java.util.stream.StreamSupport;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.util.ReflectionTestUtils;
import org.tems.dao.EmailOutboxDao;
import org.tems.service.DailyEmailService;
import org.tems.service.FileStore;
import tools.jackson.databind.JsonNode;

/** Daily work: event dashboards, attendance sessions, sprints, tasks and the digital locker, seen by the Faculty Advisor, the HOD, the event team, other students and someone who is not signed in. */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT, properties = {"tems.send-emails=false", "tems.files-dir=target/test-files"})
@ActiveProfiles("local")
class EventsTest {
    private static final String PASSWORD = "tems-local-123";
    private static final String TODAY = LocalDate.now(ZoneId.of("Asia/Kolkata")).toString();
    private static final AtomicInteger COUNT = new AtomicInteger();

    @DynamicPropertySource
    static void database(DynamicPropertyRegistry registry) throws IOException {
        var postgres = EmbeddedPostgres.builder().start();
        registry.add("spring.datasource.url", () -> postgres.getJdbcUrl("postgres", "postgres"));
        registry.add("spring.datasource.username", () -> "postgres");
        registry.add("spring.datasource.password", () -> "postgres");
    }

    @LocalServerPort int port;
    @Autowired JdbcClient jdbc;
    @Autowired FileStore files;
    @Autowired DailyEmailService daily;
    @Autowired EmailOutboxDao outbox;

    private record Student(Browser browser, String id, String email, String enrollment) {}

    /** An open dashboard of an approved activity. */
    private record Event(String activity, String id) {
        String path() {
            return "/api/events/" + id;
        }
    }

    private Browser signedIn(String login, String password) {
        var browser = new Browser(port);
        assertThat(browser.login(login, password).status()).isEqualTo(200);
        return browser;
    }

    private Browser advisor() {
        return signedIn("advisor@tems.local", PASSWORD);
    }

    private Student student() {
        int n = COUNT.incrementAndGet();
        String email = "team" + n + "@tems.local";
        var added = advisor().post("/api/students", Map.of("name", "Member " + n, "enrollment", "TEAM" + n, "department", "CSIT", "year", 1, "joined", "2026-12-01", "email", email));
        assertThat(added.status()).as(added.body().toString()).isEqualTo(201);
        String token = lastEmail(email).lines().filter(l -> l.contains("/set-password#")).findFirst().orElseThrow().split("#")[1].strip();
        new Browser(port).post("/api/auth/password", Map.of("token", token, "password", "a good password"));
        return new Student(signedIn(email, "a good password"), added.body().path("id").asString(), email, "TEAM" + n);
    }

    private String lastEmail(String email) {
        return jdbc.sql("select body from email_outbox where recipient = ? order by created_at desc limit 1").param(email).query(String.class).single();
    }

    private long invitations(Student s) {
        return jdbc.sql("select count(*) from email_outbox where recipient = ? and subject = 'You are on an event team'").param(s.email()).query(Long.class).single();
    }

    private static String propose(Browser by, String date, int seats) {
        var added = by.post("/api/activities", Map.of("title", "Event " + COUNT.incrementAndGet(), "category", "Workshop", "description", "About it", "date", date, "time", "10:00",
                "venue", "", "seats", seats, "conductedBy", List.of()));
        assertThat(added.status()).as(added.body().toString()).isEqualTo(201);
        return added.body().path("id").asString();
    }

    private static Map<String, Object> approval(Student... team) {
        return Map.of("approved", true, "remark", "", "team", Stream.of(team).map(Student::id).toList());
    }

    private Event event(String date, int seats, Student... team) {
        String activity = propose(advisor(), date, seats);
        var made = advisor().post("/api/events", Map.of("activityId", activity, "team", Stream.of(team).map(Student::id).toList()));
        assertThat(made.status()).as(made.body().toString()).isEqualTo(201);
        return new Event(activity, made.body().path("id").asString());
    }

    private static JsonNode find(Browser browser, String path, String field, String value) {
        return browser.get(path).body().valueStream().filter(r -> r.path(field).asString().equals(value)).findFirst().orElse(null);
    }

    private static JsonNode see(Browser browser, Event e) {
        return find(browser, "/api/events", "id", e.id());
    }

    private static String attendance(Browser browser, Event e, Student s) {
        return find(browser, "/api/activities", "id", e.activity()).path("participants").valueStream()
                .filter(p -> p.path("studentId").asString().equals(s.id())).findFirst().orElseThrow().path("attendance").asString();
    }

    @Test
    void approvesAnActivityAndGivesTheChosenStudentsItsDashboard() {
        var proposer = student();
        var helper = student();
        var outsider = student();
        String activity = propose(proposer.browser(), TODAY, 10);
        String decision = "/api/activities/" + activity + "/decision";
        assertThat(proposer.browser().put(decision, approval(proposer)).status()).isEqualTo(403);
        assertThat(new Browser(port).put(decision, approval(proposer)).status()).isEqualTo(401);

        assertThat(advisor().put(decision, approval(proposer, helper)).status()).isEqualTo(204);
        assertThat(find(advisor(), "/api/activities", "id", activity).path("status").asString()).isEqualTo("Approved");
        for (var s : List.of(proposer, helper)) {
            var seen = find(s.browser(), "/api/events", "activityId", activity);
            assertThat(seen.path("team")).hasSize(2);
            assertThat(jdbc.sql("select body from email_outbox where recipient = ? and subject = 'You are on an event team'").param(s.email()).query(String.class).single())
                    .contains("http://localhost:5173/events/" + seen.path("id").asString());
        }
        assertThat(find(outsider.browser(), "/api/events", "activityId", activity)).isNull();
        assertThat(invitations(outsider)).isZero();
        assertThat(new Browser(port).get("/api/events").status()).isEqualTo(401);
        assertThat(jdbc.sql("select count(*) from audit_log a join activities x on x.title = a.subject where x.id = ?::uuid and a.action in ('activity approved', 'event dashboard created')")
                .param(activity).query(Long.class).single()).isEqualTo(2);
    }

    @Test
    void letsTheHodAssignAndApprovesWithoutADashboardWhenNoneIsAskedFor() {
        var s = student();
        var hod = signedIn("hod@tems.local", PASSWORD);
        String with = propose(s.browser(), TODAY, 10);
        String without = propose(s.browser(), TODAY, 10);
        assertThat(hod.put("/api/activities/" + with + "/decision", approval(s)).status()).isEqualTo(204);
        assertThat(hod.put("/api/activities/" + without + "/decision", Map.of("approved", true, "remark", "")).status()).isEqualTo(204);
        assertThat(find(s.browser(), "/api/events", "activityId", with)).isNotNull();
        assertThat(find(hod, "/api/events", "activityId", without)).isNull();
    }

    @Test
    void savesNeitherTheApprovalNorTheDashboardWhenAMemberCannotBeAssigned() {
        var proposer = student();
        var off = student();
        advisor().put("/api/students/" + off.id() + "/active", Map.of("active", false));
        String activity = propose(proposer.browser(), TODAY, 10);
        assertThat(advisor().put("/api/activities/" + activity + "/decision", approval(proposer, off)).status()).isEqualTo(404);
        assertThat(find(advisor(), "/api/activities", "id", activity).path("status").asString()).isEqualTo("Proposed");
        assertThat(find(advisor(), "/api/events", "activityId", activity)).isNull();
        assertThat(invitations(proposer)).isZero();

        var sentBack = Map.of("approved", false, "remark", "Add a venue", "team", List.of(proposer.id()));
        assertThat(advisor().put("/api/activities/" + activity + "/decision", sentBack).status()).isEqualTo(400);
        assertThat(advisor().post("/api/events", Map.of("activityId", activity, "team", List.of())).status()).as("not approved").isEqualTo(400);
    }

    @Test
    void allowsOneDashboardForEachActivityAndChangesItsTeam() {
        var first = student();
        var second = student();
        var e = event(TODAY, 10, first);
        assertThat(advisor().post("/api/events", Map.of("activityId", e.activity(), "team", List.of())).status()).isEqualTo(409);
        assertThat(first.browser().post("/api/events", Map.of("activityId", e.activity(), "team", List.of())).status()).isEqualTo(403);
        assertThat(first.browser().put(e.path() + "/team", Map.of("team", List.of(first.id(), second.id()))).status()).isEqualTo(403);

        assertThat(advisor().put(e.path() + "/team", Map.of("team", List.of(first.id(), second.id()))).status()).isEqualTo(204);
        assertThat(invitations(first)).as("told only once").isEqualTo(1);
        assertThat(invitations(second)).isEqualTo(1);
        assertThat(advisor().put(e.path() + "/team", Map.of("team", List.of(second.id()))).status()).isEqualTo(204);
        assertThat(see(first.browser(), e)).isNull();
        assertThat(see(second.browser(), e)).isNotNull();
        assertThat(first.browser().post(e.path() + "/updates", Map.of("body", "Still here")).status()).isEqualTo(404);
    }

    @Test
    void sharesTasksAndUpdatesWithTheTeamOnly() {
        var one = student();
        var two = student();
        var outsider = student();
        var e = event(TODAY, 10, one, two);
        var task = Map.of("title", "Book the hall", "studentId", two.id(), "due", TODAY);
        assertThat(advisor().post(e.path() + "/tasks", task).status()).isEqualTo(204);
        assertThat(advisor().post(e.path() + "/tasks", Map.of("title", "X", "studentId", outsider.id(), "due", TODAY)).status()).as("not on the team").isEqualTo(400);
        String path = e.path() + "/tasks/" + see(two.browser(), e).path("tasks").path(0).path("id").asString();
        // The team sees the tasks. The one who does it changes only its status.
        assertThat(two.browser().post(e.path() + "/tasks", task).status()).isEqualTo(403);
        assertThat(two.browser().put(path, task).status()).isEqualTo(403);
        assertThat(two.browser().delete(path).status()).isEqualTo(403);
        assertThat(one.browser().put(path + "/status", Map.of("status", "Done")).status()).as("not their task").isEqualTo(403);
        assertThat(two.browser().put(path + "/status", Map.of("status", "In progress", "title", "Changed", "studentId", one.id(), "due", "2099-01-01")).status()).isEqualTo(204);
        var moved = see(one.browser(), e).path("tasks").path(0);
        assertThat(moved.path("status").asString()).isEqualTo("In progress");
        assertThat(moved.path("title").asString()).isEqualTo("Book the hall");
        assertThat(moved.path("studentId").asString()).isEqualTo(two.id());
        assertThat(moved.path("due").asString()).isEqualTo(TODAY);
        var hod = signedIn("hod@tems.local", PASSWORD);
        assertThat(hod.put(path, Map.of("title", "Book the big hall", "studentId", one.id(), "due", TODAY)).status()).isEqualTo(204);
        assertThat(hod.put(path + "/status", Map.of("status", "Done")).status()).isEqualTo(204);
        assertThat(advisor().put(path + "/status", Map.of("status", "Lost")).status()).isEqualTo(400);
        assertThat(one.browser().post(e.path() + "/updates", Map.of("body", "Hall booked")).status()).isEqualTo(204);
        assertThat(advisor().post(e.path() + "/updates", Map.of("body", "Well done")).status()).isEqualTo(204);

        var seen = see(two.browser(), e);
        assertThat(seen.path("tasks").path(0).path("status").asString()).isEqualTo("Done");
        assertThat(seen.path("updates").path(0).path("by").asString()).isEqualTo("Prof. Vivek Kulkarni");
        assertThat(seen.path("updates").path(1).path("body").asString()).isEqualTo("Hall booked");

        // Tasks of one event cannot be reached through another.
        var other = event(TODAY, 10, outsider);
        assertThat(advisor().delete(other.path() + "/tasks/" + path.substring(path.lastIndexOf('/') + 1)).status()).isEqualTo(404);
        for (var b : List.of(outsider.browser(), new Browser(port))) {
            int refused = b == outsider.browser() ? 404 : 401;
            int notManager = b == outsider.browser() ? 403 : 401;
            assertThat(b.post(e.path() + "/tasks", task).status()).isEqualTo(notManager);
            assertThat(b.put(path, task).status()).isEqualTo(notManager);
            assertThat(b.put(path + "/status", Map.of("status", "Done")).status()).isEqualTo(refused);
            assertThat(b.delete(path).status()).isEqualTo(notManager);
            assertThat(b.post(e.path() + "/updates", Map.of("body", "Hello")).status()).isEqualTo(refused);
            assertThat(b.post(e.path() + "/files", Map.of("files", List.of())).status()).isEqualTo(refused);
            assertThat(b.post(e.path() + "/participants", Map.of("studentId", outsider.id())).status()).isEqualTo(refused);
            assertThat(b.put(e.path() + "/participants/" + one.id(), Map.of("attendance", "Present")).status()).isEqualTo(refused);
            assertThat(b.post(e.path() + "/attendance", null).status()).isEqualTo(refused);
            assertThat(b.delete(e.path() + "/attendance").status()).isEqualTo(refused);
        }
        assertThat(advisor().delete(path).status()).isEqualTo(204);
        assertThat(see(one.browser(), e).path("tasks")).isEmpty();
    }

    @Test
    void keepsEventFilesForTheTeamAndOutOfTheCleanup() {
        var one = student();
        var two = student();
        var outsider = student();
        var e = event(TODAY, 10, one, two);
        String plan = one.browser().file("plan.pdf", "%PDF-1.4 plan");
        assertThat(two.browser().post(e.path() + "/files", Map.of("files", List.of(plan))).status()).as("someone else's upload").isEqualTo(400);
        assertThat(one.browser().post(e.path() + "/files", Map.of("files", List.of(plan))).status()).isEqualTo(204);
        String bill = two.browser().file("bill.pdf", "%PDF-1.4 bill");
        assertThat(two.browser().post(e.path() + "/files", Map.of("files", List.of(bill))).status()).isEqualTo(204);
        assertThat(see(one.browser(), e).path("files")).as("the first file stays").hasSize(2);

        jdbc.sql("update files set created_at = created_at - interval '3 days' where id in (?::uuid, ?::uuid)").params(plan, bill).update();
        ReflectionTestUtils.invokeMethod(files, "removeLeftovers");
        assertThat(two.browser().download("/api/files/" + plan)).isNotEmpty();
        assertThat(advisor().download("/api/files/" + plan)).isNotEmpty();
        assertThat(outsider.browser().download("/api/files/" + plan)).isEmpty();
        assertThat(new Browser(port).download("/api/files/" + plan)).isEmpty();
        assertThat(one.browser().delete(e.path() + "/files/" + bill).status()).isEqualTo(204);
        assertThat(see(one.browser(), e).path("files")).hasSize(1);
    }

    @Test
    void letsTheTeamRegisterMembersAndTakeAttendanceWithACode() {
        var helper = student();
        var guest = student();
        var late = student();
        var e = event(TODAY, 1, helper);
        assertThat(helper.browser().post(e.path() + "/participants", Map.of("studentId", guest.id())).status()).isEqualTo(204);
        assertThat(helper.browser().post(e.path() + "/participants", Map.of("studentId", late.id())).status()).as("no seat left").isEqualTo(400);
        assertThat(advisor().post(e.path() + "/participants", Map.of("studentId", late.id())).status()).isEqualTo(204);

        assertThat(helper.browser().post(e.path() + "/attendance", null).status()).isEqualTo(204);
        String old = see(helper.browser(), e).path("code").asString();
        helper.browser().post(e.path() + "/attendance", null);
        String code = see(helper.browser(), e).path("code").asString();
        assertThat(code).hasSize(6).isNotEqualTo(old);
        assertThat(guest.browser().get("/api/events").body().toString()).doesNotContain(code);

        assertThat(guest.browser().post("/api/attendance", Map.of("code", old, "collegeId", guest.enrollment())).status()).isEqualTo(400);
        assertThat(guest.browser().post("/api/attendance", Map.of("code", code, "collegeId", late.enrollment())).status()).as("another college ID").isEqualTo(400);
        assertThat(helper.browser().post("/api/attendance", Map.of("code", code, "collegeId", helper.enrollment())).status()).as("not registered").isEqualTo(400);
        assertThat(advisor().post("/api/attendance", Map.of("code", code, "collegeId", guest.enrollment())).status()).isEqualTo(403);
        assertThat(new Browser(port).post("/api/attendance", Map.of("code", code, "collegeId", guest.enrollment())).status()).isEqualTo(401);
        assertThat(guest.browser().post("/api/attendance", Map.of("code", " " + code.toLowerCase(), "collegeId", guest.enrollment())).status()).isEqualTo(200);
        assertThat(attendance(advisor(), e, guest)).isEqualTo("Present");

        assertThat(helper.browser().delete(e.path() + "/attendance").status()).isEqualTo(204);
        assertThat(attendance(advisor(), e, late)).isEqualTo("Absent");
        assertThat(late.browser().post("/api/attendance", Map.of("code", code, "collegeId", late.enrollment())).status()).isEqualTo(400);
        assertThat(helper.browser().put(e.path() + "/participants/" + late.id(), Map.of("attendance", "Present")).status()).isEqualTo(204);
        assertThat(attendance(advisor(), e, late)).isEqualTo("Present");
    }

    @Test
    void stopsGuessingACodeAfterFiveWrongOnes() throws Exception {
        var helper = student();
        var guest = student();
        var e = event(TODAY, 10, helper);
        helper.browser().post(e.path() + "/participants", Map.of("studentId", guest.id()));
        helper.browser().post(e.path() + "/attendance", null);
        var right = Map.of("code", see(helper.browser(), e).path("code").asString(), "collegeId", guest.enrollment());
        var wrong = Map.of("code", "000000", "collegeId", guest.enrollment());
        try (var pool = Executors.newFixedThreadPool(5)) {
            Callable<Integer> guess = () -> guest.browser().post("/api/attendance", wrong).status();
            for (var f : pool.invokeAll(List.of(guess, guess, guess, guess, guess))) assertThat(f.get()).isEqualTo(400);
        }
        assertThat(guest.browser().post("/api/attendance", right).error()).contains("Too many wrong codes");
        jdbc.sql("update code_tries set locked_until = now() - interval '1 minute' where student_id = ?::uuid").param(guest.id()).update();
        assertThat(guest.browser().post("/api/attendance", right).status()).isEqualTo(200);
    }

    @Test
    void closesAnEventIntoAReportThatOutlivesItsDashboard() {
        var helper = student();
        var guest = student();
        var absent = student();
        var advisor = advisor();
        var e = event(TODAY, 10, helper);
        String activity = "/api/activities/" + e.activity();
        for (var s : List.of(guest, absent)) helper.browser().post(e.path() + "/participants", Map.of("studentId", s.id()));
        helper.browser().put(e.path() + "/participants/" + guest.id(), Map.of("attendance", "Present"));
        advisor.post(e.path() + "/tasks", Map.of("title", "Buy snacks", "studentId", helper.id(), "due", TODAY));
        helper.browser().post(e.path() + "/updates", Map.of("body", "Ready"));
        String bill = helper.browser().file("bill.pdf", "%PDF-1.4 bill");
        helper.browser().post(e.path() + "/files", Map.of("files", List.of(bill)));
        advisor.post(activity + "/budget", Map.of("head", "Snacks", "planned", 500, "actual", 450));

        assertThat(advisor.put(activity + "/complete", null).error()).contains("open event dashboard");
        assertThat(advisor.delete(e.path()).status()).as("still open").isEqualTo(400);
        assertThat(helper.browser().post(e.path() + "/close", null).status()).isEqualTo(403);
        var closed = advisor.post(e.path() + "/close", null);
        assertThat(closed.status()).as(closed.body().toString()).isEqualTo(201);
        String report = closed.body().path("id").asString();

        assertThat(find(advisor, "/api/activities", "id", e.activity()).path("status").asString()).isEqualTo("Completed");
        assertThat(attendance(advisor, e, absent)).isEqualTo("Absent");
        assertThat(see(helper.browser(), e)).isNull();
        assertThat(advisor.post(e.path() + "/close", null).status()).isEqualTo(400);
        assertThat(advisor.post(e.path() + "/updates", Map.of("body", "Late")).status()).isEqualTo(400);
        assertThat(helper.browser().get("/api/event-reports").body()).isEmpty();
        assertThat(new Browser(port).get("/api/event-reports").status()).isEqualTo(401);

        assertThat(advisor.delete(e.path()).status()).isEqualTo(204);
        assertThat(advisor.delete(activity).status()).isEqualTo(204);
        jdbc.sql("update files set created_at = created_at - interval '3 days' where id = ?::uuid").param(bill).update();
        ReflectionTestUtils.invokeMethod(files, "removeLeftovers");
        var kept = find(signedIn("hod@tems.local", PASSWORD), "/api/event-reports", "id", report);
        assertThat(kept.path("activityId").asString()).isEmpty();
        assertThat(kept.path("team")).hasSize(1);
        assertThat(kept.path("members").valueStream().map(m -> m.path("attendance").asString()).toList()).containsExactlyInAnyOrder("Present", "Absent");
        assertThat(kept.path("tasks").path(0).path("title").asString()).isEqualTo("Buy snacks");
        assertThat(kept.path("updates").asInt()).isEqualTo(1);
        assertThat(kept.path("planned").asInt()).isEqualTo(500);
        assertThat(kept.path("spent").asInt()).isEqualTo(450);
        assertThat(advisor.download("/api/files/" + bill)).isNotEmpty();
        assertThat(helper.browser().delete("/api/event-reports/" + report).status()).isEqualTo(403);
        assertThat(advisor.delete("/api/event-reports/" + report).status()).isEqualTo(204);
    }

    @Test
    void takesSessionAttendanceWithACodeThatStudentsNeverReceive() {
        var invited = student();
        var other = student();
        var advisor = advisor();
        var body = Map.of("title", "Weekly meeting", "members", List.of(invited.id()));
        assertThat(invited.browser().post("/api/sessions", body).status()).isEqualTo(403);
        var started = advisor.post("/api/sessions", body);
        assertThat(started.status()).as(started.body().toString()).isEqualTo(201);
        String id = started.body().path("id").asString();
        String path = "/api/sessions/" + id;
        String code = find(advisor, "/api/sessions", "id", id).path("code").asString();
        assertThat(code).hasSize(6);

        assertThat(invited.browser().get("/api/sessions").body().toString()).contains(id).doesNotContain(code);
        assertThat(other.browser().get("/api/sessions").body().toString()).doesNotContain(id);
        assertThat(invited.browser().post(path + "/code", null).status()).isEqualTo(403);
        assertThat(invited.browser().put(path + "/members/" + invited.id(), Map.of("status", "Present")).status()).isEqualTo(403);
        assertThat(invited.browser().delete(path).status()).isEqualTo(403);
        assertThat(other.browser().post("/api/attendance", Map.of("code", code, "collegeId", other.enrollment())).error()).contains("not on the list");

        var marked = invited.browser().post("/api/attendance", Map.of("code", code.toLowerCase(), "collegeId", invited.enrollment()));
        assertThat(marked.body().path("title").asString()).isEqualTo("Weekly meeting");
        assertThat(find(advisor, "/api/sessions", "id", id).path("members").get(0).path("status").asString()).isEqualTo("Present");

        assertThat(advisor.post(path + "/code", null).status()).isEqualTo(204);
        String renewed = find(advisor, "/api/sessions", "id", id).path("code").asString();
        assertThat(renewed).isNotEqualTo(code);
        assertThat(invited.browser().post("/api/attendance", Map.of("code", code, "collegeId", invited.enrollment())).status()).isEqualTo(400);
        assertThat(advisor.delete(path + "/code").status()).isEqualTo(204);
        assertThat(invited.browser().post("/api/attendance", Map.of("code", renewed, "collegeId", invited.enrollment())).status()).isEqualTo(400);
        assertThat(advisor.post(path + "/code", null).status()).as("already ended").isEqualTo(400);
        assertThat(advisor.put(path + "/members/" + invited.id(), Map.of("status", "Absent")).status()).isEqualTo(204);
        assertThat(advisor.delete(path).status()).isEqualTo(204);
        assertThat(advisor.get("/api/sessions").body().toString()).doesNotContain(id);
    }

    @Test
    void marksWhoeverDidNotAnswerAbsentAndExpectsEveryoneWhenNobodyIsChosen() {
        var quiet = student();
        var advisor = advisor();
        String id = advisor.post("/api/sessions", Map.of("title", "General body", "members", List.of())).body().path("id").asString();
        assertThat(advisor.delete("/api/sessions/" + id + "/code").status()).isEqualTo(204);
        var seen = find(quiet.browser(), "/api/sessions", "id", id);
        assertThat(seen.path("members").size()).as("only their own mark").isEqualTo(1);
        assertThat(seen.path("members").get(0).path("status").asString()).isEqualTo("Absent");
    }

    private String sprint(Browser advisor) {
        var made = advisor.post("/api/sprints", Map.of("name", "Sprint", "goal", "Get ready", "start", TODAY, "end", TODAY));
        assertThat(made.status()).as(made.body().toString()).isEqualTo(201);
        return made.body().path("id").asString();
    }

    private JsonNode assign(Browser advisor, String sprint, Student student) {
        String title = "Task " + COUNT.incrementAndGet();
        var made = advisor.post("/api/tasks", Map.of("sprintId", sprint, "studentIds", List.of(student.id()), "title", title,
                "description", "Print the banner", "proofNeeded", "A photo", "due", TODAY, "priority", "High", "points", 3));
        assertThat(made.status()).as(made.body().toString()).isEqualTo(204);
        return find(advisor, "/api/tasks", "title", title);
    }

    @Test
    void takesATaskFromAssignmentThroughProofToAccepted() {
        var owner = student();
        var other = student();
        var advisor = advisor();
        String id = assign(advisor, sprint(advisor), owner).path("id").asString();
        String path = "/api/tasks/" + id;

        assertThat(owner.browser().get("/api/tasks").body().toString()).contains(id);
        assertThat(other.browser().get("/api/tasks").body().toString()).doesNotContain(id);
        assertThat(other.browser().put(path + "/status", Map.of("status", "In progress")).status()).isEqualTo(404);
        assertThat(owner.browser().put(path + "/status", Map.of("status", "Done")).status()).isEqualTo(400);
        assertThat(owner.browser().put(path + "/status", Map.of("status", "In progress")).status()).isEqualTo(204);
        assertThat(owner.browser().put(path + "/decision", Map.of("accepted", true, "remark", "")).status()).isEqualTo(403);
        assertThat(advisor.put(path + "/decision", Map.of("accepted", true, "remark", "")).status()).as("no proof yet").isEqualTo(400);

        assertThat(owner.browser().put(path + "/proof", Map.of("files", List.of(), "link", "", "note", "")).status()).isEqualTo(400);
        assertThat(owner.browser().put(path + "/proof", Map.of("files", List.of(), "link", "javascript:alert(1)", "note", "")).status()).isEqualTo(400);
        assertThat(advisor.put(path + "/proof", Map.of("files", List.of(), "link", "https://ieee.org", "note", "")).status()).isEqualTo(403);
        String photo = owner.browser().file("banner.pdf", "%PDF-1.4 banner");
        var proof = Map.of("files", List.of(photo), "link", "", "note", "Printed");
        assertThat(other.browser().put(path + "/proof", proof).status()).isEqualTo(404);
        assertThat(owner.browser().put(path + "/proof", proof).status()).isEqualTo(204);
        assertThat(find(advisor, "/api/tasks", "id", id).path("status").asString()).isEqualTo("In review");
        assertThat(advisor.download("/api/files/" + photo)).isNotEmpty();
        assertThat(other.browser().download("/api/files/" + photo)).isEmpty();

        assertThat(advisor.put(path + "/decision", Map.of("accepted", false, "remark", " ")).status()).isEqualTo(400);
        assertThat(advisor.put(path + "/decision", Map.of("accepted", false, "remark", "Too dark")).status()).isEqualTo(204);
        assertThat(find(owner.browser(), "/api/tasks", "id", id).path("remark").asString()).isEqualTo("Too dark");
        assertThat(owner.browser().put(path + "/proof", proof).status()).isEqualTo(204);
        assertThat(advisor.put(path + "/decision", Map.of("accepted", true, "remark", "")).status()).isEqualTo(204);
        var done = find(owner.browser(), "/api/tasks", "id", id);
        assertThat(done.path("status").asString()).isEqualTo("Done");
        assertThat(done.path("doneOn").asString()).isEqualTo(TODAY);
        assertThat(owner.browser().put(path + "/status", Map.of("status", "To do")).status()).isEqualTo(400);
        assertThat(owner.browser().put(path + "/proof", proof).status()).isEqualTo(400);
    }

    @Test
    void startsAReassignedTaskAfreshAndDeletesTasksWithTheirSprint() {
        var first = student();
        var second = student();
        var advisor = advisor();
        String sprint = sprint(advisor);
        var task = assign(advisor, sprint, first);
        String id = task.path("id").asString();
        first.browser().put("/api/tasks/" + id + "/proof", Map.of("files", List.of(), "link", "https://ieee.org", "note", ""));

        var change = new HashMap<String, Object>(Map.of("sprintId", sprint, "studentId", second.id(), "title", task.path("title").asString(),
                "description", "Print it", "proofNeeded", "A photo", "due", TODAY, "priority", "Low", "points", 1));
        assertThat(first.browser().put("/api/tasks/" + id, change).status()).isEqualTo(403);
        assertThat(advisor.put("/api/tasks/" + id, change).status()).isEqualTo(204);
        var moved = find(second.browser(), "/api/tasks", "id", id);
        assertThat(moved.path("status").asString()).isEqualTo("To do");
        assertThat(moved.path("proof").isNull()).isTrue();
        assertThat(first.browser().get("/api/tasks").body().toString()).doesNotContain(id);

        assertThat(second.browser().post("/api/sprints", Map.of("name", "Mine", "goal", "x", "start", TODAY, "end", TODAY)).status()).isEqualTo(403);
        assertThat(second.browser().delete("/api/sprints/" + sprint).status()).isEqualTo(403);
        assertThat(advisor.delete("/api/sprints/" + sprint).status()).isEqualTo(204);
        assertThat(advisor.get("/api/tasks").body().toString()).doesNotContain(id);
    }

    private static Map<String, Object> opportunity(String title, String applyOn, int minYear, String documents) {
        var body = new HashMap<String, Object>(Map.of("title", title, "provider", "IEEE", "type", "Grant", "description", "Money for a project",
                "amount", "5000", "link", "https://ieee.org/grant", "applyOn", applyOn, "departments", List.of(), "minYear", minYear, "documents", documents));
        body.put("deadline", null);
        return body;
    }

    private static String offer(Browser by, Map<String, Object> body) {
        var made = by.post("/api/opportunities", body);
        assertThat(made.status()).as(made.body().toString()).isEqualTo(201);
        return made.body().path("id").asString();
    }

    private static Map<String, Object> application(List<String> files, String... questionsAndAnswers) {
        var answers = new java.util.ArrayList<Map<String, String>>();
        for (int i = 0; i < questionsAndAnswers.length; i += 2) answers.add(Map.of("question", questionsAndAnswers[i], "answer", questionsAndAnswers[i + 1]));
        return Map.of("answers", answers, "files", files);
    }

    private static Map<String, Object> grantApplication(String project, String... files) {
        return application(List.of(files), "Project or activity the grant is for", project, "What you will spend the money on", "Sensors", "Amount you need (₹)", "5000");
    }

    private static final Map<String, Object> PUBLISH = Map.of("verified", true, "remark", "");

    @Test
    void publishesAnOpportunityOnlyOnceVerifiedAndKeepsApplicationsPrivate() {
        var applicant = student();
        var other = student();
        var advisor = advisor();
        String id = offer(advisor, opportunity("Project grant", "Portal", 1, "A plan"));
        String path = "/api/opportunities/" + id;
        String apply = path + "/applications";
        assertThat(applicant.browser().get("/api/opportunities").body().toString()).doesNotContain(id);
        assertThat(applicant.browser().post(apply, grantApplication("Robot")).status()).isEqualTo(400);
        assertThat(applicant.browser().put(path + "/decision", Map.of("verified", true, "remark", "")).status()).isEqualTo(403);
        assertThat(advisor.put(path + "/decision", Map.of("verified", true, "remark", "")).status()).isEqualTo(204);
        assertThat(applicant.browser().get("/api/opportunities").body().toString()).contains(id);

        assertThat(applicant.browser().post(apply, grantApplication("Robot")).error()).isEqualTo("Attach at least one file: A plan");
        String plan = applicant.browser().file("plan.pdf", "%PDF-1.4 plan");
        assertThat(other.browser().post(apply, grantApplication("Mine", plan)).status()).as("not their file").isEqualTo(400);
        assertThat(applicant.browser().post(apply, grantApplication(" Robot ", plan)).status()).isEqualTo(204);
        assertThat(applicant.browser().post(apply, grantApplication("Again", plan)).error()).contains("already applied");
        assertThat(advisor.post(apply, grantApplication("x")).status()).isEqualTo(403);

        assertThat(find(other.browser(), "/api/opportunities", "id", id).path("applicants").size()).isZero();
        var sent = find(advisor, "/api/opportunities", "id", id).path("applicants").get(0);
        assertThat(sent.path("answers").get(0).path("question").asString()).isEqualTo("Project or activity the grant is for");
        assertThat(sent.path("answers").get(0).path("answer").asString()).isEqualTo("Robot");
        assertThat(sent.path("files").get(0).path("id").asString()).isEqualTo(plan);
        assertThat(advisor.download("/api/files/" + plan)).isNotEmpty();
        assertThat(other.browser().download("/api/files/" + plan)).isEmpty();
        assertThat(applicant.browser().put(apply + "/" + applicant.id(), Map.of("status", "Selected")).status()).isEqualTo(403);
        assertThat(advisor.put(apply + "/" + applicant.id(), Map.of("status", "Selected")).status()).isEqualTo(204);

        assertThat(advisor.put(path + "/close", null).status()).isEqualTo(204);
        assertThat(find(applicant.browser(), "/api/opportunities", "id", id).path("applicants").get(0).path("status").asString()).isEqualTo("Selected");
        assertThat(other.browser().get("/api/opportunities").body().toString()).doesNotContain(id);
        assertThat(applicant.browser().delete(path).status()).isEqualTo(403);
        assertThat(advisor.delete(path).status()).isEqualTo(204);
    }

    @Test
    void keepsSuggestionsWithTheirAuthorAndChecksWhoMayApply() {
        var author = student();
        var other = student();
        var advisor = advisor();
        String id = offer(author.browser(), opportunity("Senior prize", "Official site", 4, ""));
        assertThat(author.browser().get("/api/opportunities").body().toString()).contains(id);
        assertThat(other.browser().get("/api/opportunities").body().toString()).doesNotContain(id);
        assertThat(advisor.put("/api/opportunities/" + id + "/decision", Map.of("verified", false, "remark", "")).status()).isEqualTo(400);
        assertThat(advisor.put("/api/opportunities/" + id + "/decision", Map.of("verified", true, "remark", "")).status()).isEqualTo(204);
        assertThat(other.browser().post("/api/opportunities/" + id + "/applications", application(List.of())).status())
                .as("first year, open to fourth").isEqualTo(403);
        var bad = opportunity("Bad link", "Portal", 1, "");
        bad.put("link", "javascript:alert(1)");
        assertThat(advisor.post("/api/opportunities", bad).status()).isEqualTo(400);
    }

    @Test
    void asksEveryTypeItsOwnQuestionsAndAlwaysForADocument() {
        var applicant = student();
        var advisor = advisor();
        var forms = Map.of(
                "Grant", List.of("Project or activity the grant is for", "What you will spend the money on", "Amount you need (₹)"),
                "Scholarship", List.of("Latest CGPA or percentage", "Achievements that support your application", "Other scholarships you receive now"),
                "Travel grant", List.of("Event you want to attend", "Its dates and place", "Your part in it", "Travel and registration cost (₹)"),
                "Competition", List.of("Team name and members", "Your idea in short"),
                "Call for papers", List.of("Paper title", "Authors", "Abstract"));
        forms.forEach((type, questions) -> {
            var body = opportunity("A " + type, "Portal", 1, "");
            body.put("type", type);
            String id = offer(advisor, body);
            advisor.put("/api/opportunities/" + id + "/decision", PUBLISH);
            String apply = "/api/opportunities/" + id + "/applications";
            String[] full = questions.stream().flatMap(q -> Stream.of(q, "Something")).toArray(String[]::new);
            String[] blank = full.clone();
            blank[blank.length - 1] = "  ";
            String file = applicant.browser().file("paper.pdf", "%PDF-1.4 " + type);
            assertThat(applicant.browser().post(apply, application(List.of(file))).error()).as(type).contains("questions have changed");
            assertThat(applicant.browser().post(apply, application(List.of(file), blank)).error()).as(type).isEqualTo("Answer this question: " + questions.getLast());
            assertThat(applicant.browser().post(apply, application(List.of(), full)).error()).as(type).startsWith("Attach at least one file: ");
            assertThat(applicant.browser().post(apply, application(List.of(file), full)).status()).as(type).isEqualTo(204);
        });
    }

    @Test
    void needsProofOfAnApplicationOnTheOfficialSite() {
        var applicant = student();
        var other = student();
        var advisor = advisor();
        String id = offer(advisor, opportunity("Outside grant", "Official site", 1, ""));
        advisor.put("/api/opportunities/" + id + "/decision", PUBLISH);
        String apply = "/api/opportunities/" + id + "/applications";
        assertThat(applicant.browser().post(apply, application(List.of(), "Application number", "A-17")).error()).isEqualTo("Attach at least one file: Receipt or screenshot of your application");
        String receipt = applicant.browser().file("receipt.pdf", "%PDF-1.4 receipt");
        assertThat(applicant.browser().post(apply, application(List.of(receipt), "Application number", "A-17")).status()).isEqualTo(204);
        String mine = other.browser().file("mine.pdf", "%PDF-1.4 mine");
        assertThat(other.browser().post(apply, application(List.of(mine))).status()).as("the number is optional").isEqualTo(204);

        assertThat(find(advisor, "/api/opportunities", "id", id).path("applicants").size()).isEqualTo(2);
        var seen = find(applicant.browser(), "/api/opportunities", "id", id).path("applicants");
        assertThat(seen.size()).as("only their own").isEqualTo(1);
        assertThat(seen.get(0).path("answers").get(0).path("answer").asString()).isEqualTo("A-17");
        assertThat(advisor.download("/api/files/" + receipt)).isNotEmpty();
        assertThat(applicant.browser().download("/api/files/" + receipt)).isNotEmpty();
        assertThat(other.browser().download("/api/files/" + receipt)).isEmpty();
        assertThat(new Browser(port).download("/api/files/" + receipt)).isEmpty();
    }

    @Test
    void keepsTheStatementOfAnEarlierApplicationReadable() {
        var applicant = student();
        var advisor = advisor();
        String id = offer(advisor, opportunity("Older grant", "Portal", 1, ""));
        advisor.put("/api/opportunities/" + id + "/decision", PUBLISH);
        jdbc.sql("insert into applications (id, opportunity_id, student_id, date, statement) values (gen_random_uuid(), ?::uuid, ?::uuid, current_date, 'Sent before')").params(id, applicant.id()).update();
        var seen = find(applicant.browser(), "/api/opportunities", "id", id).path("applicants").get(0);
        assertThat(seen.path("statement").asString()).isEqualTo("Sent before");
        assertThat(seen.path("answers").size()).isZero();
    }

    private long messagesAbout(Browser who, String opportunity) {
        return StreamSupport.stream(who.get("/api/messages").body().spliterator(), false).filter(m -> m.path("link").path("to").asString("").equals("/locker/" + opportunity)).count();
    }

    @Test
    void emailsAndMessagesEveryStudentOnceWhenAnOpportunityIsPublished() {
        var suggester = student();
        var first = student();
        var off = student();
        var advisor = advisor();
        advisor.put("/api/students/" + off.id() + "/active", Map.of("active", false));
        String title = "Senior grant " + COUNT.incrementAndGet();
        String subject = "New opportunity: " + title;
        var body = opportunity(title, "Portal", 4, "");
        body.put("deadline", "2099-03-05");
        String id = offer(suggester.browser(), body);
        String path = "/api/opportunities/" + id;
        assertThat(emails(first.email(), subject)).as("only suggested").isZero();
        assertThat(first.browser().put(path + "/decision", PUBLISH).status()).isEqualTo(403);

        assertThat(signedIn("hod@tems.local", PASSWORD).put(path + "/decision", PUBLISH).status()).isEqualTo(204);
        for (var s : List.of(suggester, first)) { // Both are in year 1, and it is open to year 4.
            assertThat(emails(s.email(), subject)).isEqualTo(1);
            assertThat(messagesAbout(s.browser(), id)).isEqualTo(1);
            assertThat(s.browser().get("/api/notifications").body().toString()).as("the message is the one entry under the bell").doesNotContain(title);
        }
        assertThat(lastEmail(first.email())).contains(title + " from IEEE", "5 March 2099", "year 4 and above", "/locker/" + id);
        assertThat(emails(off.email(), subject)).as("login off").isZero();
        assertThat(jdbc.sql("select count(*) from messages where student_id = ?::uuid").param(off.id()).query(Integer.class).single()).isZero();

        assertThat(advisor.put(path + "/decision", PUBLISH).status()).as("already published").isEqualTo(400);
        body.put("amount", "9000");
        assertThat(advisor.put(path, body).status()).isEqualTo(204);
        assertThat(advisor.put(path + "/close", null).status()).isEqualTo(204);
        assertThat(advisor.put(path + "/decision", PUBLISH).status()).isEqualTo(400);
        assertThat(emails(first.email(), subject)).isEqualTo(1);
        assertThat(messagesAbout(first.browser(), id)).isEqualTo(1);

        var message = first.browser().get("/api/messages").body().get(0);
        assertThat(message.path("from").asString()).isEqualTo("faculty");
        assertThat(message.path("studentId").asString()).as("only their own conversation").isEqualTo(first.id());
        assertThat(message.path("read").asBoolean()).isFalse();
        assertThat(messagesAbout(advisor, id)).isGreaterThanOrEqualTo(2);
        assertThat(suggester.browser().put("/api/messages/" + first.id() + "/read", null).status()).as("not theirs").isEqualTo(404);
        assertThat(advisor.put("/api/messages/" + first.id() + "/read", null).status()).isEqualTo(204);
        assertThat(first.browser().get("/api/messages").body().get(0).path("read").asBoolean()).as("the advisor reads only what the student wrote").isFalse();
        assertThat(first.browser().put("/api/messages/" + first.id() + "/read", null).status()).isEqualTo(204);
        assertThat(first.browser().get("/api/messages").body().get(0).path("read").asBoolean()).isTrue();
        assertThat(new Browser(port).get("/api/messages").status()).isEqualTo(401);
    }

    @Test
    void tellsNobodyAboutADeclinedOrPastOpportunity() {
        var reader = student();
        var advisor = advisor();
        String declined = offer(advisor, opportunity("Not suitable", "Portal", 1, ""));
        assertThat(advisor.put("/api/opportunities/" + declined + "/decision", Map.of("verified", false, "remark", "Not for students")).status()).isEqualTo(204);
        var old = opportunity("Long gone", "Portal", 1, "");
        old.put("deadline", "2020-01-01");
        String past = offer(advisor, old);
        assertThat(advisor.put("/api/opportunities/" + past + "/decision", PUBLISH).status()).isEqualTo(204);
        assertThat(messagesAbout(reader.browser(), declined) + messagesAbout(reader.browser(), past)).isZero();
        assertThat(emails(reader.email(), "New opportunity: Long gone")).isZero();
    }

    @Test
    void sharesResourcesWithEveryMember() {
        var reader = student();
        var advisor = advisor();
        String file = advisor.file("guide.pdf", "%PDF-1.4 guide");
        var body = Map.of("title", "Report template " + COUNT.incrementAndGet(), "category", "Template", "description", "For event reports", "link", "", "files", List.of(file));
        assertThat(reader.browser().post("/api/resources", body).status()).isEqualTo(403);
        assertThat(advisor.post("/api/resources", body).status()).isEqualTo(204);
        String id = find(reader.browser(), "/api/resources", "title", (String) body.get("title")).path("id").asString();
        assertThat(reader.browser().download("/api/files/" + file)).isNotEmpty();
        assertThat(reader.browser().delete("/api/resources/" + id).status()).isEqualTo(403);
        assertThat(advisor.delete("/api/resources/" + id).status()).isEqualTo(204);
    }

    private int emails(String to, String subject) {
        return jdbc.sql("select count(*) from email_outbox where recipient = ? and subject = ?").params(to, subject).query(Integer.class).single();
    }

    @Test
    void tellsEveryStudentAboutANewResourceAndAnApprovedActivity() {
        var first = student();
        var second = student();
        var off = student();
        var advisor = advisor();
        advisor.put("/api/students/" + off.id() + "/active", Map.of("active", false));
        String title = "Exam guide " + COUNT.incrementAndGet();
        var body = Map.of("title", title, "category", "Guide", "description", "Read before May", "link", "https://ieee.org", "files", List.of());
        assertThat(advisor.post("/api/resources", body).status()).isEqualTo(204);

        String heading = "New in the Digital Locker: " + title;
        for (var s : List.of(first, second)) {
            assertThat(emails(s.email(), heading)).isEqualTo(1);
            var told = find(s.browser(), "/api/notifications", "title", heading);
            assertThat(told.path("link").asString()).isEqualTo("/locker/resources");
            assertThat(told.path("readBy").size()).isZero();
        }
        assertThat(emails(off.email(), heading)).as("login off").isZero();
        assertThat(advisor.get("/api/notifications").body().toString()).doesNotContain(title);

        String note = find(first.browser(), "/api/notifications", "title", heading).path("id").asString();
        assertThat(second.browser().put("/api/notifications/" + note + "/read", null).status()).as("not theirs").isEqualTo(404);
        assertThat(first.browser().put("/api/notifications/" + note + "/read", null).status()).isEqualTo(204);
        assertThat(find(first.browser(), "/api/notifications", "id", note).path("readBy").size()).isEqualTo(1);

        String name = "Open day " + COUNT.incrementAndGet();
        var activity = Map.of("title", name, "category", "Workshop", "description", "All welcome", "date", TODAY, "time", "10:00", "venue", "", "seats", 30, "conductedBy", List.of());
        var proposed = first.browser().post("/api/activities", activity);
        assertThat(proposed.status()).as(proposed.body().toString()).isEqualTo(201);
        String opened = "Registration is open: " + name;
        assertThat(emails(second.email(), opened)).as("only proposed").isZero();
        advisor.put("/api/activities/" + proposed.body().path("id").asString() + "/decision", Map.of("approved", true, "remark", ""));
        assertThat(emails(second.email(), opened)).isEqualTo(1);
        assertThat(find(second.browser(), "/api/notifications", "title", opened)).isNotNull();
    }

    @Test
    void waitsForTheDayOfTheEvent() {
        var helper = student();
        var e = event("2099-01-01", 10, helper);
        assertThat(helper.browser().post(e.path() + "/attendance", null).status()).isEqualTo(400);
        assertThat(advisor().post(e.path() + "/close", null).status()).isEqualTo(400);
        assertThat(see(helper.browser(), e).path("status").asString()).as("nothing was half saved").isEqualTo("Open");
        assertThat(advisor().post("/api/events", new HashMap<>(Map.of("activityId", e.activity()))).status()).isEqualTo(400);
    }

    private long queued(String email, String subject) {
        return jdbc.sql("select count(*) from email_outbox where recipient = ? and subject = ?").param(email).param(subject).query(Long.class).single();
    }

    private static long bell(Browser who, String title) {
        return who.get("/api/notifications").body().valueStream().filter(n -> n.path("title").asString().equals(title)).count();
    }

    private static Map<String, Object> chat(String body, String... files) {
        return Map.of("body", body, "files", List.of(files));
    }

    @Test
    void keepsAChatBetweenTheStudentAndTheAdvisorOnly() {
        var owner = student();
        var other = student();
        var advisor = advisor();
        var hod = signedIn("hod@tems.local", PASSWORD);
        String path = "/api/messages/" + owner.id();

        String note = owner.browser().file("note.pdf", "%PDF-1.4 note");
        assertThat(owner.browser().post(path, chat("Please see this", note)).status()).isEqualTo(204);
        assertThat(advisor.post(path, chat("Seen it")).status()).isEqualTo(204);
        assertThat(find(advisor, "/api/messages", "body", "Please see this").path("from").asString()).isEqualTo("student");
        assertThat(find(owner.browser(), "/api/messages", "body", "Seen it").path("from").asString()).isEqualTo("faculty");
        assertThat(advisor.download("/api/files/" + note)).isNotEmpty();
        assertThat(owner.browser().download("/api/files/" + note)).isNotEmpty();

        for (var outsider : List.of(other.browser(), hod)) {
            assertThat(outsider.get("/api/messages").body().toString()).doesNotContain("Please see this", "Seen it");
            assertThat(outsider.post(path, chat("Hello")).status()).isEqualTo(404);
            assertThat(outsider.put(path + "/read", null).status()).isEqualTo(404);
            assertThat(outsider.download("/api/files/" + note)).isEmpty();
        }
        assertThat(hod.get("/api/messages").body().size()).isZero();

        assertThat(owner.browser().post(path, chat("  ")).status()).isEqualTo(400);
        assertThat(owner.browser().post(path, Map.of("body", "Look", "files", List.of(), "link", Map.of("label", "Elsewhere", "to", "//example.org"))).status()).isEqualTo(400);
        String large = owner.browser().file("large.pdf", "%PDF-1.4 " + "a".repeat(10 * 1024 * 1024));
        assertThat(owner.browser().post(path, chat("Too big", large)).status()).isEqualTo(400);
        assertThat(advisor.post(path, chat("Not mine to send", other.browser().file("x.pdf", "%PDF-1.4 x"))).status()).isGreaterThanOrEqualTo(400);
        ReflectionTestUtils.invokeMethod(files, "removeLeftovers");
        assertThat(owner.browser().download("/api/files/" + note)).as("kept by the cleanup").isNotEmpty();
    }

    @Test
    void ringsTheBellAndPostsTaskDecisionsInTheChat() {
        var owner = student();
        var advisor = advisor();
        var hod = signedIn("hod@tems.local", PASSWORD);
        var task = assign(advisor, sprint(advisor), owner);
        String id = task.path("id").asString();
        assertThat(bell(owner.browser(), "New task for you")).isEqualTo(1);
        long before = bell(hod, "Task ready for review");
        assertThat(owner.browser().put("/api/tasks/" + id + "/proof", Map.of("files", List.of(), "link", "https://ieee.org", "note", "")).status()).isEqualTo(204);
        assertThat(bell(hod, "Task ready for review")).isGreaterThanOrEqualTo(before).isPositive();
        assertThat(advisor.put("/api/tasks/" + id + "/decision", Map.of("accepted", false, "remark", "Too dark")).status()).isEqualTo(204);
        assertThat(owner.browser().get("/api/messages").body().toString()).contains("needs changes: Too dark", "/tasks/" + id);

        assertThat(owner.browser().post("/api/achievements", Map.of()).status()).isEqualTo(400);
    }

    @Test
    void emailsAReminderAtOnceAndRemembersWhoReadIt() {
        var one = student();
        var two = student();
        var advisor = advisor();
        var reminder = new HashMap<String, Object>(Map.of("title", "Bring your card " + COUNT.incrementAndGet(), "body", "For the visit", "date", TODAY, "audience", one.id()));
        String subject = "Reminder: " + reminder.get("title");
        assertThat(one.browser().post("/api/reminders", reminder).status()).isEqualTo(403);
        var added = advisor.post("/api/reminders", reminder);
        assertThat(added.status()).as(added.body().toString()).isEqualTo(201);
        String id = added.body().path("id").asString();
        assertThat(queued(one.email(), subject)).isEqualTo(1);
        assertThat(queued(two.email(), subject)).isZero();
        assertThat(one.browser().get("/api/reminders").body().toString()).contains(id);
        assertThat(two.browser().get("/api/reminders").body().toString()).doesNotContain(id);

        assertThat(one.browser().put("/api/read-marks/" + id, null).status()).isEqualTo(204);
        assertThat(one.browser().get("/api/read-marks").body().toString()).contains(id);
        assertThat(two.browser().get("/api/read-marks").body().toString()).doesNotContain(id);

        reminder.put("audience", "all");
        assertThat(advisor.put("/api/reminders/" + id, reminder).status()).isEqualTo(204);
        assertThat(one.browser().get("/api/read-marks").body().toString()).as("unread again").doesNotContain(id);
        assertThat(two.browser().get("/api/reminders").body().toString()).contains(id);
        assertThat(queued(one.email(), subject)).as("an edit is not emailed").isEqualTo(1);
        assertThat(one.browser().delete("/api/reminders/" + id).status()).isEqualTo(403);
        assertThat(advisor.delete("/api/reminders/" + id).status()).isEqualTo(204);
    }

    @Test
    void sendsACheckedDraftToTheChosenMembers() {
        var one = student();
        var two = student();
        String subject = "Calendar " + COUNT.incrementAndGet();
        var draft = new HashMap<String, Object>(Map.of("studentIds", List.of(one.id(), two.id()), "subject", subject, "body", "Exams start soon", "post", false));
        assertThat(one.browser().post("/api/emails", draft).status()).isEqualTo(403);
        assertThat(advisor().post("/api/emails", draft).body().path("sent").asInt()).isEqualTo(2);
        assertThat(queued(one.email(), subject) + queued(two.email(), subject)).isEqualTo(2);
        draft.put("post", true);
        var hod = signedIn("hod@tems.local", PASSWORD);
        assertThat(hod.post("/api/emails", draft).status()).as("the HOD has no private chats").isEqualTo(403);
        assertThat(advisor().post("/api/emails", draft).status()).isEqualTo(200);
        assertThat(one.browser().get("/api/messages").body().toString()).contains("Exams start soon");
    }

    @Test
    void sendsTheEightOClockEmailsOnceEach() {
        var owner = student();
        var advisor = advisor();
        String title = assign(advisor, sprint(advisor), owner).path("title").asString(); // Due today.
        var due = LocalDate.parse(TODAY);
        for (var day : List.of(due.minusDays(1), due.minusDays(1), due, due.plusDays(1), due.plusDays(2), due.plusDays(3), due.plusDays(4))) daily.queue(day);
        assertThat(queued(owner.email(), "Due tomorrow: " + title)).isEqualTo(1);
        assertThat(queued(owner.email(), "Overdue: " + title)).as("the day after, then every 3 days").isEqualTo(2);

        var visit = due.plusDays(40);
        String activity = propose(advisor, visit.toString(), 30);
        assertThat(owner.browser().post("/api/activities/" + activity + "/participants", Map.of("studentId", owner.id())).status()).isEqualTo(204);
        daily.queue(visit.minusDays(1));
        daily.queue(visit.minusDays(1));
        assertThat(jdbc.sql("select count(*) from email_outbox where recipient = ? and subject like 'Tomorrow: %'").param(owner.email()).query(Long.class).single()).isEqualTo(1);
    }

    @Test
    void sendsPasswordEmailsFirstStopsAtTheDailyLimitAndListsFailures() {
        jdbc.sql("delete from email_outbox").update();
        var dayStart = OffsetDateTime.now().minusHours(1);
        for (int i = 0; i < 3; i++) outbox.add("bulk" + i + "@tems.local", "News", "Hello");
        outbox.addFirst("locked@tems.local", "Set your password", "Link");
        var waiting = outbox.findWaiting(3, dayStart);
        assertThat(waiting).hasSize(3);
        assertThat(waiting.get(0).recipient()).isEqualTo("locked@tems.local");

        outbox.markSent(waiting.get(0).id(), OffsetDateTime.now());
        outbox.markSent(waiting.get(1).id(), OffsetDateTime.now());
        assertThat(outbox.findWaiting(3, dayStart)).hasSize(1);
        assertThat(outbox.findWaiting(2, dayStart)).isEmpty();
        assertThat(outbox.findWaiting(2, OffsetDateTime.now().plusMinutes(1))).as("a new day").hasSize(2);

        outbox.markFailed(waiting.get(2).id(), true, OffsetDateTime.now(), "Mailbox unavailable");
        var failed = advisor().get("/api/emails/failed").body();
        assertThat(failed.toString()).contains(waiting.get(2).recipient(), "Mailbox unavailable");
        assertThat(student().browser().get("/api/emails/failed").status()).isEqualTo(403);
    }
}
