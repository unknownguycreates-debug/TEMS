-- Files sent in a private chat.
create table message_files (
    message_id uuid not null references messages (id) on delete cascade,
    file_id    uuid not null references files (id),
    primary key (message_id, file_id)
);

create table reminders (
    id         uuid primary key,
    title      text        not null,
    body       text        not null,
    date       date        not null,        -- when it appears under the bell
    audience   text        not null,        -- all, student, faculty, a student id, or activity:<id>
    created_by uuid        not null references users (id),
    created_at timestamptz not null
);

-- Which reminders, including the automatic ones of an activity, each person has read.
create table read_marks (
    user_id uuid not null references users (id) on delete cascade,
    item_id uuid not null,
    primary key (user_id, item_id)
);

alter table email_outbox add column priority smallint not null default 1;   -- 0 for password emails, which go first
alter table email_outbox add column dedupe_key text unique;                 -- stops an automatic email going out twice
alter table email_outbox add column last_error text not null default '';
