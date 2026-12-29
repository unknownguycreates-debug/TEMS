package org.tems.dto;

import jakarta.validation.constraints.NotNull;
import java.time.LocalDate;
import java.util.UUID;

/** The position one member gets from this date. No positionId means they hold none. */
public record PositionRequest(UUID positionId, @NotNull LocalDate since) {}
