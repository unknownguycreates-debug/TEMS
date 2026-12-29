package org.tems.dto;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

public final class TaskDtos {
    public record Sprint(UUID id, String name, String goal, LocalDate start, LocalDate end) {}

    public record Proof(List<FileResponse> files, String link, String note, LocalDate date) {}

    /** proof is null until the student uploads it, and doneOn is empty until it is accepted. */
    public record Task(UUID id, UUID sprintId, UUID studentId, String title, String description, String proofNeeded, LocalDate due,
            String priority, int points, String status, Proof proof, String remark, String doneOn) {}

    public record SaveSprint(@NotBlank @Size(max = 200) String name, @NotBlank @Size(max = 2000) String goal, @NotNull LocalDate start, @NotNull LocalDate end) {}

    /** Each student chosen gets their own copy. */
    public record Assign(@NotNull UUID sprintId, @NotEmpty @Size(max = 200) List<@NotNull UUID> studentIds, @NotBlank @Size(max = 200) String title,
            @NotBlank @Size(max = 5000) String description, @NotBlank @Size(max = 1000) String proofNeeded, @NotNull LocalDate due,
            @NotNull @Pattern(regexp = "High|Medium|Low") String priority, @Min(1) @Max(100) int points) {}

    public record SaveTask(@NotNull UUID sprintId, @NotNull UUID studentId, @NotBlank @Size(max = 200) String title,
            @NotBlank @Size(max = 5000) String description, @NotBlank @Size(max = 1000) String proofNeeded, @NotNull LocalDate due,
            @NotNull @Pattern(regexp = "High|Medium|Low") String priority, @Min(1) @Max(100) int points) {}

    public record Move(@NotNull @Pattern(regexp = "To do|In progress") String status) {}

    public record SendProof(@NotNull @Size(max = 10) List<@NotNull UUID> files,
            @NotNull @Size(max = 500) @Pattern(regexp = "|https?://\\S+", message = "must be a full link") String link,
            @NotNull @Size(max = 2000) String note) {}

    public record Decision(boolean accepted, @NotNull @Size(max = 2000) String remark) {}

    private TaskDtos() {}
}
