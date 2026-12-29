package org.tems.controller;

import jakarta.validation.Valid;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.tems.dto.AttendanceDtos.Code;
import org.tems.dto.AttendanceDtos.Session;
import org.tems.dto.AttendanceDtos.SetMark;
import org.tems.dto.AttendanceDtos.Start;
import org.tems.service.AttendanceService;
import org.tems.service.Viewers;

/** Sessions are run by the Faculty Advisor and HOD. Students read their own marks and answer with the code. */
@RestController
@RequestMapping("/api")
class AttendanceController {
    private final AttendanceService attendance;
    private final Viewers viewers;

    AttendanceController(AttendanceService attendance, Viewers viewers) {
        this.attendance = attendance;
        this.viewers = viewers;
    }

    @GetMapping("/sessions")
    List<Session> all(@AuthenticationPrincipal String userId) {
        return attendance.all(viewers.of(userId));
    }

    @PostMapping("/sessions")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasRole('MANAGER')")
    Map<String, UUID> start(@AuthenticationPrincipal String userId, @Valid @RequestBody Start body) {
        return Map.of("id", attendance.start(viewers.of(userId), body));
    }

    @PostMapping("/sessions/{id}/code")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("hasRole('MANAGER')")
    void newCode(@AuthenticationPrincipal String userId, @PathVariable UUID id) {
        attendance.newCode(viewers.of(userId), id);
    }

    @DeleteMapping("/sessions/{id}/code")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("hasRole('MANAGER')")
    void end(@AuthenticationPrincipal String userId, @PathVariable UUID id) {
        attendance.end(viewers.of(userId), id);
    }

    @PutMapping("/sessions/{id}/members/{studentId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("hasRole('MANAGER')")
    void mark(@AuthenticationPrincipal String userId, @PathVariable UUID id, @PathVariable UUID studentId, @Valid @RequestBody SetMark body) {
        attendance.mark(viewers.of(userId), id, studentId, body.status());
    }

    @DeleteMapping("/sessions/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("hasRole('MANAGER')")
    void delete(@AuthenticationPrincipal String userId, @PathVariable UUID id) {
        attendance.delete(viewers.of(userId), id);
    }

    /** A student marks their own attendance with the code of a session or an event. */
    @PostMapping("/attendance")
    Map<String, String> markPresent(@AuthenticationPrincipal String userId, @Valid @RequestBody Code body) {
        return Map.of("title", attendance.markPresent(viewers.of(userId), body));
    }
}
