package org.tems;

import static org.assertj.core.api.Assertions.assertThat;

import io.zonky.test.db.postgres.embedded.EmbeddedPostgres;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneId;
import java.time.ZoneOffset;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.Callable;
import java.util.concurrent.Executors;
import java.util.concurrent.atomic.AtomicInteger;
import javax.imageio.ImageIO;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Primary;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.tems.Browser.Answer;
import tools.jackson.databind.JsonNode;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT, properties = {"tems.send-emails=false", "tems.files-dir=target/test-files"})
@ActiveProfiles("local")
class AccountsTest {
    private static final String PASSWORD = "tems-local-123";
    private static final AtomicInteger COUNT = new AtomicInteger();

    static class TestClock extends Clock {
        private volatile Duration ahead = Duration.ZERO;

        @Override public Instant instant() { return Instant.now().plus(ahead); }
        @Override public ZoneId getZone() { return ZoneOffset.UTC; }
        @Override public Clock withZone(ZoneId zone) { return this; }
    }

    @TestConfiguration
    static class Config {
        @Bean
        @Primary
        TestClock testClock() {
            return new TestClock();
        }
    }

    @DynamicPropertySource
    static void database(DynamicPropertyRegistry registry) throws IOException {
        var postgres = EmbeddedPostgres.builder().start();
        registry.add("spring.datasource.url", () -> postgres.getJdbcUrl("postgres", "postgres"));
        registry.add("spring.datasource.username", () -> "postgres");
        registry.add("spring.datasource.password", () -> "postgres");
    }

    @LocalServerPort int port;
    @Autowired JdbcClient jdbc;
    @Autowired TestClock clock;
    @Autowired org.tems.service.FileStore files;

    @BeforeEach
    void realTime() {
        clock.ahead = Duration.ZERO;
    }

    private Browser signedIn(String login, String password) {
        var browser = new Browser(port);
        assertThat(browser.login(login, password).status()).isEqualTo(200);
        return browser;
    }

    private Browser advisor() {
        return signedIn("advisor@tems.local", PASSWORD);
    }

    private static Map<String, Object> form(String email, String enrollment) {
        return new HashMap<>(Map.of("name", "New Member", "enrollment", enrollment, "department", "CSIT", "year", 1, "joined", "2026-12-01", "email", email));
    }

    private record NewMember(String id, String email, String enrollment) {}

    private NewMember addMember() {
        int n = COUNT.incrementAndGet();
        var email = "new" + n + "@tems.local";
        Answer added = advisor().post("/api/students", form(email, "NEW" + n));
        assertThat(added.status()).as(added.body().toString()).isEqualTo(201);
        assertThat(added.body().path("account").asString()).isEqualTo("INVITED");
        return new NewMember(added.body().path("id").asString(), email, "NEW" + n);
    }

    /** The token from the newest email to this address. */
    private String linkFor(String email) {
        String body = jdbc.sql("select body from email_outbox where recipient = ? order by created_at desc limit 1").param(email).query(String.class).single();
        return body.lines().filter(l -> l.contains("/set-password#")).findFirst().orElseThrow().split("#")[1].strip();
    }

    private Answer setPassword(String token, String password) {
        return new Browser(port).post("/api/auth/password", Map.of("token", token, "password", password));
    }

    private long emailsTo(String email) {
        return jdbc.sql("select count(*) from email_outbox where recipient = ?").param(email).query(Long.class).single();
    }

    private static JsonNode find(JsonNode people, String name) {
        return people.path("students").valueStream().filter(s -> s.path("name").asString().equals(name)).findFirst().orElseThrow();
    }

    @Test
    void signsInWithEmailOrCollegeIdAndSignsOut() {
        var browser = new Browser(port);
        assertThat(browser.get("/api/auth/me").body().path("user").isNull()).isTrue();
        assertThat(browser.get("/api/people").status()).isEqualTo(401);

        assertThat(browser.login("ishita@tems.local", PASSWORD).body().path("user").path("role").asString()).isEqualTo("STUDENT");
        assertThat(signedIn("tems001", PASSWORD).get("/api/auth/me").body().path("user").path("name").asString()).isEqualTo("Ishita Joshi");

        assertThat(browser.post("/api/auth/logout", null).status()).isEqualTo(204);
        assertThat(browser.get("/api/people").status()).isEqualTo(401);
    }

    @Test
    void refusesACopiedTokenAfterSignOut() {
        var browser = signedIn("ishita@tems.local", PASSWORD);
        var other = signedIn("ishita@tems.local", PASSWORD);
        var thief = new Browser(port);
        thief.setCookie("TEMS_TOKEN", browser.cookie("TEMS_TOKEN"));
        assertThat(thief.get("/api/people").status()).isEqualTo(200);

        browser.post("/api/auth/logout", null);
        assertThat(thief.get("/api/people").status()).isEqualTo(401);
        assertThat(other.get("/api/people").status()).as("the other device stays signed in").isEqualTo(200);
    }

    @Test
    void refusesAChangedOrExpiredToken() {
        var browser = signedIn("ishita@tems.local", PASSWORD);
        String[] parts = browser.cookie("TEMS_TOKEN").split("\\.");
        var forger = new Browser(port);
        forger.setCookie("TEMS_TOKEN", parts[0] + "." + parts[1] + "." + new StringBuilder(parts[2]).reverse());
        assertThat(forger.get("/api/people").status()).isEqualTo(401);

        clock.ahead = Duration.ofDays(15);
        assertThat(browser.get("/api/people").status()).isEqualTo(401);
    }

    @Test
    void refusesRequestsFromOtherWebsites() {
        assertThat(advisor().postWithoutCsrf("/api/students", form("x@tems.local", "X1")).status()).isEqualTo(403);
        assertThat(new Browser(port).postWithoutCsrf("/api/auth/login", Map.of("login", "advisor@tems.local", "password", PASSWORD)).status()).isEqualTo(403);
    }

    @Test
    void locksALoginAfterFiveWrongPasswordsForFifteenMinutes() {
        var member = addMember();
        setPassword(linkFor(member.email()), "a good password");
        var browser = new Browser(port);
        for (int i = 0; i < 5; i++) assertThat(browser.login(member.email(), "wrong password").status()).isEqualTo(400);
        assertThat(browser.login(member.email(), "a good password").status()).isEqualTo(400);
        assertThat(browser.login(member.enrollment(), "a good password").status()).isEqualTo(400);

        clock.ahead = Duration.ofMinutes(16);
        assertThat(browser.login(member.email(), "a good password").status()).isEqualTo(200);
    }

    @Test
    void countsWrongPasswordsSentAtTheSameMoment() throws Exception {
        var member = addMember();
        setPassword(linkFor(member.email()), "a good password");
        try (var pool = Executors.newFixedThreadPool(5)) {
            Callable<Integer> guess = () -> new Browser(port).login(member.email(), "wrong password").status();
            for (var f : pool.invokeAll(List.of(guess, guess, guess, guess, guess))) assertThat(f.get()).isEqualTo(400);
        }
        assertThat(new Browser(port).login(member.email(), "a good password").status()).isEqualTo(400);
    }

    @Test
    void saysTheSameForAWrongPasswordAndAnUnknownLogin() {
        var browser = new Browser(port);
        var unknown = browser.login("nobody@tems.local", PASSWORD);
        var wrong = browser.login("aarav@tems.local", "wrong password");
        assertThat(unknown).isEqualTo(wrong);
        assertThat(browser.post("/api/auth/forgot", Map.of("login", "nobody@tems.local")).status()).isEqualTo(204);
        assertThat(emailsTo("nobody@tems.local")).isZero();
    }

    @Test
    void invitesAMemberWhoSetsAPasswordOnce() {
        var member = addMember();
        String token = linkFor(member.email());
        assertThat(new Browser(port).login(member.email(), "").status()).isEqualTo(400);
        assertThat(new Browser(port).post("/api/auth/link", Map.of("token", token)).body().path("email").asString()).isEqualTo(member.email());

        assertThat(setPassword(token, "short").status()).isEqualTo(400);
        assertThat(setPassword(token, "x".repeat(73)).status()).isEqualTo(400);
        assertThat(setPassword(token, "a good password").status()).isEqualTo(204);
        assertThat(setPassword(token, "another password").status()).isEqualTo(400);

        assertThat(signedIn(member.email(), "a good password").get("/api/people").status()).isEqualTo(200);
        assertThat(find(advisor().get("/api/people").body(), "New Member")).isNotNull();
        assertThat(advisor().post("/api/students/" + member.id() + "/invite", null).status()).isEqualTo(400);
        // Only a fingerprint of the token is stored.
        assertThat(jdbc.sql("select count(*) from login_tokens where token_hash = ?").param(token).query(Long.class).single()).isZero();
    }

    @Test
    void stopsInviteLinksAfterSevenDaysOrWhenANewOneIsSent() {
        var member = addMember();
        String first = linkFor(member.email());
        assertThat(advisor().post("/api/students/" + member.id() + "/invite", null).status()).isEqualTo(204);
        String second = linkFor(member.email());
        assertThat(setPassword(first, "a good password").status()).isEqualTo(400);
        clock.ahead = Duration.ofDays(8);
        assertThat(setPassword(second, "a good password").status()).isEqualTo(400);
    }

    @Test
    void resetsAForgottenPasswordAndSignsOutOtherDevices() {
        var member = addMember();
        setPassword(linkFor(member.email()), "a good password");
        var phone = signedIn(member.email(), "a good password");

        new Browser(port).post("/api/auth/forgot", Map.of("login", member.enrollment()));
        long emails = emailsTo(member.email());
        new Browser(port).post("/api/auth/forgot", Map.of("login", member.email()));
        assertThat(emailsTo(member.email())).as("no second email within two minutes").isEqualTo(emails);

        assertThat(setPassword(linkFor(member.email()), "a newer password").status()).isEqualTo(204);
        assertThat(phone.get("/api/people").status()).isEqualTo(401);
        assertThat(phone.login(member.email(), "a good password").status()).isEqualTo(400);
        assertThat(phone.login(member.email(), "a newer password").status()).isEqualTo(200);
    }

    @Test
    void askingForANewPasswordDoesNotCancelAnInvite() {
        var member = addMember();
        String invite = linkFor(member.email());
        new Browser(port).post("/api/auth/forgot", Map.of("login", member.email()));
        assertThat(setPassword(invite, "a good password").status()).isEqualTo(204);
    }

    @Test
    void changesThePasswordOnlyWithTheCurrentOne() {
        var member = addMember();
        setPassword(linkFor(member.email()), "a good password");
        var browser = signedIn(member.email(), "a good password");
        assertThat(browser.post("/api/auth/change-password", Map.of("current", "not this one", "password", "a newer password")).status()).isEqualTo(400);
        assertThat(browser.post("/api/auth/change-password", Map.of("current", "a good password", "password", "a newer password")).status()).isEqualTo(204);
        assertThat(browser.get("/api/people").status()).isEqualTo(401);
        signedIn(member.email(), "a newer password");
    }

    @Test
    void letsOnlyTheFacultyAdvisorAndHodManageMembers() {
        var member = addMember();
        var student = signedIn("ishita@tems.local", PASSWORD);
        var path = "/api/students/" + member.id();
        assertThat(student.post("/api/students", form("y@tems.local", "Y1")).status()).isEqualTo(403);
        assertThat(student.put(path, form(member.email(), "Y1")).status()).isEqualTo(403);
        assertThat(student.post(path + "/invite", null).status()).isEqualTo(403);
        assertThat(student.put(path + "/active", Map.of("active", false)).status()).isEqualTo(403);
        assertThat(signedIn("hod@tems.local", PASSWORD).put(path, form(member.email(), member.enrollment())).status()).isEqualTo(200);
    }

    @Test
    void showsContactDetailsToEveryoneButKeepsCollegeIdsPrivate() {
        var seen = signedIn("ishita@tems.local", PASSWORD).get("/api/people").body();
        assertThat(find(seen, "Aarav Sharma").path("email").asString()).isEqualTo("aarav@tems.local");
        assertThat(find(seen, "Aarav Sharma").path("enrollment").asString()).isEmpty();
        assertThat(find(seen, "Aarav Sharma").path("account").isNull()).isTrue();
        assertThat(find(seen, "Ishita Joshi").path("enrollment").asString()).isEqualTo("TEMS001");
        assertThat(find(advisor().get("/api/people").body(), "Aarav Sharma").path("enrollment").asString()).isEqualTo("TEMS002");
    }

    @Test
    void savesOwnDetailsAndNothingElse() {
        var member = addMember();
        setPassword(linkFor(member.email()), "a good password");
        var browser = signedIn(member.email(), "a good password");
        Map<String, Object> details = new HashMap<>(Map.of("email", member.email(), "phone", " 12345 ", "about", "Hello", "github", "https://github.com/someone", "linkedin", "",
                "name", "Changed", "enrollment", "CHANGED"));
        assertThat(browser.put("/api/me", details).status()).isEqualTo(204);
        var saved = advisor().get("/api/people").body().path("students").valueStream().filter(s -> s.path("id").asString().equals(member.id())).findFirst().orElseThrow();
        assertThat(saved.path("phone").asString()).isEqualTo("12345");
        assertThat(saved.path("name").asString()).isEqualTo("New Member");
        assertThat(saved.path("enrollment").asString()).isEqualTo(member.enrollment());

        details.put("github", "javascript:alert(1)//https://github.com/x");
        assertThat(browser.put("/api/me", details).status()).isEqualTo(400);
    }

    @Test
    void refusesAnEmailOrCollegeIdThatIsTaken() {
        assertThat(advisor().post("/api/students", form("ISHITA@tems.local", "Z1")).status()).isEqualTo(409);
        var sameId = advisor().post("/api/students", form("z@tems.local", "tems001"));
        assertThat(sameId.status()).isEqualTo(409);
        assertThat(sameId.error()).contains("Ishita Joshi");
        assertThat(emailsTo("z@tems.local")).isZero();
        assertThat(advisor().post("/api/students", form("not an email", "Z2")).status()).isEqualTo(400);
    }

    @Test
    void movesTheInviteWhenTheEmailIsCorrected() {
        var member = addMember();
        String old = linkFor(member.email());
        var corrected = "right-" + member.email();
        assertThat(advisor().put("/api/students/" + member.id(), form(corrected, member.enrollment())).status()).isEqualTo(200);
        assertThat(setPassword(old, "a good password").status()).isEqualTo(400);
        assertThat(setPassword(linkFor(corrected), "a good password").status()).isEqualTo(204);
        signedIn(corrected, "a good password");
    }

    @Test
    void switchingALoginOffSignsTheMemberOut() {
        var member = addMember();
        setPassword(linkFor(member.email()), "a good password");
        var browser = signedIn(member.email(), "a good password");
        var path = "/api/students/" + member.id() + "/active";
        assertThat(advisor().put(path, Map.of("active", false)).body().path("account").asString()).isEqualTo("OFF");
        assertThat(browser.get("/api/people").status()).isEqualTo(401);
        var off = browser.login(member.email(), "a good password");
        assertThat(off.status()).isEqualTo(400);
        assertThat(off.error()).as("does not tell that it is off, or talk about waiting").isEqualTo(browser.login("nobody@tems.local", "a good password").error())
                .doesNotContain("15 minutes");
        advisor().put(path, Map.of("active", true));
        assertThat(browser.login(member.email(), "a good password").status()).isEqualTo(200);
    }

    private static byte[] picture(int width, int height) throws IOException {
        var out = new ByteArrayOutputStream();
        ImageIO.write(new BufferedImage(width, height, BufferedImage.TYPE_INT_ARGB), "png", out);
        return out.toByteArray();
    }

    private String photoOf(String studentId) {
        return advisor().get("/api/people").body().path("students").valueStream()
                .filter(s -> s.path("id").asString().equals(studentId)).findFirst().orElseThrow().path("photo").asString();
    }

    @Test
    void savesAPhotoSmallerAndRemovesTheOldOne() throws IOException {
        var member = addMember();
        setPassword(linkFor(member.email()), "a good password");
        var browser = signedIn(member.email(), "a good password");

        assertThat(browser.upload("/api/me/photo", picture(1200, 1500)).status()).isEqualTo(204);
        String first = photoOf(member.id());
        var saved = ImageIO.read(new ByteArrayInputStream(browser.download(first)));
        assertThat(saved.getWidth()).isEqualTo(360);
        assertThat(saved.getHeight()).isEqualTo(450);
        assertThat(new Browser(port).download(first)).as("not without a login").isEmpty();

        assertThat(advisor().upload("/api/students/" + member.id() + "/photo", picture(100, 100)).status()).isEqualTo(204);
        assertThat(photoOf(member.id())).isNotEqualTo(first);
        assertThat(browser.download(first)).isEmpty();
        assertThat(browser.delete("/api/me/photo").status()).isEqualTo(204);
        assertThat(photoOf(member.id())).isEmpty();
    }

    @Test
    void refusesAPhotoThatIsNotAPictureOrNotYours() throws IOException {
        var member = addMember();
        var student = signedIn("ishita@tems.local", PASSWORD);
        assertThat(student.upload("/api/me/photo", "<script>alert(1)</script>".getBytes()).status()).isEqualTo(400);
        assertThat(student.upload("/api/students/" + member.id() + "/photo", picture(10, 10)).status()).isEqualTo(403);
        assertThat(student.delete("/api/students/" + member.id() + "/photo").status()).isEqualTo(403);
    }

    private JsonNode position(String name) {
        return advisor().get("/api/positions").body().valueStream().filter(p -> p.path("name").asString().equals(name)).findFirst().orElseThrow();
    }

    private Answer give(String studentId, String positionId, String since) {
        var body = new HashMap<String, Object>(Map.of("since", since));
        body.put("positionId", positionId);
        return advisor().put("/api/students/" + studentId + "/position", body);
    }

    @Test
    void movesAPositionAndKeepsEarlierHolders() {
        var first = addMember();
        var second = addMember();
        String chair = position("Chairperson").path("id").asString();
        String secretary = position("Secretary").path("id").asString();

        assertThat(give(first.id(), chair, "2026-01-01").status()).isEqualTo(204);
        assertThat(give(second.id(), chair, "2025-01-01").status()).as("before the current term").isEqualTo(400);
        assertThat(give(second.id(), chair, "2026-06-01").status()).isEqualTo(204);
        assertThat(position("Chairperson").path("holderId").asString()).isEqualTo(second.id());
        assertThat(position("Chairperson").path("history").path(0).path("studentId").asString()).isEqualTo(first.id());

        // One member holds one position at a time.
        assertThat(give(second.id(), secretary, "2026-07-01").status()).isEqualTo(204);
        assertThat(position("Chairperson").path("holderId").asString()).isEmpty();
        assertThat(position("Secretary").path("holderId").asString()).isEqualTo(second.id());
        assertThat(give(second.id(), null, "2026-08-01").status()).isEqualTo(204);
        assertThat(position("Secretary").path("holderId").asString()).isEmpty();

        var student = signedIn("ishita@tems.local", PASSWORD);
        assertThat(student.get("/api/positions").status()).isEqualTo(200);
        assertThat(student.put("/api/students/" + first.id() + "/position", Map.of("since", "2026-09-01")).status()).isEqualTo(403);
    }

    private Browser newStudent() {
        var member = addMember();
        setPassword(linkFor(member.email()), "a good password");
        return signedIn(member.email(), "a good password");
    }

    private static String myId(Browser browser) {
        return browser.get("/api/auth/me").body().path("user").path("id").asString();
    }

    private static JsonNode record(Browser browser, String path, String title) {
        return browser.get(path).body().valueStream().filter(r -> r.path("title").asString().equals(title)).findFirst().orElse(null);
    }

    private static Map<String, Object> achievement(String title, String file) {
        return Map.of("type", "Award", "title", title, "issuer", "IEEE", "date", "2026-01-01", "description", "", "evidence", List.of(file));
    }

    @Test
    void verifiesAnAchievementAndKeepsItsEvidencePrivate() {
        var owner = newStudent();
        var other = newStudent();
        String file = owner.file("proof.pdf", "%PDF-1.4 proof");
        assertThat(other.post("/api/achievements", achievement("Stolen", file)).status()).as("someone else's upload").isEqualTo(400);
        assertThat(owner.post("/api/achievements", achievement("Best paper", file)).status()).isEqualTo(204);
        String id = record(owner, "/api/achievements", "Best paper").path("id").asString();

        assertThat(record(other, "/api/achievements", "Best paper")).isNull();
        assertThat(other.download("/api/files/" + file)).isEmpty();
        assertThat(owner.download("/api/files/" + file)).isNotEmpty();
        assertThat(advisor().download("/api/files/" + file)).isNotEmpty();
        var decision = Map.of("verified", true, "remark", "Checked");
        assertThat(owner.put("/api/achievements/" + id + "/decision", decision).status()).isEqualTo(403);
        assertThat(other.delete("/api/achievements/" + id).status()).isEqualTo(403);
        assertThat(advisor().put("/api/achievements/" + id + "/decision", decision).status()).isEqualTo(204);

        var seen = record(other, "/api/achievements", "Best paper");
        assertThat(seen.path("evidence")).isEmpty();
        assertThat(seen.path("remark").asString()).isEmpty();
        assertThat(owner.put("/api/achievements/" + id, achievement("Changed", file)).status()).isEqualTo(400);
        assertThat(owner.delete("/api/achievements/" + id).status()).isEqualTo(400);
    }

    @Test
    void acceptsOnlyPdfJpgAndPngAsEvidence() {
        var owner = newStudent();
        String page = owner.file("page.pdf", "<html>not a pdf</html>");
        var refused = owner.post("/api/achievements", achievement("Renamed", page));
        assertThat(refused.status()).isEqualTo(400);
        assertThat(refused.error()).isEqualTo("page.pdf is not a PDF, JPG or PNG file.");
        assertThat(owner.post("/api/achievements", achievement("Wrong ending", owner.file("run.exe", "%PDF-1.4 x"))).status()).isEqualTo(400);
        assertThat(record(owner, "/api/achievements", "Renamed")).isNull();

        String big = owner.file("big.PDF", "%PDF-1.4 " + "x".repeat(10 * 1024 * 1024));
        assertThat(owner.post("/api/achievements", achievement("Big", big)).error()).contains("larger than 10 MB");

        // Evidence from before this rule does not stop a correction.
        assertThat(owner.post("/api/achievements", achievement("Old", owner.file("old.PDF", "%PDF-1.4 old"))).status()).isEqualTo(204);
        var old = record(owner, "/api/achievements", "Old");
        String kept = old.path("evidence").get(0).path("id").asString();
        jdbc.sql("update files set name = 'old.docx', type = 'application/octet-stream' where id = ?::uuid").param(kept).update();
        assertThat(owner.put("/api/achievements/" + old.path("id").asString(), achievement("Old", kept)).status()).isEqualTo(204);
    }

    @Test
    void letsOnlyTheAdvisorReopenOrArchiveAVerifiedAchievement() {
        var owner = newStudent();
        var other = newStudent();
        var advisor = advisor();
        String file = owner.file("proof.pdf", "%PDF-1.4 proof");
        owner.post("/api/achievements", achievement("Twice", file));
        String path = "/api/achievements/" + record(owner, "/api/achievements", "Twice").path("id").asString();
        var verify = Map.of("verified", true, "remark", "");
        assertThat(advisor.put(path + "/archive", Map.of("reason", "Repeated")).status()).as("not verified yet").isEqualTo(400);
        advisor.put(path + "/decision", verify);
        assertThat(advisor.put(path + "/decision", verify).status()).as("already verified").isEqualTo(400);

        assertThat(owner.put(path + "/archive", Map.of("reason", "Mine")).status()).isEqualTo(403);
        assertThat(advisor.put(path + "/decision", Map.of("verified", false, "remark", "")).status()).as("no reason").isEqualTo(400);
        assertThat(advisor.put(path + "/decision", Map.of("verified", false, "remark", "Wrong date")).status()).isEqualTo(204);
        assertThat(record(other, "/api/achievements", "Twice")).isNull();
        assertThat(owner.put(path, achievement("Twice", file)).status()).isEqualTo(204);
        advisor.put(path + "/decision", verify);

        assertThat(advisor.put(path + "/archive", Map.of("reason", " ")).status()).isEqualTo(400);
        assertThat(advisor.put(path + "/archive", Map.of("reason", "Repeated")).status()).isEqualTo(204);
        assertThat(record(other, "/api/achievements", "Twice")).isNull();
        assertThat(record(owner, "/api/achievements", "Twice").path("remark").asString()).isEqualTo("Repeated");
        assertThat(owner.put(path, achievement("Twice", file)).status()).isEqualTo(400);
        assertThat(owner.delete(path).status()).isEqualTo(400);
        assertThat(jdbc.sql("select count(*) from audit_log where action = 'achievement archived' and subject = 'Twice'").query(Long.class).single()).isEqualTo(1);

        assertThat(advisor.put(path + "/decision", verify).status()).as("restored").isEqualTo(204);
        assertThat(record(other, "/api/achievements", "Twice")).isNotNull();
    }

    private static Map<String, Object> activity(String title, int seats, String date) {
        return Map.of("title", title, "category", "Workshop", "description", "About it", "date", date, "time", "10:00", "venue", "", "seats", seats, "conductedBy", List.of());
    }

    @Test
    void takesAnActivityFromProposalToFeedback() {
        var proposer = newStudent();
        var other = newStudent();
        var advisor = advisor();
        String today = java.time.LocalDate.now(java.time.ZoneId.of("Asia/Kolkata")).toString();
        String id = proposer.post("/api/activities", activity("Robot day", 1, today)).body().path("id").asString();
        String path = "/api/activities/" + id;
        assertThat(record(proposer, "/api/activities", "Robot day").path("status").asString()).isEqualTo("Proposed");
        assertThat(other.put(path, activity("Mine now", 1, today)).status()).isEqualTo(403);
        assertThat(other.post(path + "/participants", Map.of()).status()).isEqualTo(400);
        assertThat(proposer.put(path + "/decision", Map.of("approved", true, "remark", "")).status()).isEqualTo(403);

        assertThat(advisor.put(path + "/decision", Map.of("approved", false, "remark", "Add a venue")).status()).isEqualTo(204);
        assertThat(record(other, "/api/activities", "Robot day")).isNull();
        assertThat(proposer.put(path, activity("Robot day", 1, today)).status()).isEqualTo(204);
        assertThat(advisor.put(path + "/decision", Map.of("approved", true, "remark", "")).status()).isEqualTo(204);
        assertThat(proposer.delete(path).status()).as("approved").isEqualTo(403);

        assertThat(other.post(path + "/participants", Map.of()).status()).isEqualTo(204);
        assertThat(proposer.post(path + "/participants", Map.of()).status()).as("full").isEqualTo(400);
        assertThat(proposer.delete(path + "/participants/" + myId(other)).status()).isEqualTo(403);

        var line = Map.of("head", "Snacks", "planned", 500, "actual", 0);
        assertThat(other.post(path + "/budget", line).status()).isEqualTo(403);
        assertThat(advisor.post(path + "/budget", line).status()).isEqualTo(204);
        assertThat(record(advisor, "/api/activities", "Robot day").path("budget")).hasSize(1);
        assertThat(record(other, "/api/activities", "Robot day").path("budget")).isEmpty();
        String lineId = record(advisor, "/api/activities", "Robot day").path("budget").get(0).path("id").asString();
        String slip = advisor.file("slip.pdf", "%PDF-1.4 slip");
        assertThat(advisor.put(path + "/budget/" + lineId, Map.of("head", "Snacks", "planned", 500, "actual", 450, "files", List.of(slip))).status()).isEqualTo(204);
        assertThat(record(advisor, "/api/activities", "Robot day").path("budget").get(0).path("files")).hasSize(1);
        assertThat(other.download("/api/files/" + slip)).isEmpty();

        var rating = Map.of("rating", 5, "comment", "Good");
        assertThat(advisor.put(path + "/complete", null).status()).isEqualTo(204);
        assertThat(other.put(path + "/feedback", rating).status()).as("not marked present").isEqualTo(403);
        assertThat(advisor.put(path + "/participants/" + myId(other), Map.of("attendance", "Present")).status()).isEqualTo(204);
        assertThat(other.put(path + "/feedback", rating).status()).isEqualTo(204);
        assertThat(record(proposer, "/api/activities", "Robot day").path("feedback")).isEmpty();
        assertThat(record(advisor, "/api/activities", "Robot day").path("feedback")).hasSize(1);

        String file = advisor.file("report.pdf", "%PDF-1.4 report");
        assertThat(advisor.put(path + "/report", Map.of("report", "It went well", "files", List.of(file))).status()).isEqualTo(204);
        assertThat(other.download("/api/files/" + file)).isNotEmpty();
        assertThat(advisor.delete(path).status()).isEqualTo(204);
        assertThat(other.download("/api/files/" + file)).isEmpty();
    }

    @Test
    void refusesAnEarlyCompletionAndDownloadsUnknownFilesInsteadOfShowingThem() {
        var advisor = advisor();
        String id = advisor.post("/api/activities", activity("Later", 10, "2099-01-01")).body().path("id").asString();
        assertThat(advisor.put("/api/activities/" + id + "/complete", null).status()).isEqualTo(400);
        var student = newStudent();
        String file = student.file("page.pdf", "<html><script>alert(1)</script></html>");
        assertThat(jdbc.sql("select type from files where id = ?::uuid").param(file).query(String.class).single()).isEqualTo("application/octet-stream");
    }

    @Test
    void letsOnlyTheFacultyAdvisorAndHodChangeTheCalendar() {
        var student = newStudent();
        var date = new HashMap<String, Object>(Map.of("title", "Sports week", "kind", "Holiday", "date", "2026-02-01", "end", "2026-02-05"));
        assertThat(student.post("/api/academic", date).status()).isEqualTo(403);
        String id = advisor().post("/api/academic", date).body().path("id").asString();
        assertThat(record(student, "/api/academic", "Sports week").path("end").asString()).isEqualTo("2026-02-05");
        assertThat(student.delete("/api/academic/" + id).status()).isEqualTo(403);
        assertThat(advisor().delete("/api/academic/" + id).status()).isEqualTo(204);
    }

    @Test
    void hidesTheBranchMoneyFromStudents() {
        var student = newStudent();
        var advisor = advisor();
        var funding = new HashMap<String, Object>(Map.of("title", "Travel grant", "provider", "IEEE", "type", "IEEE Grant", "amount", 10000,
                "eligibility", "Members", "link", "https://ieee.org/apply", "deadline", "2099-01-01"));
        assertThat(student.post("/api/funding", funding).status()).isEqualTo(403);
        String path = "/api/funding/" + advisor.post("/api/funding", funding).body().path("id").asString();
        assertThat(advisor.put(path + "/status", Map.of("status", "Approved")).status()).as("not applied yet").isEqualTo(400);
        assertThat(advisor.put(path + "/received", Map.of("received", 9000)).status()).isEqualTo(400);
        advisor.put(path + "/status", Map.of("status", "Applied"));
        advisor.put(path + "/status", Map.of("status", "Approved"));
        var spend = new HashMap<String, Object>(Map.of("head", "Tickets", "amount", 100, "date", "2026-01-01"));
        assertThat(advisor.post(path + "/spending", spend).status()).as("no receipt").isEqualTo(400);
        String bill = advisor.file("bill.pdf", "%PDF-1.4 bill");
        spend.put("files", List.of(bill));
        assertThat(advisor.post(path + "/spending", spend).status()).as("nothing received").isEqualTo(400);
        String letter = advisor.file("letter.pdf", "%PDF-1.4 letter");
        assertThat(advisor.put(path + "/received", Map.of("received", 9000, "files", List.of(letter))).status()).isEqualTo(204);
        assertThat(advisor.post(path + "/spending", spend).status()).isEqualTo(204);

        var seen = record(student, "/api/funding", "Travel grant");
        assertThat(seen.path("status").asString()).isEqualTo("Closed");
        assertThat(seen.path("received").asInt()).isZero();
        assertThat(seen.path("spending")).isEmpty();
        assertThat(seen.path("files")).isEmpty();
        var full = record(signedIn("hod@tems.local", PASSWORD), "/api/funding", "Travel grant");
        assertThat(full.path("files").get(0).path("name").asString()).isEqualTo("letter.pdf");
        assertThat(full.path("spending")).hasSize(1);
        assertThat(full.path("spending").get(0).path("files")).hasSize(1);
        assertThat(student.download("/api/files/" + bill)).isEmpty();
        assertThat(student.download("/api/files/" + letter)).isEmpty();
        assertThat(signedIn("hod@tems.local", PASSWORD).download("/api/files/" + bill)).isNotEmpty();

        // A receipt can be added after the account is closed, and the cleanup of unused uploads leaves it alone.
        advisor.put(path + "/status", Map.of("status", "Closed"));
        String entry = path + "/spending/" + full.path("spending").get(0).path("id").asString() + "/files";
        String late = advisor.file("late.pdf", "%PDF-1.4 late");
        assertThat(student.put(entry, Map.of("files", List.of(late))).status()).isEqualTo(403);
        assertThat(advisor.put(entry, Map.of("files", List.of(bill, late))).status()).isEqualTo(204);
        assertThat(advisor.put(entry, Map.of("files", List.of(advisor.file("run.pdf", "MZ program")))).status()).isEqualTo(400);
        jdbc.sql("update files set created_at = created_at - interval '3 days' where id in (?::uuid, ?::uuid)").params(late, letter).update();
        org.springframework.test.util.ReflectionTestUtils.invokeMethod(files, "removeLeftovers");
        assertThat(advisor.download("/api/files/" + late)).isNotEmpty();
        assertThat(advisor.download("/api/files/" + letter)).isNotEmpty();
        funding.put("link", "javascript:alert(1)");
        assertThat(advisor.put(path, funding).status()).isEqualTo(400);
    }
}
