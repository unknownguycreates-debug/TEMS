package org.tems.controller;

import jakarta.validation.Valid;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.tems.dto.ActiveRequest;
import org.tems.dto.OwnDetailsRequest;
import org.tems.dto.PeopleResponse;
import org.tems.dto.StudentRequest;
import org.tems.dto.StudentResponse;
import org.tems.service.MemberService;

@RestController
@RequestMapping("/api")
class MemberController {
    private final MemberService members;

    MemberController(MemberService members) {
        this.members = members;
    }

    @GetMapping("/people")
    PeopleResponse people(@AuthenticationPrincipal String userId) {
        return members.people(UUID.fromString(userId));
    }

    @PutMapping("/me")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void updateOwn(@AuthenticationPrincipal String userId, @Valid @RequestBody OwnDetailsRequest body) {
        members.updateOwn(UUID.fromString(userId), body);
    }

    @PostMapping("/students")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasRole('MANAGER')")
    StudentResponse add(@AuthenticationPrincipal String userId, @Valid @RequestBody StudentRequest body) {
        return members.add(UUID.fromString(userId), body);
    }

    @PutMapping("/students/{id}")
    @PreAuthorize("hasRole('MANAGER')")
    StudentResponse update(@AuthenticationPrincipal String userId, @PathVariable UUID id, @Valid @RequestBody StudentRequest body) {
        return members.update(UUID.fromString(userId), id, body);
    }

    @PostMapping("/students/{id}/invite")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("hasRole('MANAGER')")
    void invite(@AuthenticationPrincipal String userId, @PathVariable UUID id) {
        members.inviteAgain(UUID.fromString(userId), id);
    }

    @PutMapping("/students/{id}/active")
    @PreAuthorize("hasRole('MANAGER')")
    StudentResponse setActive(@AuthenticationPrincipal String userId, @PathVariable UUID id, @Valid @RequestBody ActiveRequest body) {
        return members.setActive(UUID.fromString(userId), id, body.active());
    }
}
