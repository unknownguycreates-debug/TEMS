package org.tems.entity;

import java.util.List;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.authority.AuthorityUtils;

/** The HOD has the same access as the Faculty Advisor, except for private chats. MANAGER stands for both. */
public enum Role {
    FACULTY, HOD, STUDENT;

    public boolean manages() {
        return this != STUDENT;
    }

    public List<GrantedAuthority> authorities() {
        return AuthorityUtils.createAuthorityList(manages() ? new String[] {"ROLE_" + name(), "ROLE_MANAGER"} : new String[] {"ROLE_" + name()});
    }
}
