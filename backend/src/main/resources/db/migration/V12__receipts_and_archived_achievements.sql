-- Bills, receipts and payment confirmations. Only the Faculty Advisor and HOD can open them.
create table funding_files (                       -- proof of the money that came in
    funding_id uuid not null references funding (id) on delete cascade,
    file_id    uuid not null references files (id),
    primary key (funding_id, file_id)
);
create table spending_files (
    spending_id uuid not null references funding_spending (id) on delete cascade,
    file_id     uuid not null references files (id),
    primary key (spending_id, file_id)
);
create table budget_line_files (
    line_id uuid not null references budget_lines (id) on delete cascade,
    file_id uuid not null references files (id),
    primary key (line_id, file_id)
);

-- A verified achievement that turns out to be wrong is archived, never deleted.
alter table achievements drop constraint achievements_status_check;
alter table achievements add constraint achievements_status_check check (status in ('Pending', 'Verified', 'Rejected', 'Archived'));
