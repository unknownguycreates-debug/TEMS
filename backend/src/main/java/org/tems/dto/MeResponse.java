package org.tems.dto;

import java.util.UUID;
import org.tems.entity.Role;

/** The signed-in person. The id is the one of their student or staff profile. */
public record MeResponse(UUID id, Role role, String name) {}
