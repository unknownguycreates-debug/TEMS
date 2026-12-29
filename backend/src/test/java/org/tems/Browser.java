package org.tems;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.net.CookieManager;
import java.net.HttpCookie;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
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

    Answer delete(String path) {
        return send("DELETE", path, null, true);
    }

    /** Uploads one file the way a browser form does. */
    Answer upload(String path, byte[] content) {
        return send("PUT", path, "photo", "a.jpg", content);
    }

    /** Uploads a file to attach to a record, and returns its id. */
    String file(String name, String content) {
        var answer = send("POST", "/api/files", "file", name, content.getBytes(StandardCharsets.UTF_8));
        if (answer.status() != 201) throw new IllegalStateException(answer.body().toString());
        return answer.body().path("id").asString();
    }

    private Answer send(String method, String path, String field, String name, byte[] content) {
        var body = new ByteArrayOutputStream();
        body.writeBytes(("--edge\r\nContent-Disposition: form-data; name=\"" + field + "\"; filename=\"" + name + "\"\r\n\r\n").getBytes(StandardCharsets.UTF_8));
        body.writeBytes(content);
        body.writeBytes("\r\n--edge--\r\n".getBytes(StandardCharsets.UTF_8));
        return answer(HttpRequest.newBuilder(URI.create(base + path)).header("Content-Type", "multipart/form-data; boundary=edge")
                .header("X-XSRF-TOKEN", cookie("XSRF-TOKEN")).method(method, HttpRequest.BodyPublishers.ofByteArray(body.toByteArray())));
    }

    /** The raw content of a file, or nothing when it was refused. */
    byte[] download(String path) {
        try {
            var response = http.send(HttpRequest.newBuilder(URI.create(base + path)).build(), HttpResponse.BodyHandlers.ofByteArray());
            return response.statusCode() == 200 ? response.body() : new byte[0];
        } catch (IOException e) {
            throw new IllegalStateException(e);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw new IllegalStateException(e);
        }
    }

    String cookie(String name) {
        return cookies.getCookieStore().getCookies().stream().filter(c -> c.getName().equals(name)).map(c -> c.getValue()).findFirst().orElse("");
    }

    void setCookie(String name, String value) {
        var cookie = new HttpCookie(name, value);
        cookie.setPath("/");
        cookie.setVersion(0);
        cookies.getCookieStore().add(URI.create(base), cookie);
    }

    private Answer send(String method, String path, Object body, boolean csrf) {
        var request = HttpRequest.newBuilder(URI.create(base + path)).header("Content-Type", "application/json")
                .method(method, body == null ? HttpRequest.BodyPublishers.noBody() : HttpRequest.BodyPublishers.ofString(JSON.writeValueAsString(body)));
        if (csrf && !cookie("XSRF-TOKEN").isEmpty()) request.header("X-XSRF-TOKEN", cookie("XSRF-TOKEN"));
        return answer(request);
    }

    private Answer answer(HttpRequest.Builder request) {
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
