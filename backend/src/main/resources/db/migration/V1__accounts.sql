-- Logins. The profile of each person is in students or staff.
create table users (
    id            uuid primary key,
    email         varchar(254) not null,
    password_hash varchar(200),              -- empty until the person has set a password
    role          varchar(20)  not null check (role in ('FACULTY', 'HOD', 'STUDENT')),
    active        boolean      not null default true,
    failed_logins integer      not null default 0,
    locked_until  timestamptz,
    created_at    timestamptz  not null
);
create unique index users_email on users (lower(email));

create table students (
    id         uuid primary key,
    user_id    uuid         not null unique references users (id),
    name       varchar(120) not null,
    enrollment varchar(40)  not null,
    department varchar(80)  not null,
    year       integer      not null check (year between 1 and 4),
    ieee_no    varchar(40)  not null default '',
    joined     date         not null,
    phone      varchar(30)  not null default '',
    about      varchar(2000) not null default '',
    github     varchar(200) not null default '',
    linkedin   varchar(200) not null default ''
);
create unique index students_enrollment on students (lower(enrollment));

create table staff (
    id         uuid primary key,
    user_id    uuid         not null unique references users (id),
    name       varchar(120) not null,
    title      varchar(80)  not null,
    department varchar(80)  not null,
    phone      varchar(30)  not null default '',
    about      varchar(2000) not null default '',
    github     varchar(200) not null default '',
    linkedin   varchar(200) not null default ''
);

-- Links from invite and password emails. Only a fingerprint is kept, so a copy of the database opens no account.
create table login_tokens (
    id         uuid primary key,
    user_id    uuid        not null references users (id),
    token_hash varchar(64) not null unique,
    purpose    varchar(10) not null check (purpose in ('INVITE', 'RESET')),
    created_at timestamptz not null,
    expires_at timestamptz not null,
    used_at    timestamptz
);
create index login_tokens_user on login_tokens (user_id);

-- Emails wait here until they are sent, so none is lost when the mail service is down.
create table email_outbox (
    id           uuid primary key,
    recipient    varchar(254) not null,
    subject      varchar(200) not null,
    body         text         not null,      -- emptied once sent, because it can hold a login link
    status       varchar(10)  not null check (status in ('PENDING', 'SENT', 'FAILED')),
    attempts     integer      not null default 0,
    next_attempt timestamptz  not null,
    created_at   timestamptz  not null,
    sent_at      timestamptz
);
create index email_outbox_waiting on email_outbox (next_attempt) where status = 'PENDING';

create table audit_log (
    id      bigint generated always as identity primary key,
    at      timestamptz  not null,
    user_id uuid,                            -- who did it, or empty when it was the portal itself
    action  varchar(60)  not null,
    subject varchar(200) not null
);

-- Signed-in devices. These two tables are defined by Spring Session.
create table spring_session (
    primary_id            char(36) not null primary key,
    session_id            char(36) not null,
    creation_time         bigint   not null,
    last_access_time      bigint   not null,
    max_inactive_interval int      not null,
    expiry_time           bigint   not null,
    principal_name        varchar(100)
);
create unique index spring_session_ix1 on spring_session (session_id);
create index spring_session_ix2 on spring_session (expiry_time);
create index spring_session_ix3 on spring_session (principal_name);

create table spring_session_attributes (
    session_primary_id char(36)     not null references spring_session (primary_id) on delete cascade,
    attribute_name     varchar(200) not null,
    attribute_bytes    bytea        not null,
    primary key (session_primary_id, attribute_name)
);
