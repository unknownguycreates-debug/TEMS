-- Digital locker: opportunities that are verified before members see them, applications to them, and shared resources.
create table opportunities (
    id           uuid primary key,
    title        varchar(200)  not null,
    provider     varchar(200)  not null,
    type         varchar(40)   not null,
    description  varchar(5000) not null,
    amount       varchar(200)  not null,
    deadline     date,                       -- empty when there is no fixed last date
    link         varchar(500)  not null,
    apply_on     varchar(14)   not null check (apply_on in ('Portal', 'Official site')),
    departments  jsonb         not null,     -- empty means all departments
    min_year     integer       not null check (min_year between 1 and 4),
    documents    varchar(500)  not null,
    status       varchar(10)   not null default 'To verify' check (status in ('To verify', 'Verified', 'Declined', 'Closed')),
    suggested_by uuid references students (id),
    remark       varchar(2000) not null default ''
);
create table applications (
    id             uuid primary key,
    opportunity_id uuid          not null references opportunities (id) on delete cascade,
    student_id     uuid          not null references students (id),
    date           date          not null,
    statement      varchar(5000) not null,
    status         varchar(14)   not null default 'Applied' check (status in ('Applied', 'Shortlisted', 'Selected', 'Not selected')),
    unique (opportunity_id, student_id)
);
create table application_files (
    application_id uuid not null references applications (id) on delete cascade,
    file_id        uuid not null references files (id),
    primary key (application_id, file_id)
);

create table resources (
    id          uuid primary key,
    title       varchar(200)  not null,
    category    varchar(40)   not null,
    description varchar(2000) not null,
    link        varchar(500)  not null,
    date        date          not null
);
create table resource_files (
    resource_id uuid not null references resources (id) on delete cascade,
    file_id     uuid not null references files (id),
    primary key (resource_id, file_id)
);
