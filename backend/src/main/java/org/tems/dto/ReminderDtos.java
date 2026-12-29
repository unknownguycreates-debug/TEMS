package org.tems.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.time.LocalDate;
import java.util.UUID;

public final class ReminderDtos {
    public record Reminder(UUID id, String title, String body, LocalDate date, String audience, String by) {}

    public record Save(@NotBlank @Size(max = 200) String title, @NotBlank @Size(max = 5000) String body, @NotNull LocalDate date,
            @NotNull @Pattern(regexp = "all|student|faculty|(activity:)?[0-9a-fA-F-]{36}") String audience) {}

    private ReminderDtos() {}
}
