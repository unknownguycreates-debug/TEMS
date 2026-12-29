package org.tems;

import static org.assertj.core.api.Assertions.assertThat;

import io.zonky.test.db.postgres.embedded.EmbeddedPostgres;
import java.io.IOException;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.Callable;
import java.util.concurrent.Executors;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.stream.Stream;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.util.ReflectionTestUtils;
import org.tems.service.FileStore;
import tools.jackson.databind.JsonNode;

/** Event dashboards, seen by the Faculty Advisor, the HOD, the event team, other students and someone who is not signed in. */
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
            assertThat(lastEmail(s.email())).contains("http://localhost:5173/events/" + seen.path("id").asString());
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
    void waitsForTheDayOfTheEvent() {
        var helper = student();
        var e = event("2099-01-01", 10, helper);
        assertThat(helper.browser().post(e.path() + "/attendance", null).status()).isEqualTo(400);
        assertThat(advisor().post(e.path() + "/close", null).status()).isEqualTo(400);
        assertThat(see(helper.browser(), e).path("status").asString()).as("nothing was half saved").isEqualTo("Open");
        assertThat(advisor().post("/api/events", new HashMap<>(Map.of("activityId", e.activity()))).status()).isEqualTo(400);
    }
}
