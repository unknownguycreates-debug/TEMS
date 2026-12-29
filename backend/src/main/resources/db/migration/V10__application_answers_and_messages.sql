-- Applications answer questions that fit the kind of opportunity. The statement of an earlier application stays readable.
alter table applications add column answers jsonb not null default '[]';   -- [{"question": "...", "answer": "..."}]
alter table applications alter column statement set default '';

-- What the portal itself writes in a student's conversation with the Faculty Advisor. Typed chat stays in the browser until phase 4.
create table messages (
    id         uuid primary key,
    student_id uuid        not null references students (id) on delete cascade,  -- whose conversation it is in
    sender     varchar(7)  not null check (sender in ('faculty', 'student')),
    body       text        not null,
    link_label text        not null default '',  -- the record it is about, or empty
    link_path  text        not null default '',  -- a page of the website, such as /locker/<id>
    at         timestamptz not null,
    read       boolean     not null default false                                -- by the other side
);
create index messages_student on messages (student_id, at);
