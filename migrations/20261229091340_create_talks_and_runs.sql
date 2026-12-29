-- A talk is one team's plan: who speaks, in what order, for how long.
create table public.talks (
  id         uuid primary key default gen_random_uuid(),
  code       text not null unique check (code ~ '^[a-z0-9]{12}$'),
  title      text not null check (char_length(title) between 1 and 80),
  limit_sec  integer not null check (limit_sec between 60 and 7200),
  cap_pct    integer not null default 30 check (cap_pct between 5 and 60),
  sections   jsonb not null check (jsonb_typeof(sections) = 'array'),
  is_sample  boolean not null default false,
  version    integer not null default 1,
  created_at timestamptz not null default now()
);

-- A run is one time through the talk. marks holds the second each section began.
create table public.runs (
  id         uuid primary key default gen_random_uuid(),
  talk_id    uuid not null references public.talks (id) on delete cascade,
  kind       text not null check (kind in ('rehearsal', 'live')),
  speed      integer not null default 1 check (speed in (1, 10)),
  sections   jsonb not null,
  marks      jsonb not null default '[0]'::jsonb,
  started_at timestamptz not null default now(),
  total_sec  numeric,
  -- True once a rehearsal's cuts are in the plan, or the plan has moved on without them.
  settled    boolean not null default false
);

create index talks_created_idx on public.talks (created_at);
create index runs_talk_idx on public.runs (talk_id, started_at desc);
-- One run at a time per talk, whoever taps first.
create unique index runs_one_open_idx on public.runs (talk_id) where total_sec is null;

-- The app has no accounts: the 12-character code in the link is the way in, and only
-- the app's own server reads these tables. Row level security is on with no policies and
-- no grants, so nobody can list talks through the public Data API.
alter table public.talks enable row level security;
alter table public.runs enable row level security;
