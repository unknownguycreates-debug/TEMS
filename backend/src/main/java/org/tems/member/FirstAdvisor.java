package org.tems.member;

import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;
import org.tems.account.AccountService;
import org.tems.account.Role;
import org.tems.account.UserRepository;
import org.tems.common.TemsProperties;

/** A new portal has nobody who could invite people, so the first Faculty Advisor comes from the settings. */
@Component
class FirstAdvisor implements ApplicationRunner {
    private final TemsProperties settings;
    private final UserRepository users;
    private final MemberService members;
    private final AccountService accounts;

    FirstAdvisor(TemsProperties settings, UserRepository users, MemberService members, AccountService accounts) {
        this.settings = settings;
        this.users = users;
        this.members = members;
        this.accounts = accounts;
    }

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        var advisor = settings.firstAdvisor();
        if (advisor == null || advisor.email() == null || advisor.email().isBlank() || users.existsByRole(Role.FACULTY)) return;
        Staff staff = members.addStaff(advisor.email().strip(), Role.FACULTY, advisor.name(), "Faculty Advisor", "CSIT");
        accounts.invite(staff.getUser(), staff.getName());
    }
}
