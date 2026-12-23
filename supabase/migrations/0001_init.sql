-- little us. — vollständiges Schema. Ausführen mit `supabase db push` oder im SQL-Editor.
-- Prinzip: Der Spielstand ist ein unveränderliches Ereignislog pro Welt. Aktivitätsdaten sind absolute Tageswerte.

create table public.worlds (
  id uuid primary key default gen_random_uuid(),
  head bigint not null default 0,              -- letzte vergebene Reihenfolgenummer
  created_at timestamptz not null default now()
);
create table public.world_members (
  user_id uuid primary key references auth.users(id) on delete cascade,   -- eine Person = eine Welt
  world_id uuid not null references public.worlds(id) on delete cascade,
  joined_at timestamptz not null default now()
);
create index on public.world_members(world_id);
create table public.invites (
  code_hash text primary key,
  world_id uuid not null references public.worlds(id) on delete cascade,
  created_by uuid not null references auth.users(id) on delete cascade,
  expires_at timestamptz not null default now() + interval '7 days'
);
create table public.events (
  world_id uuid not null references public.worlds(id) on delete cascade,
  seq bigint not null,
  id text not null check (length(id) between 1 and 200),
  type text not null check (length(type) < 40),
  data jsonb not null check (pg_column_size(data) < 65536),
  by uuid not null,
  at bigint not null,
  created_at timestamptz not null default now(),
  primary key (world_id, id)                   -- gleiche ID zählt nur einmal
);
create unique index events_order on public.events(world_id, seq);
create table public.step_days (
  user_id uuid not null references auth.users(id) on delete cascade,
  day date not null,
  steps integer not null check (steps between 0 and 200000),
  hours integer[] check (hours is null or cardinality(hours) = 24),
  updated_at timestamptz not null default now(),
  primary key (user_id, day)                   -- absoluter Wert je Tag: erneutes Senden überschreibt
);
create table public.workouts (
  user_id uuid not null references auth.users(id) on delete cascade,
  id text not null check (length(id) between 1 and 80),
  sport text not null check (length(sport) < 40),
  start_ms bigint not null,
  end_ms bigint not null check (end_ms >= start_ms and end_ms - start_ms <= 172800000),
  mins real check (mins is null or mins between 0 and 2880),
  day date not null,
  dist real check (dist is null or dist between 0 and 1000000),
  steps integer check (steps is null or steps between 0 and 200000),
  source text not null default '',
  manual boolean not null default false,
  deleted boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);
create table public.step_sources (              -- Rohwerte je Quelle (iPhone, Watch, manuell); daraus entsteht step_days
  user_id uuid not null references auth.users(id) on delete cascade,
  day date not null,
  source text not null,
  total integer not null default 0,
  hours integer[],
  primary key (user_id, day, source)
);
create table public.health_keys (               -- persönlicher Schlüssel für Apple Kurzbefehle, nur als Hash gespeichert
  user_id uuid primary key references auth.users(id) on delete cascade,
  key_hash text not null unique,
  created_at timestamptz not null default now(),
  last_at timestamptz,
  last_info jsonb,
  window_start timestamptz not null default now(),
  window_count integer not null default 0
);
create table public.push_subs (                 -- Web-Push je Gerät
  endpoint text primary key check (endpoint like 'https://%' and length(endpoint) < 1000),
  user_id uuid not null references auth.users(id) on delete cascade,
  keys jsonb not null,
  prefs jsonb not null default '{}',
  updated_at timestamptz not null default now()
);
create table public.join_attempts (user_id uuid not null references auth.users(id) on delete cascade, at timestamptz not null default now());

-- ───────── Hilfsfunktionen ─────────
create function public.hash_secret(t text) returns text language sql immutable set search_path = '' as
$$ select encode(sha256(convert_to(upper(replace(replace(t, '-', ''), ' ', '')), 'utf8')), 'hex') $$;
create function public.my_world() returns uuid language sql stable security definer set search_path = '' as
$$ select world_id from public.world_members where user_id = auth.uid() $$;
create function public.shares_world(other uuid) returns boolean language sql stable security definer set search_path = '' as
$$ select exists (select 1 from public.world_members a join public.world_members b using (world_id) where a.user_id = auth.uid() and b.user_id = other) $$;
create function public.random_code(n int) returns text language plpgsql volatile set search_path = '' as $$
declare a constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; s text := ''; b int;   -- 31 gut lesbare Zeichen
begin
  while length(s) < n loop
    b := get_byte(uuid_send(gen_random_uuid()), 0);                                  -- kryptografischer Zufall
    if b < 248 then s := s || substr(a, b % 31 + 1, 1); end if;
  end loop; return s;
end $$;

-- lückenlose, commit-sichere Reihenfolge pro Welt (Zeilensperre auf worlds)
create function public.events_seq() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from public.events where world_id = new.world_id and id = new.id) then return null; end if;
  update public.worlds set head = head + 1 where id = new.world_id returning head into new.seq;
  if exists (select 1 from public.events where world_id = new.world_id and id = new.id) then return null; end if;
  new.created_at := now();
  new.at := least(new.at, (extract(epoch from now()) * 1000)::bigint + 300000);      -- keine Ereignisse aus der Zukunft
  return new;
end $$;
create trigger events_seq before insert on public.events for each row execute function public.events_seq();

create function public.max_two() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  perform 1 from public.worlds where id = new.world_id for update;
  if (select count(*) from public.world_members where world_id = new.world_id) >= 2 then raise exception 'WELT_VOLL'; end if;
  return new;
end $$;
create trigger max_two before insert on public.world_members for each row execute function public.max_two();

-- ───────── Row Level Security ─────────
alter table public.worlds enable row level security;
alter table public.world_members enable row level security;
alter table public.invites enable row level security;          -- keine Policy: nur über Funktionen erreichbar
alter table public.events enable row level security;
alter table public.step_days enable row level security;
alter table public.workouts enable row level security;
alter table public.step_sources enable row level security;     -- keine Policy
alter table public.health_keys enable row level security;      -- keine Policy: Status über health_status()
alter table public.push_subs enable row level security;
alter table public.join_attempts enable row level security;    -- keine Policy
create policy "eigene welt" on public.worlds for select to authenticated using (id = (select public.my_world()));
create policy "mitglieder" on public.world_members for select to authenticated using (world_id = (select public.my_world()));
create policy "ereignisse lesen" on public.events for select to authenticated using (world_id = (select public.my_world()));
create policy "ereignisse schreiben" on public.events for insert to authenticated with check (world_id = (select public.my_world()) and by = (select auth.uid()));
create policy "schritte lesen" on public.step_days for select to authenticated using (user_id = (select auth.uid()) or public.shares_world(user_id));
create policy "eigene push-geraete" on public.push_subs for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "trainings lesen" on public.workouts for select to authenticated using (user_id = (select auth.uid()) or public.shares_world(user_id));
revoke all on public.worlds, public.world_members, public.invites, public.events, public.step_days, public.workouts, public.step_sources, public.health_keys, public.push_subs, public.join_attempts from anon, authenticated;
grant select on public.worlds, public.world_members, public.events, public.step_days, public.workouts to authenticated;
grant insert on public.events to authenticated;
grant select, insert, update, delete on public.push_subs to authenticated;

-- ───────── Funktionen für die App ─────────
create function public.create_world() returns uuid language plpgsql security definer set search_path = '' as $$
declare w uuid := public.my_world();
begin
  if auth.uid() is null then raise exception 'NICHT_ANGEMELDET'; end if;
  if w is not null then return w; end if;
  insert into public.worlds default values returning id into w;
  insert into public.world_members(user_id, world_id) values (auth.uid(), w); return w;
end $$;
create function public.create_invite() returns text language plpgsql security definer set search_path = '' as $$
declare w uuid := public.my_world(); c text := public.random_code(10);
begin
  if w is null then raise exception 'KEINE_WELT'; end if;
  if (select count(*) from public.world_members where world_id = w) >= 2 then raise exception 'WELT_VOLL'; end if;
  delete from public.invites where world_id = w or expires_at < now();
  insert into public.invites(code_hash, world_id, created_by) values (public.hash_secret(c), w, auth.uid());
  return substr(c, 1, 5) || '-' || substr(c, 6);
end $$;
create function public.join_world(code text) returns uuid language plpgsql security definer set search_path = '' as $$
declare w uuid; old uuid := public.my_world();
begin
  if auth.uid() is null then raise exception 'NICHT_ANGEMELDET'; end if;
  if (select count(*) from public.join_attempts where user_id = auth.uid() and at > now() - interval '1 hour') >= 10 then raise exception 'ZU_VIELE_VERSUCHE'; end if;
  insert into public.join_attempts(user_id) values (auth.uid());
  select world_id into w from public.invites where code_hash = public.hash_secret(code) and expires_at > now() for update;
  if w is null then return null; end if;                        -- null statt Fehler, damit der Versuch gezählt bleibt
  if old = w then return w; end if;
  if old is not null then raise exception 'SCHON_IN_WELT'; end if;
  insert into public.world_members(user_id, world_id) values (auth.uid(), w);
  delete from public.invites where world_id = w; return w;       -- Code ist nur einmal gültig
end $$;

-- ───────── Aktivität ─────────
-- Zahlen kommen aus Kurzbefehlen je nach Sprache als 1234, 1.234, 1,234, 12,5 oder 12.5 km
create function public.num(t text) returns numeric language plpgsql immutable set search_path = '' as $$
declare s text := regexp_replace(coalesce(substring(t from '[0-9][0-9.,''’  ]*'), ''), '[''’  ]', '', 'g');
begin
  s := regexp_replace(s, '[.,]+$', ''); if s = '' then return null; end if;
  if s ~ '^[0-9]{1,3}([.,][0-9]{3})+$' then return replace(replace(s, '.', ''), ',', '')::numeric; end if;                    -- Tausendertrennung
  if s ~ '[.,].*[.,]' then s := regexp_replace(s, '[.,](?=.*[.,])', '', 'g'); end if;                                         -- 1.234,5
  return replace(s, ',', '.')::numeric;
exception when others then return null; end $$;
-- Dauer: „32 min“, „1 Std. 5 Min.“, „1 hr 5 min“, „1:05:30“, „32:30“ oder reine Sekunden/Minuten
create function public.mins(t text) returns numeric language plpgsql immutable set search_path = '' as $$
declare p text[]; n numeric; h numeric; m numeric; s numeric;
begin
  if t ~ '^\s*[0-9]+:[0-9]{2}(:[0-9]{2})?\s*$' then p := string_to_array(trim(t), ':'); return case when array_length(p, 1) = 3 then p[1]::numeric * 60 + p[2]::numeric + p[3]::numeric / 60 else p[1]::numeric + p[2]::numeric / 60 end; end if;
  h := public.num(substring(t from '(?i)([0-9][0-9.,]*)\s*(?:h|std|stunde)')); m := public.num(substring(t from '(?i)([0-9][0-9.,]*)\s*m')); s := public.num(substring(t from '(?i)([0-9][0-9.,]*)\s*s(?:$|e|\s|\.)'));
  if h is not null or m is not null or s is not null then return coalesce(h, 0) * 60 + coalesce(m, 0) + coalesce(s, 0) / 60; end if;
  n := public.num(t); return case when n is null then null when n > 300 then n / 60 else n end;
exception when others then return null; end $$;
create function public.meters(t text) returns numeric language sql immutable set search_path = '' as
$$ select case when public.num(t) is null then null when t ~* 'mi' then public.num(t) * 1609.34 when t ~* 'km' then public.num(t) * 1000 when t ~* '[0-9 ]m\s*$' or public.num(t) >= 1000 then public.num(t) else public.num(t) * 1000 end $$;

-- Tageswert je Person: Quellen werden NICHT addiert. Je Stunde (sonst je Tag) gilt der höchste Wert einer Quelle.
create function public.recount(u uuid, d date) returns void language sql security definer set search_path = '' as $$
  insert into public.step_days as s (user_id, day, steps, hours)
    select u, d, least(200000, greatest(coalesce(sum(x.h), 0), (select coalesce(max(greatest(r.total, coalesce((select sum(v) from unnest(r.hours) v), 0))), 0) from public.step_sources r where r.user_id = u and r.day = d)))::int,
           case when bool_or(x.has) then array_agg(x.h::int order by x.i) end
    from (select i, coalesce(max(r.hours[i]), 0) h, bool_or(r.hours is not null) has from generate_series(1, 24) i left join public.step_sources r on r.user_id = u and r.day = d group by i) x
  on conflict (user_id, day) do update set steps = excluded.steps, hours = excluded.hours, updated_at = now() where s.steps is distinct from excluded.steps or s.hours is distinct from excluded.hours
$$;

/* Zeilenformat (eine Messung je Zeile, unbekannte Zeilen werden übersprungen und gemeldet):
     S|Datum|Schritte|Quelle                        Schritte eines Tages
     H|Datum+Uhrzeit|Schritte|Quelle                Schritte einer Stunde (genauer)
     W|Start|Ende|Trainingsart|Dauer|Distanz|Quelle Training
     R|Datum|Distanz                                Radfahrdistanz eines Tages
   Mehrfaches Senden ist gefahrlos: Werte je Zeitraum werden überschrieben bzw. auf den höchsten Stand gebracht, nie addiert. */
create function public.store_text(u uuid, t text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare nd int; nw int; bad int; ex text; d date; tz constant text := 'Europe/Vienna';
begin
  if length(coalesce(t, '')) > 400000 then raise exception 'ZU_VIEL'; end if;
  drop table if exists pg_temp.zeilen;
  create temp table zeilen on commit drop as
    select upper(trim(f[1])) k, trim(f[2]) a, coalesce(trim(f[3]), '') b, coalesce(trim(f[4]), '') c, coalesce(trim(f[5]), '') e, coalesce(trim(f[6]), '') g, coalesce(trim(f[7]), '') q, raw, false as ok, null::date as day
    from (select string_to_array(l, '|') f, l raw from regexp_split_to_table(coalesce(t, ''), E'[\\r\\n]+') l where trim(l) <> '' limit 6000) x;
  update pg_temp.zeilen set day = left(a, 10)::date where a ~ '^20[0-9]{2}-(0[1-9]|1[0-2])-([0-2][0-9]|30|31)' and pg_input_is_valid(left(a, 10), 'date');
  update pg_temp.zeilen set day = null where day > current_date + 1 or day < current_date - 1100;
  update pg_temp.zeilen set ok = true where day is not null and ((k = 'S' and public.num(b) between 0 and 200000) or (k = 'H' and a ~ '^.{10}[T ]([01][0-9]|2[0-3])' and public.num(b) between 0 and 60000) or (k = 'R' and public.meters(b) between 1 and 1000000)
    or (k = 'W' and c <> '' and pg_input_is_valid(a, 'timestamptz') and length(a) > 12 and (public.mins(e) > 0 or (length(b) > 12 and pg_input_is_valid(b, 'timestamptz')))));
  -- Schritte je Tag; mehrere Zeilen desselben Tages und derselben Quelle sind Einzelmessungen → Summe
  insert into public.step_sources as s (user_id, day, source, total)
    select u, x.day, x.src, least(200000, sum(x.v))::int from (select distinct day, a, public.num(b) v, left(lower(coalesce(nullif(c, ''), 'health')), 60) src from pg_temp.zeilen where ok and k = 'S') x group by 2, 3
    on conflict (user_id, day, source) do update set total = case when s.source = 'manuell' then excluded.total else greatest(s.total, excluded.total) end;
  -- Schritte je Stunde
  insert into public.step_sources as s (user_id, day, source, hours)
    select u, y.day, y.src, (select array_agg(coalesce((select sum(z.v) from (select distinct a, public.num(b) v from pg_temp.zeilen w where w.ok and w.k = 'H' and w.day = y.day and left(lower(coalesce(nullif(w.c, ''), 'health')), 60) = y.src and substr(w.a, 12, 2)::int = i) z), 0)::int order by i) from generate_series(0, 23) i)
    from (select distinct day, left(lower(coalesce(nullif(c, ''), 'health')), 60) src from pg_temp.zeilen where ok and k = 'H') y
    on conflict (user_id, day, source) do update set hours = (select array_agg(greatest(coalesce(s.hours[i], 0), excluded.hours[i]) order by i) from generate_series(1, 24) i);
  for d in select distinct day from pg_temp.zeilen where ok and k in ('S', 'H') loop perform public.recount(u, d); end loop;
  -- Trainings: ID aus Startminute und Art → dieselbe Einheit wird nie zweimal angelegt; vom Benutzer Gelöschtes bleibt gelöscht
  insert into public.workouts as w (user_id, id, sport, start_ms, end_ms, mins, day, dist, source)
    select distinct on (id) u, id, 'name:' || left(c, 30), st, st + (m * 60000)::bigint, m, day, mt, left(q, 60) from (
      select z.*, (extract(epoch from date_trunc('minute', at)) * 1000)::bigint st, 'k-' || md5(to_char(at at time zone 'UTC', 'YYYYMMDDHH24MI') || lower(c)) id, least(2800, case when dur > 0 and (span is null or dur <= span * 1.1) then dur else span end) m, case when g <> '' and public.meters(g) between 1 and 1000000 then public.meters(g) end mt
      from (select y.*, case when a ~ '([Zz]|[+-][0-9]{2}:?[0-9]{2})$' then a::timestamptz else a::timestamp at time zone tz end at, public.mins(e) dur, case when length(b) > 12 and pg_input_is_valid(b, 'timestamptz') then nullif(greatest(0, extract(epoch from b::timestamptz - a::timestamptz) / 60), 0) end span from pg_temp.zeilen y where ok and k = 'W') z) v
    where m > 0 order by id, mt desc nulls last
    on conflict (user_id, id) do update set end_ms = excluded.end_ms, mins = excluded.mins, dist = coalesce(excluded.dist, w.dist), updated_at = now() where (w.mins, w.dist) is distinct from (excluded.mins, coalesce(excluded.dist, w.dist));
  -- Radfahrdistanz eines Tages als Ergänzung; die App verrechnet sie mit einzelnen Radtrainings
  insert into public.workouts as w (user_id, id, sport, start_ms, end_ms, mins, day, dist, source)
    select u, 'rad-' || day, 'rad-tag', st, st, 0, day, max(mt), 'Apple Health' from (select day, public.meters(b) mt, (extract(epoch from day::timestamp at time zone tz) * 1000)::bigint + 43200000 st from pg_temp.zeilen where ok and k = 'R') r group by day, st
    on conflict (user_id, id) do update set dist = greatest(w.dist, excluded.dist), updated_at = now() where excluded.dist > w.dist;
  select count(distinct day) filter (where k in ('S', 'H')), count(*) filter (where k in ('W', 'R')) into nd, nw from pg_temp.zeilen where ok;
  select count(*), min(left(raw, 90)) into bad, ex from pg_temp.zeilen where not ok;
  return jsonb_build_object('ok', nd + nw > 0, 'tage', nd, 'trainings', nw, 'uebersprungen', bad, 'beispiel', ex, 'meldung', format('little us.: %s Tage und %s Trainings übertragen', nd, nw));
end $$;
-- Aufruf durch Apple Kurzbefehle: POST /rest/v1/rpc/ingest_health  {"p_key": "...", "p_text": "..."}
create function public.ingest_health(p_key text, p_text text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare h public.health_keys; r jsonb;
begin
  update public.health_keys set window_count = case when window_start < now() - interval '1 hour' then 1 else window_count + 1 end, window_start = case when window_start < now() - interval '1 hour' then now() else window_start end where key_hash = public.hash_secret(p_key) returning * into h;
  if h.user_id is null then return jsonb_build_object('ok', false, 'meldung', 'Schlüssel ungültig. Bitte in little us. einen neuen erzeugen.'); end if;
  if h.window_count > 60 then return jsonb_build_object('ok', false, 'meldung', 'Zu viele Übertragungen. Bitte später erneut versuchen.'); end if;
  r := public.store_text(h.user_id, p_text); update public.health_keys set last_at = now(), last_info = r where user_id = h.user_id; return r;
end $$;
-- dieselbe Verarbeitung für eingefügten Text und manuelle Schritte aus der angemeldeten App
create function public.ingest_mine(p_text text) returns jsonb language plpgsql security definer set search_path = '' as $$
begin if auth.uid() is null then raise exception 'NICHT_ANGEMELDET'; end if; return public.store_text(auth.uid(), p_text); end $$;
create function public.issue_health_key() returns text language plpgsql security definer set search_path = '' as $$
declare t text := public.random_code(32);
begin
  if auth.uid() is null then raise exception 'NICHT_ANGEMELDET'; end if;
  insert into public.health_keys(user_id, key_hash) values (auth.uid(), public.hash_secret(t)) on conflict (user_id) do update set key_hash = excluded.key_hash, created_at = now(), window_count = 0; return t;
end $$;
create function public.revoke_health_key() returns void language sql security definer set search_path = '' as $$ delete from public.health_keys where user_id = auth.uid() $$;
create function public.health_status() returns jsonb language sql stable security definer set search_path = '' as $$ select jsonb_build_object('created', created_at, 'last', last_at, 'info', last_info) from public.health_keys where user_id = auth.uid() $$;
-- manuell in der App erfasste Trainings anlegen, ändern oder löschen
create function public.save_workouts(p jsonb) returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'NICHT_ANGEMELDET'; end if; if jsonb_array_length(p) > 500 then raise exception 'ZU_VIEL'; end if;
  insert into public.workouts as w (user_id, id, sport, start_ms, end_ms, mins, day, dist, source, manual, deleted)
    select auth.uid(), x->>'id', x->>'sport', (x->>'start')::numeric::bigint, (x->>'end')::numeric::bigint, (x->>'mins')::real, (x->>'day')::date, (x->>'dist')::real, 'Manuell', true, coalesce((x->>'deleted')::boolean, false) from jsonb_array_elements(p) x where x->>'id' like 'm-%'
    on conflict (user_id, id) do update set deleted = excluded.deleted, updated_at = now() where w.deleted is distinct from excluded.deleted;
  update public.workouts w set deleted = true, updated_at = now() from jsonb_array_elements(p) x where w.user_id = auth.uid() and w.id = x->>'id' and (x->>'deleted')::boolean and not w.deleted;
end $$;

-- Konto und alle personenbezogenen Daten löschen. Gemeinsame Tiere bleiben der anderen Person erhalten.
create function public.delete_my_account() returns void language plpgsql security definer set search_path = '' as $$
declare u uuid := auth.uid(); w uuid := public.my_world();
begin
  if u is null then raise exception 'NICHT_ANGEMELDET'; end if;
  update public.events set data = '{"redacted":true}' where by = u and type in ('chat', 'note', 'memory', 'gift');
  update public.events set data = '{"name":"Ehemals dabei","goal":7000,"tint":"#b5b0a6"}' where by = u and type = 'join';
  update public.events set data = '{}' where by = u and type in ('member', 'pause') ;
  delete from public.world_members where user_id = u;
  if w is not null and not exists (select 1 from public.world_members where world_id = w) then delete from public.worlds where id = w; end if;
  delete from auth.users where id = u;                          -- entfernt Schritte, Trainings, Schlüssel und Push-Geräte per Kaskade
end $$;

revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on function public.my_world(), public.shares_world(uuid), public.create_world(), public.create_invite(), public.join_world(text), public.ingest_mine(text), public.save_workouts(jsonb), public.issue_health_key(), public.revoke_health_key(), public.health_status(), public.delete_my_account() to authenticated;
grant execute on function public.ingest_health(text, text) to anon, authenticated;
