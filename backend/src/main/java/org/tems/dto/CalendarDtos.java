package org.tems.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.time.LocalDate;
import java.util.UUID;

public final class CalendarDtos {
    /** An empty end means it lasts one day. */
    public record AcademicDate(UUID id, String title, String kind, LocalDate date, String end) {}

    public record Save(
            @NotBlank @Size(max = 200) String title,
            @NotNull @Pattern(regexp = "Semester|Exam|Submission|Meeting|Holiday") String kind,
            @NotNull LocalDate date,
            LocalDate end) {}

    private CalendarDtos() {}
}
