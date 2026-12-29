package org.tems.controller;

import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.tems.dto.NotificationResponse;
import org.tems.service.NotificationService;
import org.tems.service.Viewers;

/** Everyone reads and marks only their own. */
@RestController
@RequestMapping("/api/notifications")
class NotificationController {
    private final NotificationService notifications;
    private final Viewers viewers;

    NotificationController(NotificationService notifications, Viewers viewers) {
        this.notifications = notifications;
        this.viewers = viewers;
    }

    @GetMapping
    List<NotificationResponse> mine(@AuthenticationPrincipal String userId) {
        return notifications.mine(viewers.of(userId));
    }

    @PutMapping("/{id}/read")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void read(@AuthenticationPrincipal String userId, @PathVariable UUID id) {
        notifications.read(viewers.of(userId), id);
    }
}
