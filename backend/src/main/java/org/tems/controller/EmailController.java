package org.tems.controller;

import jakarta.validation.Valid;
import java.util.List;
import java.util.Map;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.tems.dao.EmailOutboxDao;
import org.tems.dto.EmailDtos.Compose;
import org.tems.service.ComposeService;
import org.tems.service.Viewers;

@RestController
@RequestMapping("/api/emails")
@PreAuthorize("hasRole('MANAGER')")
class EmailController {
    private final ComposeService compose;
    private final EmailOutboxDao outbox;
    private final Viewers viewers;

    EmailController(ComposeService compose, EmailOutboxDao outbox, Viewers viewers) {
        this.compose = compose;
        this.outbox = outbox;
        this.viewers = viewers;
    }

    @PostMapping
    Map<String, Integer> send(@AuthenticationPrincipal String userId, @Valid @RequestBody Compose body) {
        return Map.of("sent", compose.send(viewers.of(userId), body));
    }

    @GetMapping("/failed")
    List<EmailOutboxDao.Failed> failed() {
        return outbox.findFailed();
    }
}
