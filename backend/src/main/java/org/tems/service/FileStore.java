package org.tems.service;

import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Clock;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.TimeUnit;
import java.util.stream.Collectors;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.tems.config.TemsProperties;
import org.tems.dto.FileResponse;
import org.tems.exception.ApiException;
import org.tems.service.Viewers.Viewer;

/** Keeps the content of files on disk and their details in the database. Call it inside a transaction. */
@Component
public class FileStore {
    private static final UUID NOBODY = new UUID(0, 0);

    private final JdbcClient jdbc;
    private final Clock clock;
    private final Path folder;

    FileStore(JdbcClient jdbc, Clock clock, TemsProperties settings) throws IOException {
        this.jdbc = jdbc;
        this.clock = clock;
        this.folder = Files.createDirectories(Path.of(settings.filesDir()));
    }

    public UUID save(UUID by, String name, String type, byte[] content) {
        UUID id = UUID.randomUUID();
        try {
            Files.write(folder.resolve(id.toString()), content);
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
        jdbc.sql("insert into files (id, name, type, size, uploaded_by, created_at) values (?, ?, ?, ?, ?, ?)")
                .params(id, name, type, content.length, by, OffsetDateTime.now(clock)).update();
        // A change that is undone must not leave its file behind.
        afterTransaction(id, TransactionSynchronization.STATUS_ROLLED_BACK);
        return id;
    }

    public void delete(UUID id) {
        jdbc.sql("delete from files where id = ?").param(id).update();
        afterTransaction(id, TransactionSynchronization.STATUS_COMMITTED);
    }

    public static final String PDF = "application/pdf";

    /** The tables that attach files to a record. */
    public enum Owner {
        ACHIEVEMENT("achievement_files", "achievement_id", true), FUNDING("funding_files", "funding_id", true),
        SPENDING("spending_files", "spending_id", true), BUDGET_LINE("budget_line_files", "line_id", true), ACTIVITY("activity_files", "activity_id"),
        EVENT("event_files", "event_id"), EVENT_REPORT("event_report_files", "report_id"),
        TASK("task_proof_files", "task_id"),
        APPLICATION("application_files", "application_id"), RESOURCE("resource_files", "resource_id"),
        MESSAGE("message_files", "message_id");

        private final String table;
        private final String column;
        /** Only a PDF, JPG or PNG of a limited size counts as proof here. */
        private final boolean proof;

        Owner(String table, String column) {
            this(table, column, false);
        }

        Owner(String table, String column, boolean proof) {
            this.table = table;
            this.column = column;
            this.proof = proof;
        }
    }

    /** Makes these the files of a record. Only files already on it, or uploaded by this person, can be attached. */
    public void attach(Owner owner, UUID recordId, UUID by, List<UUID> ids) {
        var earlier = jdbc.sql("select file_id from " + owner.table + " where " + owner.column + " = ?").param(recordId).query(UUID.class).list();
        for (UUID id : ids) {
            if (earlier.contains(id)) continue;
            boolean own = jdbc.sql("select exists (select 1 from files where id = ? and uploaded_by = ?)").params(id, by).query(Boolean.class).single();
            if (!own) throw ApiException.invalid("Attach the file again.");
            if (owner.proof) checkProof(id);
        }
        jdbc.sql("delete from " + owner.table + " where " + owner.column + " = ?").param(recordId).update();
        ids.stream().distinct().forEach(id -> jdbc.sql("insert into " + owner.table + " values (?, ?)").params(recordId, id).update());
    }

    private static final long MAX_PROOF = 10 * 1024 * 1024;
    private static final Map<String, String> PROOF_ENDINGS = Map.of(PDF, "pdf", "image/jpeg", "jpe?g", "image/png", "png");

    /** The type comes from the content, so a renamed file is refused too. Files attached before this rule stay. */
    private void checkProof(UUID id) {
        var file = jdbc.sql("select id, name, size, type from files where id = ?").param(id).query(FileResponse.class).single();
        String ending = PROOF_ENDINGS.get(file.type());
        if (ending == null || !file.name().toLowerCase(Locale.ROOT).matches("(?s).*\\." + ending)) {
            throw ApiException.invalid(file.name() + " is not a PDF, JPG or PNG file.");
        }
        if (file.size() > MAX_PROOF) throw ApiException.invalid(file.name() + " is larger than 10 MB.");
    }

    /** The files of every record of one kind. */
    public Map<UUID, List<FileResponse>> attached(Owner owner) {
        record Row(UUID recordId, UUID id, String name, long size, String type) {}
        return jdbc.sql("select a." + owner.column + " as record_id, f.id, f.name, f.size, f.type from " + owner.table + " a join files f on f.id = a.file_id order by f.created_at")
                .query(Row.class).list().stream()
                .collect(Collectors.groupingBy(Row::recordId, Collectors.mapping(r -> new FileResponse(r.id(), r.name(), r.size(), r.type()), Collectors.toList())));
    }

    /** A file, if this person may open it: their own upload, a profile photo, a report, evidence they may check, proof of a task, or a paper of their event. */
    public FileResponse open(UUID id, Viewer viewer) {
        var file = jdbc.sql("""
                select f.id, f.name, f.size, f.type from files f where f.id = :id and (
                    f.uploaded_by = :user
                    or exists (select 1 from students s where s.photo_id = f.id)
                    or exists (select 1 from staff s where s.photo_id = f.id)
                    or exists (select 1 from activity_files a where a.file_id = f.id)
                    or exists (select 1 from achievement_files e join achievements a on a.id = e.achievement_id
                               where e.file_id = f.id and (:manages or a.student_id = :student))
                    or exists (select 1 from task_proof_files p join tasks k on k.id = p.task_id
                               where p.file_id = f.id and (:manages or k.student_id = :student))
                    or exists (select 1 from resource_files r where r.file_id = f.id)
                    or exists (select 1 from message_files c join messages m on m.id = c.message_id
                               where c.file_id = f.id and (:advisor or m.student_id = :student))
                    or exists (select 1 from application_files p join applications q on q.id = p.application_id
                               where p.file_id = f.id and (:manages or q.student_id = :student))
                    or exists (select 1 from event_files x join events e on e.id = x.event_id
                               where x.file_id = f.id and (:manages or (e.status = 'Open' and exists
                                   (select 1 from event_team t where t.event_id = e.id and t.student_id = :student))))
                    or (:manages and (exists (select 1 from event_report_files r where r.file_id = f.id)
                        or exists (select 1 from funding_files r where r.file_id = f.id)
                        or exists (select 1 from spending_files r where r.file_id = f.id)
                        or exists (select 1 from budget_line_files r where r.file_id = f.id))))
                """)
                .param("id", id).param("user", viewer.userId()).param("manages", viewer.manages()).param("advisor", viewer.advisor())
                .param("student", viewer.studentId() == null ? NOBODY : viewer.studentId())
                .query(FileResponse.class).optional();
        return file.filter(f -> Files.exists(path(f.id()))).orElseThrow(() -> ApiException.notFound("file"));
    }

    /** Keeps an upload. A type the browser shows on screen is believed only when the content matches it. */
    @Transactional
    public FileResponse upload(UUID by, String name, byte[] content) {
        if (content.length == 0) throw ApiException.invalid("This file is empty.");
        String clean = name == null ? "file" : name.replaceAll("[\\p{Cntrl}/\\\\]", "_");
        if (clean.length() > 200) clean = clean.substring(clean.length() - 200);
        String type = typeOf(content);
        return new FileResponse(save(by, clean, type, content), clean, content.length, type);
    }

    private static String typeOf(byte[] c) {
        String start = new String(c, 0, Math.min(c.length, 12), StandardCharsets.ISO_8859_1);
        if (start.startsWith("%PDF-")) return PDF;
        if (start.startsWith("\u0089PNG")) return "image/png";
        if (start.startsWith("\u00ff\u00d8\u00ff")) return "image/jpeg";
        if (start.startsWith("GIF8")) return "image/gif";
        if (start.startsWith("RIFF") && start.endsWith("WEBP")) return "image/webp";
        return "application/octet-stream";
    }

    /** Uploads that were never attached, or whose record is gone, are removed after a day. */
    @Scheduled(fixedDelay = 6, timeUnit = TimeUnit.HOURS)
    @Transactional
    void removeLeftovers() {
        jdbc.sql("""
                select id from files f where f.created_at < ?
                    and not exists (select 1 from students s where s.photo_id = f.id)
                    and not exists (select 1 from staff s where s.photo_id = f.id)
                    and not exists (select 1 from activity_files a where a.file_id = f.id)
                    and not exists (select 1 from achievement_files a where a.file_id = f.id)
                    and not exists (select 1 from event_files a where a.file_id = f.id)
                    and not exists (select 1 from event_report_files a where a.file_id = f.id)
                    and not exists (select 1 from task_proof_files a where a.file_id = f.id)
                    and not exists (select 1 from application_files a where a.file_id = f.id)
                    and not exists (select 1 from resource_files a where a.file_id = f.id)
                    and not exists (select 1 from message_files a where a.file_id = f.id)
                    and not exists (select 1 from funding_files a where a.file_id = f.id)
                    and not exists (select 1 from spending_files a where a.file_id = f.id)
                    and not exists (select 1 from budget_line_files a where a.file_id = f.id)
                """).param(OffsetDateTime.now(clock).minusDays(1)).query(UUID.class).list().forEach(this::delete);
    }

    public Path path(UUID id) {
        return folder.resolve(id.toString());
    }

    private void afterTransaction(UUID id, int when) {
        TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
            @Override
            public void afterCompletion(int status) {
                if (status != when) return;
                try {
                    Files.deleteIfExists(path(id));
                } catch (IOException e) {
                    throw new UncheckedIOException(e);
                }
            }
        });
    }
}
