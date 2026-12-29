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
import org.tems.dto.ActivityDtos.Activity;
import org.tems.dto.ActivityDtos.Attendance;
import org.tems.dto.ActivityDtos.Decision;
import org.tems.dto.ActivityDtos.Line;
import org.tems.dto.ActivityDtos.Rate;
import org.tems.dto.ActivityDtos.Register;
import org.tems.dto.ActivityDtos.Report;
import org.tems.dto.ActivityDtos.Save;
import org.tems.service.ActivityService;
import org.tems.service.Viewers;

@RestController
@RequestMapping("/api/activities")
class ActivityController {
    private final ActivityService records;
    private final Viewers viewers;

    ActivityController(ActivityService records, Viewers viewers) {
        this.records = records;
        this.viewers = viewers;
    }

    @GetMapping
    List<Activity> all(@AuthenticationPrincipal String userId) {
        return records.all(viewers.of(userId));
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    Map<String, UUID> add(@AuthenticationPrincipal String userId, @Valid @RequestBody Save body) {
        return Map.of("id", records.add(viewers.of(userId), body));
    }

    @PutMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void change(@AuthenticationPrincipal String userId, @PathVariable UUID id, @Valid @RequestBody Save body) {
        records.change(viewers.of(userId), id, body);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void delete(@AuthenticationPrincipal String userId, @PathVariable UUID id) {
        records.delete(viewers.of(userId), id);
    }

    @PutMapping("/{id}/decision")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("hasRole('MANAGER')")
    void decide(@AuthenticationPrincipal String userId, @PathVariable UUID id, @Valid @RequestBody Decision body) {
        records.decide(viewers.of(userId), id, body);
    }

    @PutMapping("/{id}/complete")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("hasRole('MANAGER')")
    void complete(@AuthenticationPrincipal String userId, @PathVariable UUID id) {
        records.complete(viewers.of(userId), id);
    }

    @PostMapping("/{id}/participants")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void register(@AuthenticationPrincipal String userId, @PathVariable UUID id, @Valid @RequestBody Register body) {
        records.register(viewers.of(userId), id, body.studentId());
    }

    @DeleteMapping("/{id}/participants/{studentId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void unregister(@AuthenticationPrincipal String userId, @PathVariable UUID id, @PathVariable UUID studentId) {
        records.unregister(viewers.of(userId), id, studentId);
    }

    @PutMapping("/{id}/participants/{studentId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("hasRole('MANAGER')")
    void attendance(@AuthenticationPrincipal String userId, @PathVariable UUID id, @PathVariable UUID studentId, @Valid @RequestBody Attendance body) {
        records.attendance(viewers.of(userId), id, studentId, body.attendance());
    }

    @PutMapping("/{id}/feedback")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void rate(@AuthenticationPrincipal String userId, @PathVariable UUID id, @Valid @RequestBody Rate body) {
        records.rate(viewers.of(userId), id, body);
    }

    @PostMapping("/{id}/budget")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("hasRole('MANAGER')")
    void addLine(@AuthenticationPrincipal String userId, @PathVariable UUID id, @Valid @RequestBody Line body) {
        records.budget(viewers.of(userId), id, null, body);
    }

    @PutMapping("/{id}/budget/{lineId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("hasRole('MANAGER')")
    void changeLine(@AuthenticationPrincipal String userId, @PathVariable UUID id, @PathVariable UUID lineId, @Valid @RequestBody Line body) {
        records.budget(viewers.of(userId), id, lineId, body);
    }

    @DeleteMapping("/{id}/budget/{lineId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("hasRole('MANAGER')")
    void removeLine(@AuthenticationPrincipal String userId, @PathVariable UUID id, @PathVariable UUID lineId) {
        records.removeLine(viewers.of(userId), id, lineId);
    }

    @PutMapping("/{id}/report")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("hasRole('MANAGER')")
    void report(@AuthenticationPrincipal String userId, @PathVariable UUID id, @Valid @RequestBody Report body) {
        records.report(viewers.of(userId), id, body);
    }
}
