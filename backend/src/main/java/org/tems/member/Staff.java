package org.tems.member;

import jakarta.persistence.Entity;
import jakarta.persistence.Table;
import org.tems.account.User;

@Entity
@Table(name = "staff")
public class Staff extends Profile {
    private String title;

    protected Staff() {}

    Staff(User user, String name, String title, String department) {
        super(user, name, department);
        this.title = title;
    }

    public String getTitle() { return title; }
}
