-- How many times a day the app asked the model, so a public link can't run up a bill.
create table public.ai_calls (
  day   date primary key,
  calls integer not null default 0
);

-- Like the other tables: only the app's own server reads it.
alter table public.ai_calls enable row level security;
