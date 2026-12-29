package org.tems.config;

import java.time.LocalDate;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.context.annotation.Profile;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;
import org.tems.dto.OwnDetailsRequest;
import org.tems.dto.StudentRequest;
import org.tems.entity.Role;
import org.tems.entity.Student;
import org.tems.repository.StudentRepository;
import org.tems.repository.UserRepository;
import org.tems.service.AccountService;
import org.tems.service.MemberService;

/** Made-up people to sign in as on your own computer. They are added once, to an empty database, and only in the "local" profile. */
@Component
@Profile("local")
@Order(Ordered.HIGHEST_PRECEDENCE)
class LocalSampleDataInitializer implements ApplicationRunner {
    static final String PASSWORD = "tems-local-123";

    private final UserRepository users;
    private final MemberService members;
    private final AccountService accounts;
    private final StudentRepository students;

    LocalSampleDataInitializer(UserRepository users, MemberService members, AccountService accounts, StudentRepository students) {
        this.users = users;
        this.members = members;
        this.accounts = accounts;
        this.students = students;
    }

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        if (users.count() > 0) return;
        accounts.setPassword(members.addStaff("advisor@tems.local", Role.FACULTY, "Prof. Vivek Kulkarni", "Faculty Advisor", "CSIT").getUser(), PASSWORD);
        accounts.setPassword(members.addStaff("hod@tems.local", Role.HOD, "Dr. Meera Iyer", "Head of Department", "CSIT").getUser(), PASSWORD);
        student("Ishita Joshi", "ishita@tems.local", "TEMS001", "CSIT", 2);
        student("Aarav Sharma", "aarav@tems.local", "TEMS002", "Cyber Security", 3);
        LoggerFactory.getLogger(getClass()).info("Added sample people. Sign in as advisor@tems.local or ishita@tems.local with the password {}", PASSWORD);
    }

    private void student(String name, String email, String enrollment, String department, int year) {
        var details = new StudentRequest(name, enrollment, department, year, "", LocalDate.now(), new OwnDetailsRequest(email, "", "", "", ""));
        var user = accounts.create(email, Role.STUDENT);
        students.save(new Student(user, details));
        accounts.setPassword(user, PASSWORD);
    }
}
