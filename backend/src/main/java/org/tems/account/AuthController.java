package org.tems.account;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.context.SecurityContextRepository;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.tems.common.Problem;
import org.tems.member.MemberService;
import org.tems.member.MemberService.Me;

@RestController
@RequestMapping("/api/auth")
class AuthController {
    record LoginRequest(@NotBlank @Size(max = 254) String login, @NotBlank @Size(max = 200) String password) {}
    record ForgotRequest(@NotBlank @Size(max = 254) String login) {}
    record LinkRequest(@NotBlank @Size(max = 100) String token) {}
    record LinkInfo(String email) {}
    record PasswordRequest(@NotBlank @Size(max = 100) String token, @NotBlank @Size(max = 200) String password) {}
    record ChangeRequest(@NotBlank @Size(max = 200) String current, @NotBlank @Size(max = 200) String password) {}
    record Session(Me user) {}

    private final AccountService accounts;
    private final MemberService members;
    private final SecurityContextRepository contexts;

    AuthController(AccountService accounts, MemberService members, SecurityContextRepository contexts) {
        this.accounts = accounts;
        this.members = members;
        this.contexts = contexts;
    }

    /** Who is signed in, or an empty user. The website asks this first. */
    @GetMapping("/me")
    Session me(@AuthenticationPrincipal Object principal) {
        // Someone who is not signed in has the principal "anonymousUser".
        return new Session(principal instanceof String id && id.length() == 36 ? members.me(UUID.fromString(id)) : null);
    }

    @PostMapping("/login")
    Session login(@Valid @RequestBody LoginRequest body, HttpServletRequest request, HttpServletResponse response) {
        User user = accounts.checkPassword(body.login(), body.password());
        if (user == null) throw Problem.invalid("The email, college ID or password is not right. After 5 wrong passwords, this login waits 15 minutes.");
        // A fresh session, so an identifier planted in the browser before the login is worthless.
        var old = request.getSession(false);
        if (old != null) old.invalidate();
        request.getSession(true);
        var context = SecurityContextHolder.createEmptyContext();
        context.setAuthentication(UsernamePasswordAuthenticationToken.authenticated(user.getId().toString(), null, user.getRole().authorities()));
        SecurityContextHolder.setContext(context);
        contexts.saveContext(context, request, response);
        return new Session(members.me(user.getId()));
    }

    @PostMapping("/forgot")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void forgot(@Valid @RequestBody ForgotRequest body) {
        accounts.forgotPassword(body.login());
    }

    @PostMapping("/link")
    LinkInfo link(@Valid @RequestBody LinkRequest body) {
        return new LinkInfo(accounts.emailForLink(body.token()));
    }

    @PostMapping("/password")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void password(@Valid @RequestBody PasswordRequest body) {
        accounts.setPasswordWithLink(body.token(), body.password());
    }

    /** Signs out every device, this one too. The website then asks for the new password. */
    @PostMapping("/change-password")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void change(@AuthenticationPrincipal String userId, @Valid @RequestBody ChangeRequest body, HttpServletRequest request) {
        accounts.changePassword(UUID.fromString(userId), body.current(), body.password());
        request.getSession().invalidate();
    }
}
