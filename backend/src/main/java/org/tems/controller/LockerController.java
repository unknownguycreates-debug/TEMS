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
import org.tems.dto.LockerDtos.ApplicantStatus;
import org.tems.dto.LockerDtos.Apply;
import org.tems.dto.LockerDtos.Decision;
import org.tems.dto.LockerDtos.Opportunity;
import org.tems.dto.LockerDtos.Resource;
import org.tems.dto.LockerDtos.SaveOpportunity;
import org.tems.dto.LockerDtos.SaveResource;
import org.tems.service.LockerService;
import org.tems.service.Viewers;

/** What is marked for managers is theirs alone. Any member may suggest an opportunity and apply to one. */
@RestController
@RequestMapping("/api")
class LockerController {
    private final LockerService locker;
    private final Viewers viewers;

    LockerController(LockerService locker, Viewers viewers) {
        this.locker = locker;
        this.viewers = viewers;
    }

    @GetMapping("/opportunities")
    List<Opportunity> all(@AuthenticationPrincipal String userId) {
        return locker.opportunities(viewers.of(userId));
    }

    @PostMapping("/opportunities")
    @ResponseStatus(HttpStatus.CREATED)
    Map<String, UUID> create(@AuthenticationPrincipal String userId, @Valid @RequestBody SaveOpportunity body) {
        return Map.of("id", locker.create(viewers.of(userId), body));
    }

    @PutMapping("/opportunities/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("hasRole('MANAGER')")
    void save(@AuthenticationPrincipal String userId, @PathVariable UUID id, @Valid @RequestBody SaveOpportunity body) {
        locker.save(viewers.of(userId), id, body);
    }

    @PutMapping("/opportunities/{id}/decision")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("hasRole('MANAGER')")
    void decide(@AuthenticationPrincipal String userId, @PathVariable UUID id, @Valid @RequestBody Decision body) {
        locker.decide(viewers.of(userId), id, body);
    }

    @PutMapping("/opportunities/{id}/close")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("hasRole('MANAGER')")
    void close(@AuthenticationPrincipal String userId, @PathVariable UUID id) {
        locker.close(viewers.of(userId), id);
    }

    @DeleteMapping("/opportunities/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("hasRole('MANAGER')")
    void delete(@AuthenticationPrincipal String userId, @PathVariable UUID id) {
        locker.delete(viewers.of(userId), id);
    }

    @PostMapping("/opportunities/{id}/applications")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void apply(@AuthenticationPrincipal String userId, @PathVariable UUID id, @Valid @RequestBody Apply body) {
        locker.apply(viewers.of(userId), id, body);
    }

    @PutMapping("/opportunities/{id}/applications/{studentId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("hasRole('MANAGER')")
    void applicantStatus(@AuthenticationPrincipal String userId, @PathVariable UUID id, @PathVariable UUID studentId, @Valid @RequestBody ApplicantStatus body) {
        locker.applicantStatus(viewers.of(userId), id, studentId, body.status());
    }

    @GetMapping("/resources")
    List<Resource> resources() {
        return locker.resources();
    }

    @PostMapping("/resources")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("hasRole('MANAGER')")
    void addResource(@AuthenticationPrincipal String userId, @Valid @RequestBody SaveResource body) {
        locker.addResource(viewers.of(userId), body);
    }

    @PutMapping("/resources/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("hasRole('MANAGER')")
    void saveResource(@AuthenticationPrincipal String userId, @PathVariable UUID id, @Valid @RequestBody SaveResource body) {
        locker.saveResource(viewers.of(userId), id, body);
    }

    @DeleteMapping("/resources/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("hasRole('MANAGER')")
    void deleteResource(@AuthenticationPrincipal String userId, @PathVariable UUID id) {
        locker.deleteResource(viewers.of(userId), id);
    }
}
