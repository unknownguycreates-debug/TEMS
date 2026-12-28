package org.tems.account;

import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Component;

/** Gives the sample accounts on your own computer a known password. Absent in every other profile. */
@Component
@Profile("local")
public class LocalPasswords {
    private final AccountService accounts;

    LocalPasswords(AccountService accounts) {
        this.accounts = accounts;
    }

    public void set(User user, String password) {
        accounts.setPassword(user, password);
    }
}
