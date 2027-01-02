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
import org.tems.dto.FundingDtos.Funding;
import org.tems.dto.FundingDtos.Receipts;
import org.tems.dto.FundingDtos.Received;
import org.tems.dto.FundingDtos.Save;
import org.tems.dto.FundingDtos.Spend;
import org.tems.dto.FundingDtos.Status;
import org.tems.service.FundingService;
import org.tems.service.Viewers;

@RestController
@RequestMapping("/api/funding")
class FundingController {
    private final FundingService records;
    private final Viewers viewers;

    FundingController(FundingService records, Viewers viewers) {
        this.records = records;
        this.viewers = viewers;
    }

    @GetMapping
    List<Funding> all(@AuthenticationPrincipal String userId) {
        return records.all(viewers.of(userId));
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

    @PutMapping("/{id}/status")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("hasRole('MANAGER')")
    void status(@AuthenticationPrincipal String userId, @PathVariable UUID id, @Valid @RequestBody Status body) {
        records.status(viewers.of(userId), id, body.status());
    }

    @PutMapping("/{id}/received")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("hasRole('MANAGER')")
    void received(@AuthenticationPrincipal String userId, @PathVariable UUID id, @Valid @RequestBody Received body) {
        records.received(viewers.of(userId), id, body);
    }

    @PostMapping("/{id}/spending")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("hasRole('MANAGER')")
    void spend(@AuthenticationPrincipal String userId, @PathVariable UUID id, @Valid @RequestBody Spend body) {
        records.spend(viewers.of(userId), id, body);
    }

    @PutMapping("/{id}/spending/{entry}/files")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("hasRole('MANAGER')")
    void receipts(@AuthenticationPrincipal String userId, @PathVariable UUID id, @PathVariable UUID entry, @Valid @RequestBody Receipts body) {
        records.receipts(viewers.of(userId), id, entry, body.files());
    }

    @DeleteMapping("/{id}/spending/{entry}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("hasRole('MANAGER')")
    void removeSpending(@AuthenticationPrincipal String userId, @PathVariable UUID id, @PathVariable UUID entry) {
        records.removeSpending(viewers.of(userId), id, entry);
    }
}
