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
import org.tems.dto.CalendarDtos.AcademicDate;
import org.tems.dto.CalendarDtos.Save;
import org.tems.service.CalendarService;
import org.tems.service.Viewers;

@RestController
@RequestMapping("/api/academic")
class CalendarController {
    private final CalendarService records;
    private final Viewers viewers;

    CalendarController(CalendarService records, Viewers viewers) {
        this.records = records;
        this.viewers = viewers;
    }

    @GetMapping
    List<AcademicDate> all() {
        return records.all();
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasRole('MANAGER')")
    Map<String, UUID> add(@AuthenticationPrincipal String userId, @Valid @RequestBody Save body) {
        return Map.of("id", records.add(viewers.of(userId), body));
    }

    @PutMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("hasRole('MANAGER')")
    void change(@AuthenticationPrincipal String userId, @PathVariable UUID id, @Valid @RequestBody Save body) {
        records.change(viewers.of(userId), id, body);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("hasRole('MANAGER')")
    void delete(@AuthenticationPrincipal String userId, @PathVariable UUID id) {
        records.delete(viewers.of(userId), id);
    }
}
