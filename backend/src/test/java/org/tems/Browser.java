package org.tems;

import java.io.IOException;
import java.net.CookieManager;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.util.Map;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/** Talks to the running backend the way the website does, with cookies and the CSRF token. Each one is a separate device. */
class Browser {
    record Answer(int status, JsonNode body) {
        String error() {
            return body.path("error").asString("");
        }
    }

    private static final JsonMapper JSON = JsonMapper.shared();
    private final CookieManager cookies = new CookieManager();
    private final HttpClient http = HttpClient.newBuilder().cookieHandler(cookies).build();
    private final String base;

    Browser(int port) {
        base = "http://localhost:" + port;
        get("/api/auth/me");
    }

    Answer get(String path) {
        return send("GET", path, null, true);
    }

    Answer post(String path, Object body) {
        return send("POST", path, body, true);
    }

    Answer put(String path, Object body) {
        return send("PUT", path, body, true);
    }

    Answer postWithoutCsrf(String path, Object body) {
        return send("POST", path, body, false);
    }

    Answer login(String login, String password) {
        return post("/api/auth/login", Map.of("login", login, "password", password));
    }

    String cookie(String name) {
        return cookies.getCookieStore().getCookies().stream().filter(c -> c.getName().equals(name)).map(c -> c.getValue()).findFirst().orElse("");
    }

    private Answer send(String method, String path, Object body, boolean csrf) {
        var request = HttpRequest.newBuilder(URI.create(base + path)).header("Content-Type", "application/json")
                .method(method, body == null ? HttpRequest.BodyPublishers.noBody() : HttpRequest.BodyPublishers.ofString(JSON.writeValueAsString(body)));
        if (csrf && !cookie("XSRF-TOKEN").isEmpty()) request.header("X-XSRF-TOKEN", cookie("XSRF-TOKEN"));
        try {
            var response = http.send(request.build(), HttpResponse.BodyHandlers.ofString());
            return new Answer(response.statusCode(), JSON.readTree(response.body().isEmpty() ? "{}" : response.body()));
        } catch (IOException e) {
            throw new IllegalStateException(e);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw new IllegalStateException(e);
        }
    }
}
