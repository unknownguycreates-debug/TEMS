package org.tems.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.List;
import java.util.UUID;

public final class EmailDtos {
    /** post also puts the text in each student's chat, which only the Faculty Advisor may do. */
    public record Compose(@NotEmpty @Size(max = 500) List<@NotNull UUID> studentIds, @NotBlank @Size(max = 200) String subject,
            @NotBlank @Size(max = 20000) String body, boolean post) {}

    private EmailDtos() {}
}
