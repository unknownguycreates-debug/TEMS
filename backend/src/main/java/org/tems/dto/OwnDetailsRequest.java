package org.tems.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

/** What people may change on their own profile. */
public record OwnDetailsRequest(
        @NotBlank @Email @Size(max = 254) String email,
        @Size(max = 30) String phone,
        @Size(max = 2000) String about,
        @Size(max = 200) @Pattern(regexp = GITHUB, message = "must be a GitHub profile link") String github,
        @Size(max = 200) @Pattern(regexp = LINKEDIN, message = "must be a LinkedIn profile link") String linkedin) {

    static final String GITHUB = "|https://(www\\.)?github\\.com/\\S+";
    static final String LINKEDIN = "|https://([a-z]+\\.)?linkedin\\.com/\\S+";

    /** Fields left out count as empty, and spaces around an answer are dropped. */
    public OwnDetailsRequest {
        email = clean(email);
        phone = clean(phone);
        about = clean(about);
        github = clean(github);
        linkedin = clean(linkedin);
    }

    static String clean(String text) {
        return text == null ? "" : text.strip();
    }
}
