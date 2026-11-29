-- Overload schema. Run once in Supabase > SQL Editor.
-- Single-user app with no sign-in: the browser talks to these two tables with the
-- publishable (anon) key, so the policies below let that key read and write them.
-- Anyone who has the app's URL can therefore read and change this data.

create table if not exists sessions (
  id text primary key,
  day int not null,                 -- 0-4, index into the five-day split
  started_at bigint not null,       -- ms since epoch
  completed_at bigint,              -- null while in progress
  sets jsonb not null default '{}', -- { exerciseId: [ { w, r } | null, ... ] }
  updated_at timestamptz not null default now()
);

create table if not exists nutrition (
  date date primary key,
  cal_in int,
  cal_out int,
  protein int,
  im8 boolean not null default false,
  creatine boolean not null default false,
  updated_at timestamptz not null default now()
);

alter table sessions enable row level security;
alter table nutrition enable row level security;

create policy "app reads and writes sessions" on sessions for all to anon using (true) with check (true);
create policy "app reads and writes nutrition" on nutrition for all to anon using (true) with check (true);
