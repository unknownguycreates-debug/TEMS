package org.tems.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;

public final class AttendanceDtos {
    public record Mark(UUID studentId, String status) {}

    public record Session(UUID id, String title, LocalDate date, OffsetDateTime startedAt, String code, List<Mark> members) {}

    /** An empty list means all member students. */
    public record Start(@NotBlank @Size(max = 200) String title, @NotNull @Size(max = 500) List<@NotNull UUID> members) {}

    public record SetMark(@NotNull @Pattern(regexp = "Present|Absent") String status) {}

    public record Code(@NotBlank @Size(max = 40) String code, @NotBlank @Size(max = 60) String collegeId) {}

    private AttendanceDtos() {}
}
