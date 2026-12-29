package org.tems.dto;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

public final class FundingDtos {
    public record Spending(UUID id, LocalDate date, String head, BigDecimal amount) {}

    public record Funding(UUID id, String title, String provider, String type, BigDecimal amount, String eligibility, String link, LocalDate deadline,
            String status, String ownerId, BigDecimal received, List<Spending> spending) {}

    public record Save(
            @NotBlank @Size(max = 200) String title,
            @NotBlank @Size(max = 200) String provider,
            @NotNull @Pattern(regexp = "IEEE Grant|Sponsorship|Institute Funding") String type,
            @NotNull @DecimalMin("0") @Digits(integer = 10, fraction = 2) BigDecimal amount,
            @NotBlank @Size(max = 2000) String eligibility,
            @NotNull @Size(max = 500) @Pattern(regexp = "|https?://\\S+", message = "must be a full link") String link,
            @NotNull LocalDate deadline,
            UUID ownerId) {}

    public record Status(@NotNull @Pattern(regexp = "Applied|Approved|Rejected|Closed") String status) {}

    public record Received(@NotNull @DecimalMin("0") @Digits(integer = 10, fraction = 2) BigDecimal received) {}

    public record Spend(
            @NotBlank @Size(max = 200) String head,
            @NotNull @DecimalMin("0") @Digits(integer = 10, fraction = 2) BigDecimal amount,
            @NotNull LocalDate date) {}

    private FundingDtos() {}
}
