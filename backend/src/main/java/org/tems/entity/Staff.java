package org.tems.entity;

import jakarta.persistence.Entity;
import jakarta.persistence.Table;

@Entity
@Table(name = "staff")
public class Staff extends Profile {
    private String title;

    protected Staff() {}

    public Staff(User user, String name, String title, String department) {
        super(user, name, department);
        this.title = title;
    }

    public String getTitle() { return title; }
}
