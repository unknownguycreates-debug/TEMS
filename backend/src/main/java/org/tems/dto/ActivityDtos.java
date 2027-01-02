package org.tems.dto;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

public final class ActivityDtos {
    public record Participant(UUID studentId, String attendance) {}

    public record BudgetLine(UUID id, String head, BigDecimal planned, BigDecimal actual, List<FileResponse> files) {}

    public record Feedback(UUID studentId, int rating, String comment) {}

    public record Activity(UUID id, String title, String category, String description, LocalDate date, String time, String venue, int seats,
            String status, String proposedBy, String remark, List<UUID> conductedBy, List<Participant> participants, List<BudgetLine> budget,
            String report, List<FileResponse> files, List<Feedback> feedback, List<String> reminderReadBy) {}

    public record Save(
            @NotBlank @Size(max = 200) String title,
            @NotBlank @Size(max = 60) String category,
            @NotBlank @Size(max = 4000) String description,
            @NotNull LocalDate date,
            @NotNull @Pattern(regexp = "([01]\\d|2[0-3]):[0-5]\\d") String time,
            @NotNull @Size(max = 200) String venue,
            @Min(0) @Max(100000) int seats,
            @NotNull List<UUID> conductedBy) {}

    /** With a team, approving also creates the event dashboard and opens it to these members. Without one, no dashboard is created. */
    public record Decision(boolean approved, @NotNull @Size(max = 1000) String remark, @Size(max = 200) List<@NotNull UUID> team) {}

    public record Register(UUID studentId) {}

    public record Attendance(@NotNull @Pattern(regexp = "Pending|Present|Absent") String attendance) {}

    public record Rate(@Min(1) @Max(5) int rating, @NotNull @Size(max = 2000) String comment) {}

    public record Line(
            @NotBlank @Size(max = 200) String head,
            @NotNull @DecimalMin("0") @Digits(integer = 10, fraction = 2) BigDecimal planned,
            @NotNull @DecimalMin("0") @Digits(integer = 10, fraction = 2) BigDecimal actual,
            @Size(max = 10) List<@NotNull UUID> files) {}

    public record Report(@NotBlank @Size(max = 8000) String report, @NotNull @Size(max = 20) List<UUID> files) {}

    private ActivityDtos() {}
}
