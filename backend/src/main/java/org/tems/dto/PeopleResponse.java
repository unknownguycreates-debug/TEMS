package org.tems.dto;

import java.util.List;

public record PeopleResponse(List<StaffResponse> staff, List<StudentResponse> students) {}
