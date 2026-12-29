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
import org.tems.dto.ActivityDtos.Attendance;
import org.tems.dto.EventDtos.Code;
import org.tems.dto.EventDtos.Create;
import org.tems.dto.EventDtos.Event;
import org.tems.dto.EventDtos.EventReport;
import org.tems.dto.EventDtos.Files;
import org.tems.dto.EventDtos.Member;
import org.tems.dto.EventDtos.Post;
import org.tems.dto.EventDtos.SaveTask;
import org.tems.dto.EventDtos.TaskStatus;
import org.tems.dto.EventDtos.Team;
import org.tems.service.EventService;
import org.tems.service.Viewers;

/** Tasks are given and changed only by managers. A student sets only the status of their own. What is not marked for managers is also open to the event team. EventService checks who is on it. */
@RestController
@RequestMapping("/api")
class EventController {
    private final EventService events;
    private final Viewers viewers;

    EventController(EventService events, Viewers viewers) {
        this.events = events;
        this.viewers = viewers;
    }

    @GetMapping("/events")
    List<Event> all(@AuthenticationPrincipal String userId) {
        return events.all(viewers.of(userId));
    }

    @PostMapping("/events")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasRole('MANAGER')")
    Map<String, UUID> create(@AuthenticationPrincipal String userId, @Valid @RequestBody Create body) {
        return Map.of("id", events.create(viewers.of(userId), body));
    }

    @PutMapping("/events/{id}/team")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("hasRole('MANAGER')")
    void team(@AuthenticationPrincipal String userId, @PathVariable UUID id, @Valid @RequestBody Team body) {
        events.team(viewers.of(userId), id, body.team());
    }

    @DeleteMapping("/events/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("hasRole('MANAGER')")
    void delete(@AuthenticationPrincipal String userId, @PathVariable UUID id) {
        events.delete(viewers.of(userId), id);
    }

    @PostMapping("/events/{id}/close")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasRole('MANAGER')")
    Map<String, UUID> close(@AuthenticationPrincipal String userId, @PathVariable UUID id) {
        return Map.of("id", events.close(viewers.of(userId), id));
    }

    @PostMapping("/events/{id}/tasks")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("hasRole('MANAGER')")
    void addTask(@AuthenticationPrincipal String userId, @PathVariable UUID id, @Valid @RequestBody SaveTask body) {
        events.task(viewers.of(userId), id, null, body);
    }

    @PutMapping("/events/{id}/tasks/{taskId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("hasRole('MANAGER')")
    void changeTask(@AuthenticationPrincipal String userId, @PathVariable UUID id, @PathVariable UUID taskId, @Valid @RequestBody SaveTask body) {
        events.task(viewers.of(userId), id, taskId, body);
    }

    @PutMapping("/events/{id}/tasks/{taskId}/status")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void taskStatus(@AuthenticationPrincipal String userId, @PathVariable UUID id, @PathVariable UUID taskId, @Valid @RequestBody TaskStatus body) {
        events.taskStatus(viewers.of(userId), id, taskId, body.status());
    }

    @DeleteMapping("/events/{id}/tasks/{taskId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("hasRole('MANAGER')")
    void removeTask(@AuthenticationPrincipal String userId, @PathVariable UUID id, @PathVariable UUID taskId) {
        events.removeTask(viewers.of(userId), id, taskId);
    }

    @PostMapping("/events/{id}/updates")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void post(@AuthenticationPrincipal String userId, @PathVariable UUID id, @Valid @RequestBody Post body) {
        events.post(viewers.of(userId), id, body.body());
    }

    @PostMapping("/events/{id}/files")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void addFiles(@AuthenticationPrincipal String userId, @PathVariable UUID id, @Valid @RequestBody Files body) {
        events.addFiles(viewers.of(userId), id, body.files());
    }

    @DeleteMapping("/events/{id}/files/{fileId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void removeFile(@AuthenticationPrincipal String userId, @PathVariable UUID id, @PathVariable UUID fileId) {
        events.removeFile(viewers.of(userId), id, fileId);
    }

    @PostMapping("/events/{id}/participants")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void register(@AuthenticationPrincipal String userId, @PathVariable UUID id, @Valid @RequestBody Member body) {
        events.register(viewers.of(userId), id, body.studentId());
    }

    @PutMapping("/events/{id}/participants/{studentId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void attendance(@AuthenticationPrincipal String userId, @PathVariable UUID id, @PathVariable UUID studentId, @Valid @RequestBody Attendance body) {
        events.attendance(viewers.of(userId), id, studentId, body.attendance());
    }

    @PostMapping("/events/{id}/attendance")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void startAttendance(@AuthenticationPrincipal String userId, @PathVariable UUID id) {
        events.startAttendance(viewers.of(userId), id);
    }

    @DeleteMapping("/events/{id}/attendance")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void endAttendance(@AuthenticationPrincipal String userId, @PathVariable UUID id) {
        events.endAttendance(viewers.of(userId), id);
    }

    /** A registered student marks their own attendance with the code of the event. */
    @PostMapping("/attendance")
    Map<String, String> markPresent(@AuthenticationPrincipal String userId, @Valid @RequestBody Code body) {
        return Map.of("title", events.markPresent(viewers.of(userId), body));
    }

    @GetMapping("/event-reports")
    List<EventReport> reports(@AuthenticationPrincipal String userId) {
        return events.reports(viewers.of(userId));
    }

    @DeleteMapping("/event-reports/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("hasRole('MANAGER')")
    void deleteReport(@AuthenticationPrincipal String userId, @PathVariable UUID id) {
        events.deleteReport(viewers.of(userId), id);
    }
}
