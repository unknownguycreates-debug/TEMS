package org.tems.dto;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;

/** from is "faculty" or "student". link is empty when the message is not about a record. */
public record MessageResponse(UUID id, UUID studentId, String from, String body, Link link, OffsetDateTime date, boolean read, List<FileResponse> files) {
    public record Link(String label, String to) {}
}
