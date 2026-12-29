-- Achievements, activities, the academic calendar and funding.
create table achievements (
    id          uuid primary key,
    student_id  uuid          not null references students (id),
    type        varchar(40)   not null check (type in ('Award', 'Competition', 'Research Publication', 'Certificate', 'Volunteering')),
    title       varchar(200)  not null,
    issuer      varchar(200)  not null,
    date        date          not null,
    description varchar(2000) not null,
    status      varchar(10)   not null check (status in ('Pending', 'Verified', 'Rejected')),
    remark      varchar(1000) not null default ''
);
create table achievement_files (
    achievement_id uuid not null references achievements (id) on delete cascade,
    file_id        uuid not null references files (id),
    primary key (achievement_id, file_id)
);

create table activities (
    id          uuid primary key,
    title       varchar(200)  not null,
    category    varchar(60)   not null,
    description varchar(4000) not null,
    date        date          not null,
    time        varchar(5)    not null,
    venue       varchar(200)  not null,
    seats       integer       not null check (seats >= 0),
    status      varchar(10)   not null check (status in ('Proposed', 'Returned', 'Approved', 'Completed')),
    proposed_by uuid references students (id),     -- empty when the Faculty Advisor or HOD added it
    remark      varchar(1000) not null default '',
    report      varchar(8000) not null default ''
);
create table activity_conductors (
    activity_id uuid not null references activities (id) on delete cascade,
    student_id  uuid not null references students (id),
    primary key (activity_id, student_id)
);
create table registrations (
    activity_id uuid        not null references activities (id) on delete cascade,
    student_id  uuid        not null references students (id),
    attendance  varchar(10) not null default 'Pending' check (attendance in ('Pending', 'Present', 'Absent')),
    primary key (activity_id, student_id)
);
create table budget_lines (
    id          uuid primary key,
    activity_id uuid          not null references activities (id) on delete cascade,
    head        varchar(200)  not null,
    planned     numeric(12, 2) not null check (planned >= 0),
    actual      numeric(12, 2) not null check (actual >= 0),
    added       bigint generated always as identity
);
create table activity_feedback (
    activity_id uuid          not null references activities (id) on delete cascade,
    student_id  uuid          not null references students (id),
    rating      integer       not null check (rating between 1 and 5),
    comment     varchar(2000) not null,
    primary key (activity_id, student_id)
);
create table activity_files (
    activity_id uuid not null references activities (id) on delete cascade,
    file_id     uuid not null references files (id),
    primary key (activity_id, file_id)
);

create table academic_dates (
    id    uuid primary key,
    title varchar(200) not null,
    kind  varchar(20)  not null check (kind in ('Semester', 'Exam', 'Submission', 'Meeting', 'Holiday')),
    date  date         not null,
    ends  date                                      -- last day, when it runs longer than one day
);

create table funding (
    id          uuid primary key,
    title       varchar(200)   not null,
    provider    varchar(200)   not null,
    type        varchar(40)    not null check (type in ('IEEE Grant', 'Sponsorship', 'Institute Funding')),
    amount      numeric(12, 2) not null check (amount >= 0),
    eligibility varchar(2000)  not null,
    link        varchar(500)   not null,
    deadline    date           not null,
    status      varchar(10)    not null check (status in ('Open', 'Applied', 'Approved', 'Rejected', 'Closed')),
    owner_id    uuid references students (id),
    received    numeric(12, 2) not null default 0 check (received >= 0)
);
create table funding_spending (
    id         uuid primary key,
    funding_id uuid           not null references funding (id) on delete cascade,
    date       date           not null,
    head       varchar(200)   not null,
    amount     numeric(12, 2) not null check (amount >= 0),
    added      bigint generated always as identity
);
