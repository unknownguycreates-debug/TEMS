package org.tems.common;

import org.springframework.http.HttpStatus;

/** A mistake the person can understand and fix. The message is shown on the website as it is. */
public class Problem extends RuntimeException {
    private final HttpStatus status;

    private Problem(HttpStatus status, String message) {
        super(message);
        this.status = status;
    }

    public HttpStatus status() {
        return status;
    }

    public static Problem invalid(String message) {
        return new Problem(HttpStatus.BAD_REQUEST, message);
    }

    public static Problem notFound(String what) {
        return new Problem(HttpStatus.NOT_FOUND, "This " + what + " does not exist.");
    }

    public static Problem taken(String message) {
        return new Problem(HttpStatus.CONFLICT, message);
    }
}
