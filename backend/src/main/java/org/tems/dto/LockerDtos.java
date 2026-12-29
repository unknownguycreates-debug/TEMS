package org.tems.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

public final class LockerDtos {
    public record Answer(@NotBlank @Size(max = 200) String question, @NotNull @Size(max = 5000) String answer) {}

    /** Earlier applications have a statement and no answers. */
    public record Applicant(UUID studentId, LocalDate date, String statement, List<Answer> answers, List<FileResponse> files, String status) {}

    /** deadline and suggestedBy are empty when there is none. */
    public record Opportunity(UUID id, String title, String provider, String type, String description, String amount, String deadline, String link,
            String applyOn, List<String> departments, int minYear, String documents, String status, String suggestedBy, String remark, List<Applicant> applicants) {}

    public record SaveOpportunity(@NotBlank @Size(max = 200) String title, @NotBlank @Size(max = 200) String provider, @NotBlank @Size(max = 40) String type,
            @NotBlank @Size(max = 5000) String description, @NotNull @Size(max = 200) String amount, LocalDate deadline,
            @NotNull @Size(max = 500) @Pattern(regexp = "https?://\\S+", message = "must be a full link") String link,
            @NotNull @Pattern(regexp = "Portal|Official site") String applyOn, @NotNull @Size(max = 30) List<@NotBlank String> departments,
            @Min(1) @Max(4) int minYear, @NotNull @Size(max = 500) String documents) {}

    public record Decision(boolean verified, @NotNull @Size(max = 2000) String remark) {}

    public record Apply(@NotNull @Size(max = 10) List<@NotNull @Valid Answer> answers, @NotNull @Size(max = 10) List<@NotNull UUID> files) {}

    public record ApplicantStatus(@NotNull @Pattern(regexp = "Applied|Shortlisted|Selected|Not selected") String status) {}

    public record Resource(UUID id, String title, String category, String description, String link, List<FileResponse> files, LocalDate date) {}

    public record SaveResource(@NotBlank @Size(max = 200) String title, @NotBlank @Size(max = 40) String category, @NotBlank @Size(max = 2000) String description,
            @NotNull @Size(max = 500) @Pattern(regexp = "|https?://\\S+", message = "must be a full link") String link,
            @NotNull @Size(max = 10) List<@NotNull UUID> files) {}

    private LockerDtos() {}
}
