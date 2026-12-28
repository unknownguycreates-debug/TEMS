package org.tems.common;

import java.util.stream.Collectors;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;

/** Turns every mistake into {"error": "..."} in plain words. */
@RestControllerAdvice
class ProblemHandler {
    record Body(String error) {}

    @ExceptionHandler
    ResponseEntity<Body> problem(Problem e) {
        return ResponseEntity.status(e.status()).body(new Body(e.getMessage()));
    }

    @ExceptionHandler
    ResponseEntity<Body> invalid(MethodArgumentNotValidException e) {
        String message = e.getBindingResult().getFieldErrors().stream()
                .map(f -> f.getField() + " " + f.getDefaultMessage()).sorted().collect(Collectors.joining(", "));
        return ResponseEntity.badRequest().body(new Body("Please check: " + message + "."));
    }

    @ExceptionHandler
    ResponseEntity<Body> unreadable(HttpMessageNotReadableException e) {
        return ResponseEntity.badRequest().body(new Body("The request could not be read."));
    }

    /** Two people saved the same email or college ID at the same moment. The database refuses the second. */
    @ExceptionHandler
    ResponseEntity<Body> conflict(DataIntegrityViolationException e) {
        return ResponseEntity.status(HttpStatus.CONFLICT).body(new Body("This clashes with another record. Check the email and college ID."));
    }
}
