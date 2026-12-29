-- Sprints, the tasks in them, and the proof a student uploads for a task.
create table sprints (
    id         uuid primary key,
    name       varchar(200)  not null,
    goal       varchar(2000) not null,
    start_date date          not null,
    end_date   date          not null
);
create table tasks (
    id           uuid primary key,
    sprint_id    uuid          not null references sprints (id) on delete cascade,
    student_id   uuid          not null references students (id),
    title        varchar(200)  not null,
    description  varchar(5000) not null,
    proof_needed varchar(1000) not null,
    due          date          not null,
    priority     varchar(6)    not null check (priority in ('High', 'Medium', 'Low')),
    points       integer       not null check (points between 1 and 100),
    status       varchar(12)   not null default 'To do' check (status in ('To do', 'In progress', 'In review', 'Done')),
    remark       varchar(2000) not null default '',   -- why the proof was sent back
    done_on      date
);
create index tasks_student on tasks (student_id);

create table task_proofs (
    task_id uuid primary key references tasks (id) on delete cascade,
    link    varchar(500)  not null,
    note    varchar(2000) not null,
    date    date          not null
);
create table task_proof_files (
    task_id uuid not null references task_proofs (task_id) on delete cascade,
    file_id uuid not null references files (id),
    primary key (task_id, file_id)
);
