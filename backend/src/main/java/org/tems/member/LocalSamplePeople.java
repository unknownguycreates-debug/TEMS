package org.tems.member;

import java.time.LocalDate;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.context.annotation.Profile;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;
import org.tems.account.AccountService;
import org.tems.account.LocalPasswords;
import org.tems.account.Role;
import org.tems.account.UserRepository;

/** Made-up people to sign in as on your own computer. They are added once, to an empty database, and only in the "local" profile. */
@Component
@Profile("local")
@Order(Ordered.HIGHEST_PRECEDENCE)
class LocalSamplePeople implements ApplicationRunner {
    static final String PASSWORD = "tems-local-123";

    private final UserRepository users;
    private final MemberService members;
    private final AccountService accounts;
    private final StudentRepository students;
    private final LocalPasswords passwords;

    LocalSamplePeople(UserRepository users, MemberService members, AccountService accounts, StudentRepository students, LocalPasswords passwords) {
        this.users = users;
        this.members = members;
        this.accounts = accounts;
        this.students = students;
        this.passwords = passwords;
    }

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        if (users.count() > 0) return;
        passwords.set(members.addStaff("advisor@tems.local", Role.FACULTY, "Prof. Vivek Kulkarni", "Faculty Advisor", "CSIT").getUser(), PASSWORD);
        passwords.set(members.addStaff("hod@tems.local", Role.HOD, "Dr. Meera Iyer", "Head of Department", "CSIT").getUser(), PASSWORD);
        student("Ishita Joshi", "ishita@tems.local", "TEMS001", "CSIT", 2);
        student("Aarav Sharma", "aarav@tems.local", "TEMS002", "Cyber Security", 3);
        LoggerFactory.getLogger(getClass()).info("Added sample people. Sign in as advisor@tems.local or ishita@tems.local with the password {}", PASSWORD);
    }

    private void student(String name, String email, String enrollment, String department, int year) {
        var details = new StudentDetails(name, enrollment, department, year, "", LocalDate.now(), new OwnDetails(email, "", "", "", ""));
        var user = accounts.create(email, Role.STUDENT);
        students.save(new Student(user, details));
        passwords.set(user, PASSWORD);
    }
}
