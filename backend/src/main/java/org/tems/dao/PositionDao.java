package org.tems.dao;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import java.util.stream.Collectors;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;
import org.tems.dto.PositionResponse;
import org.tems.dto.PositionResponse.Term;

@Repository
public class PositionDao {
    public record Held(UUID id, String name, UUID holderId, LocalDate since) {}

    private final JdbcClient jdbc;

    PositionDao(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    /** Every position with its earlier holders, latest first. */
    public List<PositionResponse> all() {
        record Past(UUID positionId, UUID studentId, LocalDate since, LocalDate until) {}
        var history = jdbc.sql("select position_id, student_id, since, until from position_history order by until desc, id desc").query(Past.class).list()
                .stream().collect(Collectors.groupingBy(Past::positionId));
        return jdbc.sql("select id, name, summary, duties, holder_id, since from positions order by sort_order")
                .query((row, n) -> {
                    UUID id = row.getObject("id", UUID.class);
                    var holder = row.getObject("holder_id", UUID.class);
                    var since = row.getObject("since", LocalDate.class);
                    return new PositionResponse(id, row.getString("name"), row.getString("summary"), row.getString("duties").lines().toList(),
                            holder == null ? "" : holder.toString(), since == null ? "" : since.toString(),
                            history.getOrDefault(id, List.of()).stream().map(p -> new Term(p.studentId(), p.since(), p.until())).toList());
                }).list();
    }

    /** Locks every position, so two changes made at the same moment happen one after the other. */
    public List<Held> lockAll() {
        return jdbc.sql("select id, name, holder_id, since from positions order by sort_order for update").query(Held.class).list();
    }

    /** Ends the current term and keeps it in the history. */
    public void vacate(Held position, LocalDate until) {
        jdbc.sql("insert into position_history (position_id, student_id, since, until) values (?, ?, ?, ?)")
                .params(position.id(), position.holderId(), position.since(), until).update();
        jdbc.sql("update positions set holder_id = null, since = null where id = ?").param(position.id()).update();
    }

    public void assign(UUID positionId, UUID studentId, LocalDate since) {
        jdbc.sql("update positions set holder_id = ?, since = ? where id = ?").params(studentId, since, positionId).update();
    }

    public Optional<String> holderName(UUID positionId) {
        return jdbc.sql("select s.name from positions p join students s on s.id = p.holder_id where p.id = ?").param(positionId).query(String.class).optional();
    }
}
