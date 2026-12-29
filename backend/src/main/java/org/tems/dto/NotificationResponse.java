package org.tems.dto;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;

public record NotificationResponse(UUID id, String title, String body, OffsetDateTime date, String link, String audience, List<String> readBy) {}
