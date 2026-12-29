package org.tems.service;

import java.util.Optional;
import java.util.UUID;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.tems.dao.AuditLogDao;
import org.tems.dao.EmailOutboxDao;
import org.tems.dto.EmailDtos.Compose;
import org.tems.exception.ApiException;
import org.tems.service.Viewers.Viewer;

/** An email that the Faculty Advisor or HOD has read and sends from the portal, such as calendar dates. */
@Service
@Transactional
public class ComposeService {
    private final JdbcClient jdbc;
    private final EmailOutboxDao outbox;
    private final MessageService messages;
    private final AuditLogDao audit;

    ComposeService(JdbcClient jdbc, EmailOutboxDao outbox, MessageService messages, AuditLogDao audit) {
        this.jdbc = jdbc;
        this.outbox = outbox;
        this.messages = messages;
        this.audit = audit;
    }

    /** Returns how many members it goes to. Each gets their own copy, so nobody sees the others' addresses. */
    public int send(Viewer viewer, Compose mail) {
        if (mail.post() && !viewer.advisor()) throw ApiException.forbidden("Only the Faculty Advisor writes in private chats.");
        int sent = 0;
        for (UUID student : mail.studentIds().stream().distinct().toList()) {
            Optional<String> email = jdbc.sql("select u.email from students s join users u on u.id = s.user_id where s.id = ? and u.active")
                    .param(student).query(String.class).optional();
            if (email.isEmpty()) continue;
            outbox.add(email.get(), mail.subject().strip(), mail.body().strip() + "\n");
            if (mail.post()) messages.tell(student, mail.body().strip(), null);
            sent++;
        }
        if (sent == 0) throw ApiException.invalid("None of these members can receive email. Their logins are switched off.");
        audit.add(viewer.userId(), "email sent to " + sent + (sent == 1 ? " member" : " members"), mail.subject().strip());
        return sent;
    }
}
