-- Time away from the page during a timed session (applied Dec 24, 2026).
alter table public.sq_results add column if not exists away_count int not null default 0 check (away_count between 0 and 10000);
alter table public.sq_results add column if not exists away_seconds int not null default 0 check (away_seconds between 0 and 20000);

create or replace function public.sq_summary(r public.sq_results) returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object('id', r.session_id, 'day', to_char(r.day, 'YYYY-MM-DD'), 'at', r.at, 'kind', r.kind, 'n', r.n, 'correct', r.correct,
    'unanswered', r.unanswered, 'secondsUsed', r.seconds_used, 'secondsAllowed', r.seconds_allowed, 'bySection', r.by_section, 'byType', r.by_type,
    'away', jsonb_build_object('n', r.away_count, 'seconds', r.away_seconds))
$$;

create or replace function public.sq_log(p_summaries jsonb)
returns int language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := auth.uid(); v_n int;
begin
  if v_uid is null then raise exception 'not signed in'; end if;
  if jsonb_typeof(p_summaries) <> 'array' or jsonb_array_length(p_summaries) > 500 or pg_column_size(p_summaries) > 2000000 then raise exception 'bad payload'; end if;
  if not exists (select 1 from public.sq_learners where id = v_uid) then raise exception 'no learner'; end if;
  insert into public.sq_results (learner, session_id, day, at, kind, n, correct, unanswered, seconds_used, seconds_allowed, by_section, by_type, away_count, away_seconds)
    select v_uid, left(s->>'id', 160), (s->>'day')::date, coalesce((s->>'at')::timestamptz, now()), left(s->>'kind', 40), (s->>'n')::int, (s->>'correct')::int,
           coalesce((s->>'unanswered')::int, 0), round((s->>'secondsUsed')::numeric)::int, round((s->>'secondsAllowed')::numeric)::int,
           coalesce(s->'bySection', '{}'::jsonb), coalesce(s->'byType', '{}'::jsonb),
           least(greatest(coalesce((s#>>'{away,n}')::int, 0), 0), 10000), least(greatest(coalesce(round((s#>>'{away,seconds}')::numeric)::int, 0), 0), 20000)
    from jsonb_array_elements(p_summaries) s
    where pg_column_size(s) < 20000
    on conflict (learner, session_id) do nothing;
  get diagnostics v_n = row_count;
  update public.sq_learners set last_seen = now() where id = v_uid;
  return v_n;
end $$;

create or replace function public.sq_coach()
returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.sq_learners where id = auth.uid() and is_coach) then raise exception 'not a coach'; end if;
  return jsonb_build_object(
    'learners', coalesce((select jsonb_agg(jsonb_build_object('id', l.id, 'nick', l.nick, 'testDate', to_char(l.test_date, 'YYYY-MM-DD'), 'paid', l.paid,
        'joined', to_char(l.created_at at time zone 'America/Los_Angeles', 'YYYY-MM-DD'), 'lastSeen', l.last_seen) order by l.nick) from public.sq_learners l), '[]'::jsonb),
    'days', coalesce((select jsonb_agg(d order by d->>'day' desc, d->>'nick') from (
        select jsonb_build_object('id', r.learner, 'nick', l.nick, 'day', to_char(r.day, 'YYYY-MM-DD'), 'sessions', count(*), 'daily', count(*) filter (where r.kind = 'daily'),
          'n', sum(r.n), 'correct', sum(r.correct), 'minutes', round(sum(r.seconds_used) / 60.0), 'away', sum(r.away_count), 'awaySeconds', sum(r.away_seconds)) d
        from public.sq_results r join public.sq_learners l on l.id = r.learner
        where r.day >= current_date - 30 group by r.learner, l.nick, r.day) x), '[]'::jsonb));
end $$;
