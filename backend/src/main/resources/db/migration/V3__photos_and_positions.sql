-- Uploaded files. The content is on disk, in the folder set by tems.files-dir, under the id.
create table files (
    id          uuid primary key,
    name        varchar(200) not null,
    type        varchar(100) not null,
    size        bigint       not null,
    uploaded_by uuid         not null references users (id),
    created_at  timestamptz  not null
);

alter table students add column photo_id uuid references files (id);
alter table staff add column photo_id uuid references files (id);

-- Committee positions. A member holds at most one.
create table positions (
    id         uuid primary key,
    name       varchar(80)  not null unique,
    summary    varchar(300) not null,
    duties     text         not null,          -- one duty on each line
    sort_order integer      not null,
    holder_id  uuid unique references students (id),
    since      date,
    check ((holder_id is null) = (since is null))
);

create table position_history (
    id          bigint generated always as identity primary key,
    position_id uuid not null references positions (id),
    student_id  uuid not null references students (id),
    since       date not null,
    until       date not null
);

insert into positions (id, name, summary, duties, sort_order) values
    (gen_random_uuid(), 'Chairperson', 'Leads the student branch and coordinates its work.', E'Prepare the annual activity plan\nCoordinate the committee and review progress\nRepresent the branch in department meetings', 1),
    (gen_random_uuid(), 'Vice-Chair', 'Supports the Chairperson and runs partnerships.', E'Lead activities when the Chairperson is away\nFind grants and sponsors\nInvite speakers and experts', 2),
    (gen_random_uuid(), 'Secretary', 'Keeps the branch organised and on record.', E'Record attendance at every activity\nWrite activity reports\nKeep the academic calendar up to date', 3),
    (gen_random_uuid(), 'Treasurer', 'Plans budgets and accounts for spending.', E'Prepare activity budgets\nRecord money received and spent\nReport on how grants were used', 4),
    (gen_random_uuid(), 'Webmaster', 'Keeps members informed.', E'Send reminders before activities and deadlines\nCollect photographs from each activity\nHelp members complete their profiles', 5);
