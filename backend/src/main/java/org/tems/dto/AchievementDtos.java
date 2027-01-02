package org.tems.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

public final class AchievementDtos {
    public record Achievement(UUID id, UUID studentId, String type, String title, String issuer, LocalDate date, String description,
            List<FileResponse> evidence, String status, String remark) {}

    public record Save(
            @NotNull @Pattern(regexp = "Award|Competition|Research Publication|Certificate|Volunteering") String type,
            @NotBlank @Size(max = 200) String title,
            @NotBlank @Size(max = 200) String issuer,
            @NotNull LocalDate date,
            @NotNull @Size(max = 2000) String description,
            @NotEmpty @Size(max = 10) List<UUID> evidence) {}

    public record Decision(boolean verified, @NotNull @Size(max = 1000) String remark) {}

    public record Archive(@NotBlank @Size(max = 1000) String reason) {}

    private AchievementDtos() {}
}
