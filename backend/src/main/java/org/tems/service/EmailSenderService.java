package org.tems.service;

import java.time.ZoneId;
import org.springframework.beans.factory.annotation.Value;
import java.time.Clock;
import java.time.OffsetDateTime;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.mail.MailException;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.tems.config.TemsProperties;
import org.tems.dao.EmailOutboxDao;
import org.tems.dao.EmailOutboxDao.Waiting;

/** Sends waiting emails one by one. A failed one is tried again after 1, 2, 4... minutes, and given up after 8 tries. */
@Service
@ConditionalOnProperty("tems.send-emails")
public class EmailSenderService {
    private static final Logger log = LoggerFactory.getLogger(EmailSenderService.class);
    private static final int MAX_ATTEMPTS = 8;

    private final EmailOutboxDao outbox;
    private final JavaMailSender mail;
    private final TemsProperties settings;
    private final Clock clock;
    private final int dailyLimit;

    EmailSenderService(EmailOutboxDao outbox, JavaMailSender mail, TemsProperties settings, Clock clock,
            @Value("${tems.daily-email-limit:450}") int dailyLimit) {
        this.dailyLimit = dailyLimit;
        this.outbox = outbox;
        this.mail = mail;
        this.settings = settings;
        this.clock = clock;
    }

    @Scheduled(fixedDelay = 3000)
    void sendWaiting() {
        var dayStart = clock.instant().atZone(ZoneId.of(settings.zone())).toLocalDate().atStartOfDay(ZoneId.of(settings.zone())).toOffsetDateTime();
        outbox.findWaiting(dailyLimit, dayStart).forEach(this::send);
    }

    private void send(Waiting email) {
        var message = new SimpleMailMessage();
        message.setFrom(settings.mailFrom());
        message.setTo(email.recipient());
        message.setSubject(email.subject());
        message.setText(email.body());
        var now = OffsetDateTime.now(clock);
        try {
            mail.send(message);
            outbox.markSent(email.id(), now);
        } catch (MailException e) {
            boolean giveUp = email.attempts() + 1 >= MAX_ATTEMPTS;
            log.warn("Email {} was not sent, try {}{}: {}", email.id(), email.attempts() + 1, giveUp ? ", giving up" : "", e.getMessage());
            outbox.markFailed(email.id(), giveUp, now.plusMinutes(1L << email.attempts()), String.valueOf(e.getMessage()));
        }
    }
}
