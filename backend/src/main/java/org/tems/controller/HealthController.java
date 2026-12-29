package org.tems.controller;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;
import org.tems.dto.HealthResponse;

@RestController
class HealthController {
    @GetMapping("/api/health")
    HealthResponse health() {
        return new HealthResponse("ok");
    }
}
