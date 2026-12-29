package org.tems.dto;

import java.time.LocalDate;
import java.util.UUID;

public record StudentResponse(UUID id, String name, String email, String phone, String about, String github, String linkedin,
        String enrollment, String department, int year, String ieeeNo, LocalDate joined, AccountStatus account, String photo) {}
