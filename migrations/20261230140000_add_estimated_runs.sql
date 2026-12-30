-- An estimated run was worked out from the scripts; nobody has said it out loud yet.
alter table public.runs add column estimated boolean not null default false;
