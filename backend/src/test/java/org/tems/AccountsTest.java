package org.tems;

import static org.assertj.core.api.Assertions.assertThat;

import io.zonky.test.db.postgres.embedded.EmbeddedPostgres;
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

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT, properties = "tems.send-emails=false")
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
    void givesASignedInDeviceANewSession() {
        var browser = new Browser(port);
        browser.login("ishita@tems.local", PASSWORD);
        String first = browser.cookie("TEMS_SESSION");
        browser.login("ishita@tems.local", PASSWORD);
        assertThat(first).isNotEmpty();
        assertThat(browser.cookie("TEMS_SESSION")).isNotEqualTo(first);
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
        assertThat(browser.login(member.email(), "a good password").status()).isEqualTo(400);
        advisor().put(path, Map.of("active", true));
        assertThat(browser.login(member.email(), "a good password").status()).isEqualTo(200);
    }
}
