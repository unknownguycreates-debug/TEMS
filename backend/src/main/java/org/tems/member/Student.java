package org.tems.member;

import jakarta.persistence.Entity;
import jakarta.persistence.Table;
import java.time.LocalDate;
import org.tems.account.User;

@Entity
@Table(name = "students")
public class Student extends Profile {
    private String enrollment;
    private int year;
    private String ieeeNo;
    private LocalDate joined;

    protected Student() {}

    Student(User user, StudentDetails details) {
        super(user, details.name(), details.department());
        set(details);
    }

    void set(StudentDetails details) {
        setName(details.name());
        setDepartment(details.department());
        enrollment = details.enrollment();
        year = details.year();
        ieeeNo = details.ieeeNo();
        joined = details.joined();
        setOwnDetails(details.own());
    }

    public String getEnrollment() { return enrollment; }
    public int getYear() { return year; }
    public String getIeeeNo() { return ieeeNo; }
    public LocalDate getJoined() { return joined; }
}
