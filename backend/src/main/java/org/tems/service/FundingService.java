package org.tems.service;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import java.util.stream.Collectors;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.tems.dao.AuditLogDao;
import org.tems.dto.FundingDtos.Funding;
import org.tems.dto.FundingDtos.Received;
import org.tems.dto.FundingDtos.Save;
import org.tems.dto.FundingDtos.Spend;
import org.tems.dto.FundingDtos.Spending;
import org.tems.exception.ApiException;
import org.tems.service.FileStore.Owner;
import org.tems.service.Viewers.Viewer;

/** Money for the branch. Students see what is posted and whether it is open, never the branch's money. */
@Service
@Transactional
public class FundingService {
    private record Held(String title, String status, BigDecimal received) {}

    private final JdbcClient jdbc;
    private final AuditLogDao audit;

    private final FileStore files;
    private final NotificationService notifications;
    FundingService(JdbcClient jdbc, AuditLogDao audit, NotificationService notifications, FileStore files) {
        this.files = files;
        this.notifications = notifications;
        this.jdbc = jdbc;
        this.audit = audit;
    }

    @Transactional(readOnly = true)
    public List<Funding> all(Viewer viewer) {
        record Row(UUID fundingId, UUID id, LocalDate date, String head, BigDecimal amount) {}
        var spending = jdbc.sql("select funding_id, id, date, head, amount from funding_spending order by date, added").query(Row.class).list()
                .stream().collect(Collectors.groupingBy(Row::fundingId));
        boolean full = viewer.manages();
        var proof = files.attached(Owner.FUNDING);
        var receipts = files.attached(Owner.SPENDING);
        return jdbc.sql("select * from funding order by deadline, title")
                .query((row, n) -> {
                    UUID id = row.getObject("id", UUID.class);
                    UUID owner = row.getObject("owner_id", UUID.class);
                    String status = row.getString("status");
                    return new Funding(id, row.getString("title"), row.getString("provider"), row.getString("type"), row.getBigDecimal("amount"),
                            row.getString("eligibility"), row.getString("link"), row.getObject("deadline", LocalDate.class),
                            full || status.equals("Open") ? status : "Closed", owner == null ? "" : owner.toString(),
                            full ? row.getBigDecimal("received") : BigDecimal.ZERO,
                            full ? proof.getOrDefault(id, List.of()) : List.of(),
                            full ? spending.getOrDefault(id, List.of()).stream()
                                    .map(s -> new Spending(s.id(), s.date(), s.head(), s.amount(), receipts.getOrDefault(s.id(), List.of()))).toList() : List.of());
                }).list();
    }

    public UUID add(Viewer viewer, Save body) {
        UUID id = UUID.randomUUID();
        jdbc.sql("insert into funding (id, title, provider, type, amount, eligibility, link, deadline, owner_id, status) values (?, ?, ?, ?, ?, ?, ?, ?, ?, 'Open')")
                .params(id, body.title().strip(), body.provider().strip(), body.type(), body.amount(), body.eligibility().strip(), body.link(), body.deadline(), body.ownerId()).update();
        audit.add(viewer.userId(), "funding added", body.title());
        notifications.showStudents("New funding posted", body.title().strip() + ", from " + body.provider().strip() + ".", "/funding/" + id);
        return id;
    }

    public void change(Viewer viewer, UUID id, Save body) {
        find(id);
        jdbc.sql("update funding set title = ?, provider = ?, type = ?, amount = ?, eligibility = ?, link = ?, deadline = ?, owner_id = ? where id = ?")
                .params(body.title().strip(), body.provider().strip(), body.type(), body.amount(), body.eligibility().strip(), body.link(), body.deadline(), body.ownerId(), id).update();
        audit.add(viewer.userId(), "funding changed", body.title());
    }

    public void delete(Viewer viewer, UUID id) {
        Held held = find(id);
        jdbc.sql("delete from funding where id = ?").param(id).update();
        audit.add(viewer.userId(), "funding deleted", held.title());
    }

    /** Open, then applied, then approved or rejected. An approved one is closed once money came in. */
    public void status(Viewer viewer, UUID id, String next) {
        Held held = find(id);
        boolean allowed = switch (next) {
            case "Applied" -> held.status().equals("Open");
            case "Approved", "Rejected" -> held.status().equals("Applied");
            case "Closed" -> held.status().equals("Approved") && held.received().signum() > 0;
            default -> false;
        };
        if (!allowed) throw ApiException.invalid("This cannot be marked as " + next.toLowerCase() + " now.");
        jdbc.sql("update funding set status = ? where id = ?").params(next, id).update();
        audit.add(viewer.userId(), "funding " + next.toLowerCase(), held.title());
        if (next.equals("Applied")) notifications.tellManagers("Funding applied for", held.title(), "/funding/" + id);
    }

    public void received(Viewer viewer, UUID id, Received body) {
        Held held = approved(id);
        jdbc.sql("update funding set received = ? where id = ?").params(body.received(), id).update();
        if (body.files() != null) files.attach(Owner.FUNDING, id, viewer.userId(), body.files());
        audit.add(viewer.userId(), "money received recorded", held.title());
    }

    public void spend(Viewer viewer, UUID id, Spend body) {
        Held held = approved(id);
        if (held.received().signum() == 0) throw ApiException.invalid("Record the money received first.");
        UUID entry = UUID.randomUUID();
        jdbc.sql("insert into funding_spending (id, funding_id, date, head, amount) values (?, ?, ?, ?, ?)")
                .params(entry, id, body.date(), body.head().strip(), body.amount()).update();
        files.attach(Owner.SPENDING, entry, viewer.userId(), body.files());
        audit.add(viewer.userId(), "spending recorded", held.title());
    }

    /** Adds or replaces the receipts of an entry, also after the account is closed. */
    public void receipts(Viewer viewer, UUID id, UUID entry, List<UUID> ids) {
        Held held = find(id);
        boolean known = jdbc.sql("select exists (select 1 from funding_spending where id = ? and funding_id = ?)").params(entry, id).query(Boolean.class).single();
        if (!known) throw ApiException.notFound("spending entry");
        files.attach(Owner.SPENDING, entry, viewer.userId(), ids);
        audit.add(viewer.userId(), "receipts changed", held.title());
    }

    public void removeSpending(Viewer viewer, UUID id, UUID entry) {
        Held held = approved(id);
        jdbc.sql("delete from funding_spending where id = ? and funding_id = ?").params(entry, id).update();
        audit.add(viewer.userId(), "spending deleted", held.title());
    }

    private Held approved(UUID id) {
        Held held = find(id);
        if (!held.status().equals("Approved")) throw ApiException.invalid("Money is tracked only while the funding is approved.");
        return held;
    }

    private Held find(UUID id) {
        return jdbc.sql("select title, status, received from funding where id = ? for update").param(id).query(Held.class).optional()
                .orElseThrow(() -> ApiException.notFound("funding record"));
    }
}
