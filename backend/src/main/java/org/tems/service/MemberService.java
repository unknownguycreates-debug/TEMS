package org.tems.service;

import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.tems.dao.AuditLogDao;
import org.tems.dto.AccountStatus;
import org.tems.dto.MeResponse;
import org.tems.dto.OwnDetailsRequest;
import org.tems.dto.PeopleResponse;
import org.tems.dto.StaffResponse;
import org.tems.dto.StudentRequest;
import org.tems.dto.StudentResponse;
import org.tems.entity.Profile;
import org.tems.entity.Role;
import org.tems.entity.Staff;
import org.tems.entity.Student;
import org.tems.entity.User;
import org.tems.exception.ApiException;
import org.tems.repository.StaffRepository;
import org.tems.repository.StudentRepository;
import org.tems.repository.UserRepository;

@Service
@Transactional
public class MemberService {
    private final StudentRepository students;
    private final StaffRepository staff;
    private final UserRepository users;
    private final AccountService accounts;
    private final AuditLogDao audit;

    MemberService(StudentRepository students, StaffRepository staff, UserRepository users, AccountService accounts, AuditLogDao audit) {
        this.students = students;
        this.staff = staff;
        this.users = users;
        this.accounts = accounts;
        this.audit = audit;
    }

    public MeResponse me(UUID userId) {
        User user = users.findById(userId).orElseThrow();
        Profile profile = profileOf(user);
        return new MeResponse(profile.getId(), user.getRole(), profile.getName());
    }

    /** Everyone sees contact details. College ID and IEEE number are left out unless the viewer manages members or it is their own profile. */
    @Transactional(readOnly = true)
    public PeopleResponse people(UUID viewerId) {
        User viewer = users.findById(viewerId).orElseThrow();
        boolean manages = viewer.getRole().manages();
        return new PeopleResponse(
                staff.findAllByOrderByName().stream().filter(s -> s.getUser().isActive()).map(MemberService::view).toList(),
                students.findAllByOrderByName().stream().filter(s -> manages || s.getUser().isActive())
                        .map(s -> view(s, manages, manages || s.getUser().getId().equals(viewerId))).toList());
    }

    public StudentResponse add(UUID by, StudentRequest details) {
        checkEnrollmentIsFree(details.enrollment(), null);
        User user = accounts.create(details.own().email(), Role.STUDENT);
        Student student = students.save(new Student(user, details));
        accounts.invite(user, student.getName());
        audit.add(by, "member added", student.getName());
        return view(student, true, true);
    }

    public StudentResponse update(UUID by, UUID id, StudentRequest details) {
        Student student = student(id);
        checkEnrollmentIsFree(details.enrollment(), id);
        boolean newAddress = !student.getUser().getEmail().equalsIgnoreCase(details.own().email());
        accounts.changeEmail(student.getUser(), details.own().email());
        student.set(details);
        // The first invite went to the wrong address, so the right one needs its own.
        if (newAddress && account(student.getUser()) == AccountStatus.INVITED) accounts.invite(student.getUser(), student.getName());
        audit.add(by, "member changed", student.getName());
        return view(student, true, true);
    }

    public void updateOwn(UUID userId, OwnDetailsRequest details) {
        User user = users.findById(userId).orElseThrow();
        accounts.changeEmail(user, details.email());
        profileOf(user).setOwnDetails(details);
    }

    public void inviteAgain(UUID by, UUID id) {
        Student student = student(id);
        accounts.invite(student.getUser(), student.getName());
        audit.add(by, "invited again", student.getName());
    }

    /** Switching a login off signs the student out. Their records stay. */
    public StudentResponse setActive(UUID by, UUID id, boolean active) {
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
        return students.findById(id).orElseThrow(() -> ApiException.notFound("member"));
    }

    private void checkEnrollmentIsFree(String enrollment, UUID except) {
        students.findByEnrollmentIgnoreCase(enrollment).filter(s -> !s.getId().equals(except)).ifPresent(s -> {
            throw ApiException.taken(s.getName() + " already has the college ID " + enrollment + ".");
        });
    }

    private static AccountStatus account(User user) {
        return !user.isActive() ? AccountStatus.OFF : user.getPasswordHash() == null ? AccountStatus.INVITED : AccountStatus.ACTIVE;
    }

    private static StudentResponse view(Student s, boolean manages, boolean full) {
        return new StudentResponse(s.getId(), s.getName(), s.getUser().getEmail(), s.getPhone(), s.getAbout(), s.getGithub(), s.getLinkedin(),
                full ? s.getEnrollment() : "", s.getDepartment(), s.getYear(), full ? s.getIeeeNo() : "", s.getJoined(), manages ? account(s.getUser()) : null, photo(s));
    }

    private static StaffResponse view(Staff s) {
        return new StaffResponse(s.getId(), s.getUser().getRole(), s.getName(), s.getTitle(), s.getDepartment(), s.getUser().getEmail(), s.getPhone(), s.getAbout(), s.getGithub(), s.getLinkedin(), photo(s));
    }

    private static String photo(Profile p) {
        return p.getPhotoId() == null ? "" : "/api/files/" + p.getPhotoId();
    }
}
