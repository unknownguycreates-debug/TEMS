package org.tems.member;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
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
import org.tems.member.MemberService.People;
import org.tems.member.MemberService.StudentView;

@RestController
@RequestMapping("/api")
class MemberController {
    record ActiveRequest(@NotNull Boolean active) {}

    private final MemberService members;

    MemberController(MemberService members) {
        this.members = members;
    }

    @GetMapping("/people")
    People people(@AuthenticationPrincipal String userId) {
        return members.people(UUID.fromString(userId));
    }

    @PutMapping("/me")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void updateOwn(@AuthenticationPrincipal String userId, @Valid @RequestBody OwnDetails body) {
        members.updateOwn(UUID.fromString(userId), body);
    }

    @PostMapping("/students")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasRole('MANAGER')")
    StudentView add(@AuthenticationPrincipal String userId, @Valid @RequestBody StudentDetails body) {
        return members.add(UUID.fromString(userId), body);
    }

    @PutMapping("/students/{id}")
    @PreAuthorize("hasRole('MANAGER')")
    StudentView update(@AuthenticationPrincipal String userId, @PathVariable UUID id, @Valid @RequestBody StudentDetails body) {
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
    StudentView setActive(@AuthenticationPrincipal String userId, @PathVariable UUID id, @Valid @RequestBody ActiveRequest body) {
        return members.setActive(UUID.fromString(userId), id, body.active());
    }
}
