package org.tems.service;

import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.tems.dao.AuditLogDao;
import org.tems.dto.CalendarDtos.AcademicDate;
import org.tems.dto.CalendarDtos.Save;
import org.tems.exception.ApiException;
import org.tems.service.Viewers.Viewer;

/** College dates that are not branch activities. */
@Service
@Transactional
public class CalendarService {
    private final JdbcClient jdbc;
    private final AuditLogDao audit;

    CalendarService(JdbcClient jdbc, AuditLogDao audit) {
        this.jdbc = jdbc;
        this.audit = audit;
    }

    @Transactional(readOnly = true)
    public List<AcademicDate> all() {
        return jdbc.sql("select * from academic_dates order by date, title")
                .query((row, n) -> {
                    var end = row.getObject("ends", LocalDate.class);
                    return new AcademicDate(row.getObject("id", UUID.class), row.getString("title"), row.getString("kind"),
                            row.getObject("date", LocalDate.class), end == null ? "" : end.toString());
                }).list();
    }

    public UUID add(Viewer viewer, Save body) {
        UUID id = UUID.randomUUID();
        jdbc.sql("insert into academic_dates (id, title, kind, date, ends) values (?, ?, ?, ?, ?)")
                .params(id, body.title().strip(), body.kind(), body.date(), end(body)).update();
        audit.add(viewer.userId(), "calendar date added", body.title());
        return id;
    }

    public void change(Viewer viewer, UUID id, Save body) {
        if (jdbc.sql("update academic_dates set title = ?, kind = ?, date = ?, ends = ? where id = ?")
                .params(body.title().strip(), body.kind(), body.date(), end(body), id).update() == 0) throw ApiException.notFound("date");
        audit.add(viewer.userId(), "calendar date changed", body.title());
    }

    public void delete(Viewer viewer, UUID id) {
        String title = jdbc.sql("delete from academic_dates where id = ? returning title").param(id).query(String.class).optional()
                .orElseThrow(() -> ApiException.notFound("date"));
        audit.add(viewer.userId(), "calendar date deleted", title);
    }

    private static LocalDate end(Save body) {
        return body.end() != null && body.end().isAfter(body.date()) ? body.end() : null;
    }
}
