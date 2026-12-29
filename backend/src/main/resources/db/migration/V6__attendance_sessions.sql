-- Attendance sessions, such as weekly meetings. They are not tied to an activity.
create table attendance_sessions (
    id         uuid primary key,
    title      varchar(200) not null,
    date       date         not null,
    started_at timestamptz  not null,
    code       varchar(6)   not null default ''      -- empty once the session has ended
);
create unique index attendance_sessions_code on attendance_sessions (code) where code <> '';

create table attendance_marks (
    session_id uuid        not null references attendance_sessions (id) on delete cascade,
    student_id uuid        not null references students (id),
    status     varchar(10) not null default 'Pending' check (status in ('Pending', 'Present', 'Absent')),
    primary key (session_id, student_id)
);
