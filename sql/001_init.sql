-- Stanique HSPT backend (applied Dec 20, 2026).
-- Two tables. A learner is a signed-in account; our tables hold a nickname, a test date and
-- session summaries. No email, birthday or school is copied into them.
-- Row level security: a learner can read only their own rows. All writes go through the
-- functions below, so "paid" and "is_coach" can never be set from the browser.

create table if not exists public.sq_learners (
  id uuid primary key references auth.users(id) on delete cascade,
  nick text not null check (char_length(nick) between 1 and 20),
  test_date date,
  paid boolean not null default false,
  is_coach boolean not null default false,
  created_at timestamptz not null default now(),
  last_seen timestamptz not null default now()
);

create table if not exists public.sq_results (
  id bigint generated always as identity primary key,
  learner uuid not null references public.sq_learners(id) on delete cascade,
  session_id text not null check (char_length(session_id) between 1 and 160),
  day date not null,
  at timestamptz not null default now(),
  kind text not null check (char_length(kind) between 1 and 40),
  n int not null check (n between 1 and 400),
  correct int not null check (correct between 0 and 400),
  unanswered int not null default 0 check (unanswered between 0 and 400),
  seconds_used int not null check (seconds_used between 0 and 20000),
  seconds_allowed int not null check (seconds_allowed between 1 and 20000),
  by_section jsonb not null default '{}',
  by_type jsonb not null default '{}',
  created_at timestamptz not null default now(),
  unique (learner, session_id)
);
create index if not exists sq_results_day on public.sq_results (day, learner);

alter table public.sq_learners enable row level security;
alter table public.sq_results enable row level security;

drop policy if exists sq_learners_own on public.sq_learners;
create policy sq_learners_own on public.sq_learners for select to authenticated using (id = (select auth.uid()));
drop policy if exists sq_results_own on public.sq_results;
create policy sq_results_own on public.sq_results for select to authenticated using (learner = (select auth.uid()));

revoke all on public.sq_learners, public.sq_results from anon, authenticated;
grant select on public.sq_learners, public.sq_results to authenticated;

-- One summary, as the site stores it, back out of a row.
create or replace function public.sq_summary(r public.sq_results) returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object('id', r.session_id, 'day', to_char(r.day, 'YYYY-MM-DD'), 'at', r.at, 'kind', r.kind, 'n', r.n, 'correct', r.correct,
    'unanswered', r.unanswered, 'secondsUsed', r.seconds_used, 'secondsAllowed', r.seconds_allowed, 'bySection', r.by_section, 'byType', r.by_type)
$$;

-- Called once after sign-in. Creates the learner the first time (with the name and date from
-- the device), then returns the account's profile and every saved session.
create or replace function public.sq_hello(p_nick text, p_test_date date)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := auth.uid(); v_l public.sq_learners;
begin
  if v_uid is null then raise exception 'not signed in'; end if;
  insert into public.sq_learners (id, nick, test_date)
    values (v_uid, left(coalesce(nullif(trim(p_nick), ''), 'Student'), 20), p_test_date)
    on conflict (id) do update set last_seen = now()
    returning * into v_l;
  return jsonb_build_object('nick', v_l.nick, 'testDate', to_char(v_l.test_date, 'YYYY-MM-DD'), 'paid', v_l.paid, 'coach', v_l.is_coach,
    'sessions', coalesce((select jsonb_agg(public.sq_summary(r) order by r.at) from public.sq_results r where r.learner = v_uid), '[]'::jsonb));
end $$;

-- Name or test date changed in Settings.
create or replace function public.sq_profile(p_nick text, p_test_date date)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  update public.sq_learners set nick = left(coalesce(nullif(trim(p_nick), ''), nick), 20), test_date = coalesce(p_test_date, test_date), last_seen = now()
    where id = auth.uid();
end $$;

-- Save one or more finished sessions. Repeats are ignored, so it is safe to send the same one twice.
create or replace function public.sq_log(p_summaries jsonb)
returns int language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := auth.uid(); v_n int;
begin
  if v_uid is null then raise exception 'not signed in'; end if;
  if jsonb_typeof(p_summaries) <> 'array' or jsonb_array_length(p_summaries) > 500 or pg_column_size(p_summaries) > 2000000 then raise exception 'bad payload'; end if;
  if not exists (select 1 from public.sq_learners where id = v_uid) then raise exception 'no learner'; end if;
  insert into public.sq_results (learner, session_id, day, at, kind, n, correct, unanswered, seconds_used, seconds_allowed, by_section, by_type)
    select v_uid, left(s->>'id', 160), (s->>'day')::date, coalesce((s->>'at')::timestamptz, now()), left(s->>'kind', 40), (s->>'n')::int, (s->>'correct')::int,
           coalesce((s->>'unanswered')::int, 0), round((s->>'secondsUsed')::numeric)::int, round((s->>'secondsAllowed')::numeric)::int,
           coalesce(s->'bySection', '{}'::jsonb), coalesce(s->'byType', '{}'::jsonb)
    from jsonb_array_elements(p_summaries) s
    where pg_column_size(s) < 20000
    on conflict (learner, session_id) do nothing;
  get diagnostics v_n = row_count;
  update public.sq_learners set last_seen = now() where id = v_uid;
  return v_n;
end $$;

-- Coach view: every learner, and one line per learner per day for the last 30 days.
-- Returns nothing unless the caller's row has is_coach = true (set by hand in the database).
create or replace function public.sq_coach()
returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.sq_learners where id = auth.uid() and is_coach) then raise exception 'not a coach'; end if;
  return jsonb_build_object(
    'learners', coalesce((select jsonb_agg(jsonb_build_object('id', l.id, 'nick', l.nick, 'testDate', to_char(l.test_date, 'YYYY-MM-DD'), 'paid', l.paid,
        'joined', to_char(l.created_at at time zone 'America/Los_Angeles', 'YYYY-MM-DD'), 'lastSeen', l.last_seen) order by l.nick) from public.sq_learners l), '[]'::jsonb),
    'days', coalesce((select jsonb_agg(d order by d->>'day' desc, d->>'nick') from (
        select jsonb_build_object('id', r.learner, 'nick', l.nick, 'day', to_char(r.day, 'YYYY-MM-DD'), 'sessions', count(*), 'daily', count(*) filter (where r.kind = 'daily'),
          'n', sum(r.n), 'correct', sum(r.correct), 'minutes', round(sum(r.seconds_used) / 60.0)) d
        from public.sq_results r join public.sq_learners l on l.id = r.learner
        where r.day >= current_date - 30 group by r.learner, l.nick, r.day) x), '[]'::jsonb));
end $$;

revoke all on function public.sq_summary(public.sq_results), public.sq_hello(text, date), public.sq_profile(text, date), public.sq_log(jsonb), public.sq_coach() from public, anon;
grant execute on function public.sq_summary(public.sq_results), public.sq_hello(text, date), public.sq_profile(text, date), public.sq_log(jsonb), public.sq_coach() to authenticated;
