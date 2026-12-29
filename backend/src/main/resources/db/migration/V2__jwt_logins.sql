-- Logins are now JSON Web Tokens kept by the browser, so the server stores no sessions.
drop table spring_session_attributes;
drop table spring_session;

-- Every token carries this number. Raising it ends all of the person's logins at once.
alter table users add column token_version integer not null default 0;

-- Tokens that were signed out before they expired.
create table revoked_tokens (
    id         uuid primary key,
    expires_at timestamptz not null
);
