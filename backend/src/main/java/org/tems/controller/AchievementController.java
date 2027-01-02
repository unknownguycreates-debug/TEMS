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
import org.tems.dto.AchievementDtos.Achievement;
import org.tems.dto.AchievementDtos.Archive;
import org.tems.dto.AchievementDtos.Decision;
import org.tems.dto.AchievementDtos.Save;
import org.tems.service.AchievementService;
import org.tems.service.Viewers;

@RestController
@RequestMapping("/api/achievements")
class AchievementController {
    private final AchievementService records;
    private final Viewers viewers;

    AchievementController(AchievementService records, Viewers viewers) {
        this.records = records;
        this.viewers = viewers;
    }

    @GetMapping
    List<Achievement> all(@AuthenticationPrincipal String userId) {
        return records.all(viewers.of(userId));
    }

    @PostMapping
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void add(@AuthenticationPrincipal String userId, @Valid @RequestBody Save body) {
        records.add(viewers.of(userId), body);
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

    @PutMapping("/{id}/archive")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("hasRole('MANAGER')")
    void archive(@AuthenticationPrincipal String userId, @PathVariable UUID id, @Valid @RequestBody Archive body) {
        records.archive(viewers.of(userId), id, body.reason().strip());
    }
}
