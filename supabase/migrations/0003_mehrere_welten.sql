-- Mehrere Welten je Konto und bis zu sechs Personen je Welt.
-- Rein ergänzend: Bestehende Welten, Ereignisse und Aktivität bleiben unverändert, ältere App-Versionen funktionieren weiter.
alter table public.world_members drop constraint world_members_pkey;
alter table public.world_members add primary key (user_id, world_id);

create function public.my_worlds() returns setof uuid language sql stable security definer set search_path = '' as
$$ select world_id from public.world_members where user_id = auth.uid() $$;
-- für ältere App-Versionen: die zuerst betretene Welt
create or replace function public.my_world() returns uuid language sql stable security definer set search_path = '' as
$$ select world_id from public.world_members where user_id = auth.uid() order by joined_at, world_id limit 1 $$;

create or replace function public.max_two() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  perform 1 from public.worlds where id = new.world_id for update;
  if (select count(*) from public.world_members where world_id = new.world_id) >= 6 then raise exception 'WELT_VOLL'; end if;
  perform pg_advisory_xact_lock(hashtext(new.user_id::text));
  if (select count(*) from public.world_members where user_id = new.user_id) >= 8 then raise exception 'ZU_VIELE_WELTEN'; end if;
  return new;
end $$;
alter function public.max_two() rename to max_members;
alter trigger max_two on public.world_members rename to max_members;

-- ───────── Zugriff: jede Welt, in der man Mitglied ist, und sonst keine ─────────
alter policy "eigene welt" on public.worlds using (id in (select public.my_worlds()));
alter policy "mitglieder" on public.world_members using (world_id in (select public.my_worlds()));
alter policy "ereignisse lesen" on public.events using (world_id in (select public.my_worlds()));
alter policy "ereignisse schreiben" on public.events with check (world_id in (select public.my_worlds()) and by = (select auth.uid()));
alter policy "fotos lesen" on storage.objects using (bucket_id = 'photos' and (storage.foldername(name))[1] in (select w::text from public.my_worlds() w));
alter policy "fotos schreiben" on storage.objects with check (bucket_id = 'photos' and (storage.foldername(name))[1] in (select w::text from public.my_worlds() w) and (storage.foldername(name))[2] = (select auth.uid())::text);
alter policy "eigene fotos loeschen" on storage.objects using (bucket_id = 'photos' and (storage.foldername(name))[1] in (select w::text from public.my_worlds() w) and (storage.foldername(name))[2] = (select auth.uid())::text);

-- ───────── Neue Funktionen ─────────
create function public.new_world() returns uuid language plpgsql security definer set search_path = '' as $$
declare w uuid;
begin
  if auth.uid() is null then raise exception 'NICHT_ANGEMELDET'; end if;
  insert into public.worlds default values returning id into w;
  insert into public.world_members(user_id, world_id) values (auth.uid(), w); return w;
end $$;
create function public.invite_to(p_world uuid) returns text language plpgsql security definer set search_path = '' as $$
declare c text := public.random_code(10);
begin
  if not exists (select 1 from public.world_members where user_id = auth.uid() and world_id = p_world) then raise exception 'KEINE_WELT'; end if;
  if (select count(*) from public.world_members where world_id = p_world) >= 6 then raise exception 'WELT_VOLL'; end if;
  delete from public.invites where expires_at < now();
  if (select count(*) from public.invites where world_id = p_world) >= 10 then raise exception 'ZU_VIELE_CODES'; end if;
  insert into public.invites(code_hash, world_id, created_by) values (public.hash_secret(c), p_world, auth.uid());
  return substr(c, 1, 5) || '-' || substr(c, 6);
end $$;
-- gemeinsame Prüfung für beide Beitrittswege
create function public.redeem(code text, only_first boolean) returns uuid language plpgsql security definer set search_path = '' as $$
declare w uuid; h text := public.hash_secret(code);
begin
  if auth.uid() is null then raise exception 'NICHT_ANGEMELDET'; end if;
  if (select count(*) from public.join_attempts where user_id = auth.uid() and at > now() - interval '1 hour') >= 10 then raise exception 'ZU_VIELE_VERSUCHE'; end if;
  insert into public.join_attempts(user_id) values (auth.uid());
  select world_id into w from public.invites where code_hash = h and expires_at > now() for update;
  if w is null then return null; end if;                        -- null statt Fehler, damit der Versuch gezählt bleibt
  if exists (select 1 from public.world_members where user_id = auth.uid() and world_id = w) then return w; end if;
  if only_first and public.my_world() is not null then raise exception 'SCHON_IN_WELT'; end if;
  insert into public.world_members(user_id, world_id) values (auth.uid(), w);
  delete from public.invites where code_hash = h; return w;      -- jeder Code gilt genau einmal
end $$;
create function public.join_with(p_code text) returns uuid language sql security definer set search_path = '' as $$ select public.redeem(p_code, false) $$;
create or replace function public.join_world(code text) returns uuid language sql security definer set search_path = '' as $$ select public.redeem(code, true) $$;
create or replace function public.create_invite() returns text language sql security definer set search_path = '' as $$ select public.invite_to(public.my_world()) $$;

-- Welt verlassen. Geht die letzte Person, wird die Welt gelöscht.
create function public.leave_world(p_world uuid) returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'NICHT_ANGEMELDET'; end if;
  perform 1 from public.worlds where id = p_world for update;
  delete from public.world_members where user_id = auth.uid() and world_id = p_world; if not found then return; end if;
  update public.events set data = '{"redacted":true}' where world_id = p_world and by = auth.uid() and type in ('chat', 'note', 'memory');
  delete from public.invites where world_id = p_world and created_by = auth.uid();
  if not exists (select 1 from public.world_members where world_id = p_world) then delete from public.worlds where id = p_world; end if;
end $$;
create or replace function public.delete_my_account() returns void language plpgsql security definer set search_path = '' as $$
declare u uuid := auth.uid(); ws uuid[];
begin
  if u is null then raise exception 'NICHT_ANGEMELDET'; end if;
  select coalesce(array_agg(world_id), '{}') into ws from public.world_members where user_id = u;
  update public.events set data = '{"redacted":true}' where by = u and type in ('chat', 'note', 'memory', 'gift');
  update public.events set data = '{"name":"Ehemals dabei","goal":7000,"tint":"#b5b0a6"}' where by = u and type = 'join';
  update public.events set data = '{}' where by = u and type in ('member', 'pause') ;
  delete from public.world_members where user_id = u;
  delete from public.worlds w where w.id = any(ws) and not exists (select 1 from public.world_members m where m.world_id = w.id);
  delete from auth.users where id = u;                          -- entfernt Schritte, Trainings, Schlüssel und Push-Geräte per Kaskade
end $$;

revoke execute on function public.my_worlds(), public.new_world(), public.invite_to(uuid), public.redeem(text, boolean), public.join_with(text), public.leave_world(uuid) from public, anon, authenticated;
grant execute on function public.my_worlds(), public.new_world(), public.invite_to(uuid), public.join_with(text), public.leave_world(uuid) to authenticated;
