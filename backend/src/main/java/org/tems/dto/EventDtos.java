package org.tems.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;

public final class EventDtos {
    public record Task(UUID id, String title, UUID studentId, LocalDate due, String status) {}

    public record Update(UUID id, String by, String body, OffsetDateTime date) {}

    public record Event(UUID id, UUID activityId, List<UUID> team, String status, String code, List<Task> tasks, List<Update> updates, List<FileResponse> files) {}

    public record ReportMember(String name, String department, String attendance) {}

    public record ReportTask(String title, String by, String status) {}

    public record EventReport(UUID id, String activityId, String title, String category, LocalDate date, String venue, int seats, LocalDate closedOn,
            List<String> team, List<ReportMember> members, List<ReportTask> tasks, int updates, List<FileResponse> files, BigDecimal planned, BigDecimal spent) {}

    public record Create(@NotNull UUID activityId, @NotNull @Size(max = 200) List<@NotNull UUID> team) {}

    public record Team(@NotNull @Size(max = 200) List<@NotNull UUID> team) {}

    public record SaveTask(@NotBlank @Size(max = 200) String title, @NotNull UUID studentId, @NotNull LocalDate due) {}

    public record TaskStatus(@NotNull @Pattern(regexp = "To do|In progress|Done") String status) {}

    public record Post(@NotBlank @Size(max = 1000) String body) {}

    public record Files(@NotNull @Size(max = 20) List<@NotNull UUID> files) {}

    public record Member(@NotNull UUID studentId) {}

    public record Code(@NotBlank @Size(max = 40) String code, @NotBlank @Size(max = 60) String collegeId) {}

    private EventDtos() {}
}
