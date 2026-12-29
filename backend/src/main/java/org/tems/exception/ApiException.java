package org.tems.exception;

import org.springframework.http.HttpStatus;

/** A mistake the person can understand and fix. The message is shown on the website as it is. */
public class ApiException extends RuntimeException {
    private final HttpStatus status;

    private ApiException(HttpStatus status, String message) {
        super(message);
        this.status = status;
    }

    public HttpStatus status() {
        return status;
    }

    public static ApiException invalid(String message) {
        return new ApiException(HttpStatus.BAD_REQUEST, message);
    }

    public static ApiException forbidden(String message) {
        return new ApiException(HttpStatus.FORBIDDEN, message);
    }

    public static ApiException notFound(String what) {
        return new ApiException(HttpStatus.NOT_FOUND, "This " + what + " does not exist.");
    }

    public static ApiException taken(String message) {
        return new ApiException(HttpStatus.CONFLICT, message);
    }
}
