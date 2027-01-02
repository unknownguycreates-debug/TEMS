package org.tems.controller;

import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.Valid;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.tems.dto.ChangePasswordRequest;
import org.tems.dto.ForgotPasswordRequest;
import org.tems.dto.LinkRequest;
import org.tems.dto.LinkResponse;
import org.tems.dto.LoginRequest;
import org.tems.dto.SessionResponse;
import org.tems.dto.SetPasswordRequest;
import org.tems.entity.User;
import org.tems.exception.ApiException;
import org.tems.service.AccountService;
import org.tems.service.MemberService;
import org.tems.service.TokenService;

@RestController
@RequestMapping("/api/auth")
class AuthController {
    private final AccountService accounts;
    private final MemberService members;
    private final TokenService tokens;

    AuthController(AccountService accounts, MemberService members, TokenService tokens) {
        this.accounts = accounts;
        this.members = members;
        this.tokens = tokens;
    }

    /** Who is signed in, or an empty user. The website asks this first. */
    @GetMapping("/me")
    SessionResponse me(@AuthenticationPrincipal Object principal) {
        // Someone who is not signed in has the principal "anonymousUser".
        return new SessionResponse(principal instanceof String id && id.length() == 36 ? members.me(UUID.fromString(id)) : null);
    }

    @PostMapping("/login")
    SessionResponse login(@Valid @RequestBody LoginRequest body, HttpServletResponse response) {
        User user = accounts.checkPassword(body.login(), body.password());
        // The same words for a wrong password, a waiting login and a switched-off one, so nobody can find out which it is.
        if (user == null) throw ApiException.invalid("We could not sign you in. Check your details and try again. If it still does not work, contact the Faculty Advisor.");
        tokens.issue(user, response);
        return new SessionResponse(members.me(user.getId()));
    }

    @PostMapping("/forgot")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void forgot(@Valid @RequestBody ForgotPasswordRequest body) {
        accounts.forgotPassword(body.login());
    }

    @PostMapping("/link")
    LinkResponse link(@Valid @RequestBody LinkRequest body) {
        return new LinkResponse(accounts.emailForLink(body.token()));
    }

    @PostMapping("/password")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void password(@Valid @RequestBody SetPasswordRequest body) {
        accounts.setPasswordWithLink(body.token(), body.password());
    }

    /** Signs out every device, this one too. The website then asks for the new password. */
    @PostMapping("/change-password")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void change(@AuthenticationPrincipal String userId, @Valid @RequestBody ChangePasswordRequest body, HttpServletResponse response) {
        accounts.changePassword(UUID.fromString(userId), body.current(), body.password());
        tokens.clear(response);
    }
}
