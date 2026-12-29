package org.tems.controller;

import jakarta.validation.Valid;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.tems.dto.PositionRequest;
import org.tems.dto.PositionResponse;
import org.tems.service.PositionService;

@RestController
@RequestMapping("/api")
class PositionController {
    private final PositionService positions;

    PositionController(PositionService positions) {
        this.positions = positions;
    }

    @GetMapping("/positions")
    List<PositionResponse> all() {
        return positions.all();
    }

    @PutMapping("/students/{id}/position")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("hasRole('MANAGER')")
    void set(@AuthenticationPrincipal String userId, @PathVariable UUID id, @Valid @RequestBody PositionRequest body) {
        positions.set(UUID.fromString(userId), id, body.positionId(), body.since());
    }
}
