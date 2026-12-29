package org.tems.config;

import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;
import org.tems.entity.Role;
import org.tems.entity.Staff;
import org.tems.repository.UserRepository;
import org.tems.service.AccountService;
import org.tems.service.MemberService;

/** A new portal has nobody who could invite people, so the first Faculty Advisor comes from the settings. */
@Component
class FirstAdvisorInitializer implements ApplicationRunner {
    private final TemsProperties settings;
    private final UserRepository users;
    private final MemberService members;
    private final AccountService accounts;

    FirstAdvisorInitializer(TemsProperties settings, UserRepository users, MemberService members, AccountService accounts) {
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
