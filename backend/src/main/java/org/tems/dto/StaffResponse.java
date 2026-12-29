package org.tems.dto;

import java.util.UUID;
import org.tems.entity.Role;

public record StaffResponse(UUID id, Role role, String name, String title, String department, String email, String phone, String about, String github, String linkedin, String photo) {}
