-- What appears under the bell. One row for each person told.
create table notifications (
    id      uuid primary key,
    user_id uuid        not null references users (id) on delete cascade,
    title   text        not null,
    body    text        not null,
    link    text        not null,        -- a page of the website, such as /activities/<id>
    at      timestamptz not null,
    read    boolean     not null default false
);
create index notifications_user on notifications (user_id, at desc);
