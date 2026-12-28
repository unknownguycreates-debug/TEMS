package org.tems.member;

import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.tems.account.AccountService;
import org.tems.account.Role;
import org.tems.account.User;
import org.tems.account.UserRepository;
import org.tems.common.AuditLog;
import org.tems.common.Problem;

@Service
@Transactional
public class MemberService {
    /** The signed-in person. The id is the one of their student or staff profile. */
    public record Me(UUID id, Role role, String name) {}

    /** Whether the person can sign in. Only the Faculty Advisor and HOD see it. */
    enum Account { ACTIVE, INVITED, OFF }

    record StudentView(UUID id, String name, String email, String phone, String about, String github, String linkedin,
            String enrollment, String department, int year, String ieeeNo, LocalDate joined, Account account) {}

    record StaffView(UUID id, Role role, String name, String title, String department, String email, String phone, String about, String github, String linkedin) {}

    record People(List<StaffView> staff, List<StudentView> students) {}

    private final StudentRepository students;
    private final StaffRepository staff;
    private final UserRepository users;
    private final AccountService accounts;
    private final AuditLog audit;

    MemberService(StudentRepository students, StaffRepository staff, UserRepository users, AccountService accounts, AuditLog audit) {
        this.students = students;
        this.staff = staff;
        this.users = users;
        this.accounts = accounts;
        this.audit = audit;
    }

    public Me me(UUID userId) {
        User user = users.findById(userId).orElseThrow();
        Profile profile = profileOf(user);
        return new Me(profile.getId(), user.getRole(), profile.getName());
    }

    /** Everyone sees contact details. College ID and IEEE number are left out unless the viewer manages members or it is their own profile. */
    @Transactional(readOnly = true)
    People people(UUID viewerId) {
        User viewer = users.findById(viewerId).orElseThrow();
        boolean manages = viewer.getRole().manages();
        return new People(
                staff.findAllByOrderByName().stream().filter(s -> s.getUser().isActive()).map(MemberService::view).toList(),
                students.findAllByOrderByName().stream().filter(s -> manages || s.getUser().isActive())
                        .map(s -> view(s, manages, manages || s.getUser().getId().equals(viewerId))).toList());
    }

    StudentView add(UUID by, StudentDetails details) {
        checkEnrollmentIsFree(details.enrollment(), null);
        User user = accounts.create(details.own().email(), Role.STUDENT);
        Student student = students.save(new Student(user, details));
        accounts.invite(user, student.getName());
        audit.add(by, "member added", student.getName());
        return view(student, true, true);
    }

    StudentView update(UUID by, UUID id, StudentDetails details) {
        Student student = student(id);
        checkEnrollmentIsFree(details.enrollment(), id);
        boolean newAddress = !student.getUser().getEmail().equalsIgnoreCase(details.own().email());
        accounts.changeEmail(student.getUser(), details.own().email());
        student.set(details);
        // The first invite went to the wrong address, so the right one needs its own.
        if (newAddress && account(student.getUser()) == Account.INVITED) accounts.invite(student.getUser(), student.getName());
        audit.add(by, "member changed", student.getName());
        return view(student, true, true);
    }

    void updateOwn(UUID userId, OwnDetails details) {
        User user = users.findById(userId).orElseThrow();
        accounts.changeEmail(user, details.email());
        profileOf(user).setOwnDetails(details);
    }

    void inviteAgain(UUID by, UUID id) {
        Student student = student(id);
        accounts.invite(student.getUser(), student.getName());
        audit.add(by, "invited again", student.getName());
    }

    /** Switching a login off signs the student out. Their records stay. */
    StudentView setActive(UUID by, UUID id, boolean active) {
        Student student = student(id);
        accounts.setActive(student.getUser(), active);
        audit.add(by, active ? "login switched on" : "login switched off", student.getName());
        return view(student, true, true);
    }

    public Staff addStaff(String email, Role role, String name, String title, String department) {
        return staff.save(new Staff(accounts.create(email, role), name, title, department));
    }

    private Profile profileOf(User user) {
        return user.getRole().manages() ? staff.findByUserId(user.getId()).orElseThrow() : students.findByUserId(user.getId()).orElseThrow();
    }

    private Student student(UUID id) {
        return students.findById(id).orElseThrow(() -> Problem.notFound("member"));
    }

    private void checkEnrollmentIsFree(String enrollment, UUID except) {
        students.findByEnrollmentIgnoreCase(enrollment).filter(s -> !s.getId().equals(except)).ifPresent(s -> {
            throw Problem.taken(s.getName() + " already has the college ID " + enrollment + ".");
        });
    }

    private static Account account(User user) {
        return !user.isActive() ? Account.OFF : user.getPasswordHash() == null ? Account.INVITED : Account.ACTIVE;
    }

    private static StudentView view(Student s, boolean manages, boolean full) {
        return new StudentView(s.getId(), s.getName(), s.getUser().getEmail(), s.getPhone(), s.getAbout(), s.getGithub(), s.getLinkedin(),
                full ? s.getEnrollment() : "", s.getDepartment(), s.getYear(), full ? s.getIeeeNo() : "", s.getJoined(), manages ? account(s.getUser()) : null);
    }

    private static StaffView view(Staff s) {
        return new StaffView(s.getId(), s.getUser().getRole(), s.getName(), s.getTitle(), s.getDepartment(), s.getUser().getEmail(), s.getPhone(), s.getAbout(), s.getGithub(), s.getLinkedin());
    }
}
