package org.tems.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.util.List;
import java.util.UUID;

/** link.to must be a page of the portal, so a message can never lead somewhere else. */
public record SendMessage(@NotNull @Size(max = 1000) String body, @NotNull @Size(max = 10) List<@NotNull UUID> files, @Valid Link link) {
    public record Link(@NotBlank @Size(max = 200) String label, @NotNull @Size(max = 200) @Pattern(regexp = "/[a-z][A-Za-z0-9/#-]*") String to) {}
}
