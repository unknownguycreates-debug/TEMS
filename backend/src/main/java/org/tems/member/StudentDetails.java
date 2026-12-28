package org.tems.member;

import com.fasterxml.jackson.annotation.JsonUnwrapped;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.LocalDate;

/** The whole member form, which only the Faculty Advisor and HOD fill in. */
record StudentDetails(
        @NotBlank @Size(max = 120) String name,
        @NotBlank @Size(max = 40) String enrollment,
        @NotBlank @Size(max = 80) String department,
        @Min(1) @Max(4) int year,
        @Size(max = 40) String ieeeNo,
        @NotNull LocalDate joined,
        @JsonUnwrapped @NotNull @Valid OwnDetails own) {

    StudentDetails {
        name = OwnDetails.clean(name);
        enrollment = OwnDetails.clean(enrollment);
        department = OwnDetails.clean(department);
        ieeeNo = OwnDetails.clean(ieeeNo);
    }
}
