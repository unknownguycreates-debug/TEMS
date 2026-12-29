package org.tems.service;

import java.util.List;
import java.util.Map;

/** What an application is asked for, by the type of opportunity. Keep it the same as frontend/src/lib/applications.ts. */
record ApplicationForm(List<String> questions, String documents) {
    static final String APPLICATION_NUMBER = "Application number";
    static final String PROOF = "Receipt or screenshot of your application";

    private static final ApplicationForm GRANT = new ApplicationForm(
            List.of("Project or activity the grant is for", "What you will spend the money on", "Amount you need (₹)"), "Project proposal or budget");
    private static final Map<String, ApplicationForm> BY_TYPE = Map.of(
            "Grant", GRANT,
            "Scholarship", new ApplicationForm(
                    List.of("Latest CGPA or percentage", "Achievements that support your application", "Other scholarships you receive now"), "Latest marksheet"),
            "Travel grant", new ApplicationForm(
                    List.of("Event you want to attend", "Its dates and place", "Your part in it", "Travel and registration cost (₹)"), "Invitation or acceptance letter"),
            "Competition", new ApplicationForm(List.of("Team name and members", "Your idea in short"), "Idea document"),
            "Call for papers", new ApplicationForm(List.of("Paper title", "Authors", "Abstract"), "Paper or abstract"));

    static ApplicationForm of(String type) {
        return BY_TYPE.getOrDefault(type, GRANT);
    }
}
