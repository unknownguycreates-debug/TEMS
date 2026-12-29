package org.tems.service;

import java.security.SecureRandom;
import java.util.Locale;
import java.util.stream.Collectors;
import org.springframework.stereotype.Component;

/** The six character codes of sessions and events. */
@Component
class AttendanceCodes {
    /** Letters and digits that look or sound alike, such as O and 0, are left out because the code is read aloud and typed. */
    private static final String SYMBOLS = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

    private final SecureRandom random = new SecureRandom();

    String next() {
        return random.ints(6, 0, SYMBOLS.length()).mapToObj(i -> String.valueOf(SYMBOLS.charAt(i))).collect(Collectors.joining());
    }

    /** What someone typed, without spaces and in capitals. */
    static String clean(String text) {
        return text.replaceAll("\\s", "").toUpperCase(Locale.ROOT);
    }
}
