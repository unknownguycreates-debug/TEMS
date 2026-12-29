package org.tems.dto;

import java.util.UUID;

public record FileResponse(UUID id, String name, long size, String type) {}
