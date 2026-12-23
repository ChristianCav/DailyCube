begin;

create table public.sessions (
  owner uuid not null default auth.uid() references auth.users(id) on delete cascade,
  id uuid not null,
  name text not null check (length(trim(name)) between 1 and 60),
  created_at timestamptz not null default now(),
  primary key (owner, id)
);

create table public.solves (
  owner uuid not null default auth.uid(),
  id uuid not null,
  session_id uuid not null,
  ms integer not null check (ms >= 0),
  date timestamptz not null,
  scramble text not null check (length(scramble) between 1 and 512),
  penalty text not null check (penalty in ('OK', '+2', 'DNF')),
  primary key (owner, id),
  foreign key (owner, session_id) references public.sessions(owner, id) on delete cascade
);
create index solves_by_session on public.solves(owner, session_id, date desc, id);

alter table public.sessions enable row level security;
alter table public.solves enable row level security;
revoke all on public.sessions, public.solves from public, anon, authenticated;
grant select, insert, update(name) on public.sessions to authenticated;
grant select, insert, update(ms, penalty), delete on public.solves to authenticated;

create policy own_sessions on public.sessions for all to authenticated
  using (owner = (select auth.uid())) with check (owner = (select auth.uid()));
create policy own_solves on public.solves for all to authenticated
  using (owner = (select auth.uid())) with check (owner = (select auth.uid()));
commit;
