package org.tems.dto;

import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

/** A position as the website shows it. An empty holderId and since mean it is vacant. */
public record PositionResponse(UUID id, String name, String summary, List<String> duties, String holderId, String since, List<Term> history) {
    public record Term(UUID studentId, LocalDate since, LocalDate until) {}
}
