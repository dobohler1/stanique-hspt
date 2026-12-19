-- Stanique HSPT backend. NOT APPLIED YET: run only after Dorian approves.
-- Two tables, closed to the public; the site writes through one function.
-- A learner is identified by a random id generated in the browser. No names beyond a nickname, no email, no birthday.

create table if not exists sq_learners (
  id uuid primary key,
  nick text not null check (char_length(nick) between 1 and 20),
  group_code text check (group_code is null or char_length(group_code) <= 24),
  paid boolean not null default false,
  created_at timestamptz not null default now(),
  last_seen timestamptz not null default now()
);

create table if not exists sq_results (
  id bigint generated always as identity primary key,
  learner uuid not null references sq_learners(id) on delete cascade,
  session_id text not null check (char_length(session_id) <= 120),
  day date not null,
  kind text not null check (char_length(kind) <= 24),
  n int not null check (n between 1 and 400),
  correct int not null check (correct between 0 and 400),
  unanswered int not null default 0,
  seconds_used int not null,
  seconds_allowed int not null,
  by_section jsonb not null default '{}',
  by_type jsonb not null default '{}',
  created_at timestamptz not null default now(),
  unique (learner, session_id)
);
create index if not exists sq_results_day on sq_results (day, learner);

alter table sq_learners enable row level security;
alter table sq_results enable row level security;
-- no policies: nothing is readable or writable directly with the public key

create or replace function sq_log(p_learner uuid, p_nick text, p_group text, p_summary jsonb)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_paid boolean;
begin
  if pg_column_size(p_summary) > 20000 then raise exception 'summary too large'; end if;
  insert into sq_learners (id, nick, group_code) values (p_learner, left(coalesce(nullif(trim(p_nick), ''), 'student'), 20), left(p_group, 24))
    on conflict (id) do update set nick = excluded.nick, group_code = coalesce(excluded.group_code, sq_learners.group_code), last_seen = now();
  insert into sq_results (learner, session_id, day, kind, n, correct, unanswered, seconds_used, seconds_allowed, by_section, by_type)
    values (p_learner, left(p_summary->>'id', 120), (p_summary->>'day')::date, left(p_summary->>'kind', 24), (p_summary->>'n')::int, (p_summary->>'correct')::int,
            coalesce((p_summary->>'unanswered')::int, 0), (p_summary->>'secondsUsed')::int, (p_summary->>'secondsAllowed')::int,
            coalesce(p_summary->'bySection', '{}'), coalesce(p_summary->'byType', '{}'))
    on conflict (learner, session_id) do nothing;
  select paid into v_paid from sq_learners where id = p_learner;
  return jsonb_build_object('paid', v_paid);
end $$;

revoke all on function sq_log(uuid, text, text, jsonb) from public;
grant execute on function sq_log(uuid, text, text, jsonb) to anon, authenticated;

-- Coach view (run in the SQL editor): one line per learner per day.
-- select l.nick, r.day, count(*) sessions, sum(r.correct) || '/' || sum(r.n) score, round(sum(r.seconds_used) / 60.0) minutes
-- from sq_results r join sq_learners l on l.id = r.learner group by 1, 2 order by 2 desc, 1;
