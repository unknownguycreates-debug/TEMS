package org.tems.controller;

import org.tems.dto.SendMessage;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.PostMapping;
import jakarta.validation.Valid;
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
import org.tems.dto.MessageResponse;
import org.tems.service.MessageService;
import org.tems.service.Viewers;

/** A student reads and marks only their own conversation. */
@RestController
@RequestMapping("/api/messages")
class MessageController {
    private final MessageService messages;
    private final Viewers viewers;

    MessageController(MessageService messages, Viewers viewers) {
        this.messages = messages;
        this.viewers = viewers;
    }

    @GetMapping
    List<MessageResponse> all(@AuthenticationPrincipal String userId) {
        return messages.all(viewers.of(userId));
    }

    @PostMapping("/{studentId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void send(@AuthenticationPrincipal String userId, @PathVariable UUID studentId, @Valid @RequestBody SendMessage body) {
        messages.send(viewers.of(userId), studentId, body);
    }

    @PutMapping("/{studentId}/read")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void read(@AuthenticationPrincipal String userId, @PathVariable UUID studentId) {
        messages.read(viewers.of(userId), studentId);
    }
}
