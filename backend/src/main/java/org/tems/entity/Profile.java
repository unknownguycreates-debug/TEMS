package org.tems.entity;

import jakarta.persistence.FetchType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.MappedSuperclass;
import jakarta.persistence.OneToOne;
import java.util.UUID;
import org.tems.dto.OwnDetailsRequest;

/** What students and staff have in common. */
@MappedSuperclass
public abstract class Profile {
    @Id
    private UUID id = UUID.randomUUID();
    @OneToOne(optional = false, fetch = FetchType.LAZY)
    @JoinColumn(name = "user_id")
    private User user;
    private String name;
    private String department;
    private String phone = "";
    private String about = "";
    private String github = "";
    private String linkedin = "";
    private UUID photoId;

    protected Profile() {}

    protected Profile(User user, String name, String department) {
        this.user = user;
        this.name = name;
        this.department = department;
    }

    public void setOwnDetails(OwnDetailsRequest details) {
        phone = details.phone();
        about = details.about();
        github = details.github();
        linkedin = details.linkedin();
    }

    public UUID getId() { return id; }
    public UUID getPhotoId() { return photoId; }
    public void setPhotoId(UUID photoId) { this.photoId = photoId; }
    public User getUser() { return user; }
    public String getName() { return name; }
    public void setName(String name) { this.name = name; }
    public String getDepartment() { return department; }
    public void setDepartment(String department) { this.department = department; }
    public String getPhone() { return phone; }
    public String getAbout() { return about; }
    public String getGithub() { return github; }
    public String getLinkedin() { return linkedin; }
}
