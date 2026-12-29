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
import org.tems.dto.ReminderDtos.Reminder;
import org.tems.dto.ReminderDtos.Save;
import org.tems.service.ReminderService;
import org.tems.service.Viewers;

/** Only managers post reminders. Everyone marks what they have read. */
@RestController
@RequestMapping("/api")
class ReminderController {
    private final ReminderService reminders;
    private final Viewers viewers;

    ReminderController(ReminderService reminders, Viewers viewers) {
        this.reminders = reminders;
        this.viewers = viewers;
    }

    @GetMapping("/reminders")
    List<Reminder> all(@AuthenticationPrincipal String userId) {
        return reminders.all(viewers.of(userId));
    }

    @PostMapping("/reminders")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasRole('MANAGER')")
    Map<String, UUID> add(@AuthenticationPrincipal String userId, @Valid @RequestBody Save body) {
        return Map.of("id", reminders.add(viewers.of(userId), body));
    }

    @PutMapping("/reminders/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("hasRole('MANAGER')")
    void change(@AuthenticationPrincipal String userId, @PathVariable UUID id, @Valid @RequestBody Save body) {
        reminders.change(viewers.of(userId), id, body);
    }

    @DeleteMapping("/reminders/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("hasRole('MANAGER')")
    void delete(@AuthenticationPrincipal String userId, @PathVariable UUID id) {
        reminders.delete(viewers.of(userId), id);
    }

    @GetMapping("/read-marks")
    List<UUID> read(@AuthenticationPrincipal String userId) {
        return reminders.read(viewers.of(userId));
    }

    @PutMapping("/read-marks/{item}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void markRead(@AuthenticationPrincipal String userId, @PathVariable UUID item) {
        reminders.markRead(viewers.of(userId), item);
    }
}
