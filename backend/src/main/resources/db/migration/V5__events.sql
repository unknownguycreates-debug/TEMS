-- Event dashboards: a workspace for one approved activity, open to its team until the event is closed.
create table events (
    id          uuid primary key,
    activity_id uuid        not null unique references activities (id) on delete cascade,
    status      varchar(10) not null check (status in ('Open', 'Closed')),
    code        varchar(6)  not null default ''      -- the attendance code, while attendance is open
);
create unique index events_code on events (code) where code <> '';

create table event_team (
    event_id   uuid not null references events (id) on delete cascade,
    student_id uuid not null references students (id),
    primary key (event_id, student_id)
);
create table event_tasks (
    id         uuid primary key,
    event_id   uuid         not null references events (id) on delete cascade,
    title      varchar(200) not null,
    student_id uuid         not null references students (id),
    due        date         not null,
    status     varchar(12)  not null default 'To do' check (status in ('To do', 'In progress', 'Done')),
    added      bigint generated always as identity
);
create table event_updates (
    id       uuid primary key,
    event_id uuid          not null references events (id) on delete cascade,
    user_id  uuid          not null references users (id),
    body     varchar(1000) not null,
    at       timestamptz   not null
);
create table event_files (
    event_id uuid not null references events (id) on delete cascade,
    file_id  uuid not null references files (id),
    primary key (event_id, file_id)
);

-- Saved when an event is closed. Names are copied, so it outlives the dashboard and the activity.
create table event_reports (
    id          uuid primary key,
    activity_id uuid references activities (id) on delete set null,
    title       varchar(200)   not null,
    category    varchar(60)    not null,
    date        date           not null,
    venue       varchar(200)   not null,
    seats       integer        not null,
    closed_on   date           not null,
    team        jsonb          not null,
    members     jsonb          not null,
    tasks       jsonb          not null,
    updates     integer        not null,
    planned     numeric(14, 2) not null,
    spent       numeric(14, 2) not null
);
create table event_report_files (
    report_id uuid not null references event_reports (id) on delete cascade,
    file_id   uuid not null references files (id),
    primary key (report_id, file_id)
);

-- Wrong attendance codes, so nobody can find one by trying.
create table code_tries (
    student_id   uuid primary key references students (id),
    failed       integer not null,
    locked_until timestamptz
);
