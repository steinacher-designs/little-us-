// Führt die echte Migration in PostgreSQL (PGlite) aus und prüft Sicherheit und Konfliktregeln.
import { beforeAll, describe, expect, it } from 'vitest'
import { PGlite } from '@electric-sql/pglite'
import { readFileSync } from 'node:fs'
const A = '00000000-0000-0000-0000-00000000000a', B = '00000000-0000-0000-0000-00000000000b', C = '00000000-0000-0000-0000-00000000000c'
let db: PGlite, world = '', code = ''
const as = async <T = Record<string, unknown>>(u: string | null, sql: string, p: unknown[] = []) => { await db.exec(`set role ${u ? 'authenticated' : 'anon'}; select set_config('app.uid', '${u ?? ''}', false)`); try { return (await db.query<T>(sql, p)).rows } finally { await db.exec('reset role') } }
const ev = (u: string, id: string, type = 'buy', by = u, w = world) => as(u, `insert into events(world_id,seq,id,type,data,by,at) values ($1,0,$2,$3,'{"x":1}',$4,1)`, [w, id, type, by])
beforeAll(async () => {
  db = new PGlite()
  await db.exec(`create role anon; create role authenticated; create schema auth; create schema storage; grant usage on schema auth, storage, public to anon, authenticated;
    create table auth.users(id uuid primary key); create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('app.uid', true), '')::uuid $$;
    create table storage.buckets(id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]); create table storage.objects(bucket_id text, name text); alter table storage.objects enable row level security; grant all on storage.objects to authenticated;
    create function storage.foldername(n text) returns text[] language sql immutable as $$ select (string_to_array(n,'/'))[1:array_length(string_to_array(n,'/'),1)-1] $$; create publication supabase_realtime;
    insert into auth.users values ('${A}'),('${B}'),('${C}')`)
  for (const f of ['0001_init', '0002_realtime_storage']) await db.exec(readFileSync(`supabase/migrations/${f}.sql`, 'utf8'))
  world = (await as<{ w: string }>(A, 'select create_world() w'))[0].w; code = (await as<{ c: string }>(A, 'select create_invite() c'))[0].c
})
describe('Datenbank', () => {
  it('Einladung verbindet genau zwei Personen und gilt einmal', async () => {
    expect(code).toMatch(/^[A-Z2-9]{5}-[A-Z2-9]{5}$/); expect((await as<{ w: string | null }>(B, `select join_world('FALSCH') w`))[0].w).toBeNull()
    expect((await as<{ w: string }>(B, 'select join_world($1) w', [code.toLowerCase()]))[0].w).toBe(world); expect((await as<{ w: string | null }>(C, 'select join_world($1) w', [code]))[0].w).toBeNull(); await expect(as(A, 'select create_invite()')).rejects.toThrow(/WELT_VOLL/)
  })
  it('begrenzt Rateversuche', async () => { for (let i = 0; i < 9; i++) await as(C, `select join_world('X')`); await expect(as(C, `select join_world('X')`)).rejects.toThrow(/ZU_VIELE/) })
  it('Ereignisse: doppelte ID zählt einmal, Reihenfolge ist lückenlos', async () => { await ev(A, 'e1'); await ev(B, 'e2'); await ev(A, 'e1'); await ev(B, 'e3'); expect((await as(B, 'select id, seq::int from events order by seq'))).toEqual([{ id: 'e1', seq: 1 }, { id: 'e2', seq: 2 }, { id: 'e3', seq: 3 }]) })
  it('Fremde sehen und schreiben nichts', async () => { expect(await as(C, 'select * from events')).toEqual([]); expect(await as(C, 'select * from worlds')).toEqual([]); await expect(ev(C, 'böse')).rejects.toThrow(/row-level security/); await expect(as(null, 'select * from events')).rejects.toThrow(/permission denied/) })
  it('niemand handelt im Namen der anderen Person oder ändert Geschichte', async () => { await expect(ev(A, 'f1', 'buy', B)).rejects.toThrow(/row-level security/); await expect(as(A, `update events set data='{}'`)).rejects.toThrow(/permission denied/); await expect(as(A, 'delete from events')).rejects.toThrow(/permission denied/) })
  const today = new Date(), D = (n: number) => { const d = new Date(today.getTime() - n * 864e5); return d.toISOString().slice(0, 10) }
  const send = async (key: string, text: string) => (await as<{ r: { ok: boolean; tage: number; trainings: number; uebersprungen: number; meldung: string } }>(null, 'select ingest_health($1,$2) r', [key, text]))[0].r
  let key = ''
  it('Kurzbefehl: mehrfaches Senden zählt nicht doppelt, Partner sieht das Ergebnis', async () => {
    key = (await as<{ k: string }>(A, 'select issue_health_key() k'))[0].k; expect(key.length).toBe(32)
    for (const n of ['4000', '6.012', '6012']) expect((await send(key, `S|${D(0)}T00:00:00+01:00|${n}|`)).ok).toBe(true)
    await send(key, `S|${D(0)}T00:00:00+01:00|900|`)       // Teilzeitraum darf nichts verkleinern
    expect(await as(B, 'select steps from step_days')).toEqual([{ steps: 6012 }]); expect(await as(C, 'select steps from step_days')).toEqual([])
  })
  it('iPhone und Apple Watch werden nicht addiert', async () => {
    await send(key, `S|${D(1)}|8000|iPhone\nS|${D(1)}|9500|Apple Watch`); expect(await as(A, 'select steps from step_days where day=$1', [D(1)])).toEqual([{ steps: 9500 }])
    await send(key, `H|${D(2)}T08:00:00+01:00|1000|iPhone\nH|${D(2)}T08:00:00+01:00|1200|Watch\nH|${D(2)}T09:00:00+01:00|500|iPhone`); expect(await as(A, 'select steps, hours[9] h8, hours[10] h9 from step_days where day=$1', [D(2)])).toEqual([{ steps: 1700, h8: 1200, h9: 500 }])
  })
  it('vergessene Gruppierung: Einzelmessungen eines Tages werden summiert', async () => { await send(key, `S|${D(3)}T08:00:00Z|100,5|\nS|${D(3)}T09:00:00Z|200|\nS|${D(3)}T09:00:00Z|200|`); expect(await as(A, 'select steps from step_days where day=$1', [D(3)])).toEqual([{ steps: 301 }]) })
  it('Radfahren und Krafttraining in verschiedenen Schreibweisen', async () => {
    const t = [`W|${D(1)}T18:00:00+01:00|${D(1)}T19:05:00+01:00|Radfahren|1 Std. 5 Min.|21,4 km|`, `W|${D(1)}T07:00:00+01:00||Krafttraining|45:30||`, `W|${D(2)}T07:00:00+01:00||Strength Training|2700||`, `W|${D(2)}T17:00:00+01:00||Cycling|1 hr 2 min|10 mi|Strava`, `R|${D(4)}|12,5 km`, 'kaputt', `W|gestern||Yoga|30 min||`].join('\n')
    const r = await send(key, t); expect(r).toMatchObject({ ok: true, trainings: 5, uebersprungen: 2 }); await send(key, t)
    const w = (await as<{ sport: string; mins: number; dist: number | null }>(B, 'select sport, round(mins::numeric,1)::float mins, round(dist::numeric)::float dist from workouts order by sport, mins')); expect(w).toEqual([{ sport: 'name:Cycling', mins: 62, dist: 16093 }, { sport: 'name:Krafttraining', mins: 45.5, dist: null }, { sport: 'name:Radfahren', mins: 65, dist: 21400 }, { sport: 'name:Strength Training', mins: 45, dist: null }, { sport: 'rad-tag', mins: 0, dist: 12500 }])
  })
  it('in der App Gelöschtes kommt durch den nächsten Kurzbefehl nicht zurück', async () => { const id = (await as<{ id: string }>(A, `select id from workouts where sport='name:Krafttraining'`))[0].id; await as(A, 'select save_workouts($1)', [JSON.stringify([{ id, deleted: true }])]); await send(key, `W|${D(1)}T07:00:00+01:00||Krafttraining|45:30||`); expect(await as(A, 'select deleted from workouts where id=$1', [id])).toEqual([{ deleted: true }]) })
  it('Schlüssel: falsch, erneuert, nur schreibend, begrenzt', async () => {
    expect((await send('FALSCH', `S|${D(0)}|99999|`)).ok).toBe(false); const k2 = (await as<{ k: string }>(A, 'select issue_health_key() k'))[0].k; expect((await send(key, `S|${D(0)}|99999|`)).ok).toBe(false); key = k2
    await expect(as(null, `select store_text('${A}','S|2026-01-01|5')`)).rejects.toThrow(/permission denied/); await expect(as(A, 'select * from health_keys')).rejects.toThrow(/permission denied/); expect((await as<{ s: { created: string } }>(A, 'select health_status() s'))[0].s.created).toBeTruthy()
    let last = await send(key, 'x'); for (let i = 0; i < 62; i++) last = await send(key, 'x'); expect(last.meldung).toMatch(/Zu viele/)
  })
  it('manuelle Schritte lassen sich korrigieren und addieren sich nicht', async () => { for (const [n, e] of [[3000, 3000], [2000, 2000]] as const) { await as(B, 'select ingest_mine($1)', [`S|${D(0)}|${n}|manuell`]); expect(await as(B, `select steps from step_days where user_id='${B}'`)).toEqual([{ steps: e }]) } })
  it('Fotos nur im eigenen Ordner der eigenen Welt', async () => { await as(A, `insert into storage.objects values ('photos',$1)`, [`${world}/${A}/x.jpg`]); expect((await as(B, 'select name from storage.objects')).length).toBe(1); expect(await as(C, 'select name from storage.objects')).toEqual([]); await expect(as(B, `insert into storage.objects values ('photos',$1)`, [`${world}/${A}/y.jpg`])).rejects.toThrow(/row-level security/) })
  it('Kontolöschung entfernt Gesundheitsdaten und Nachrichten, Welt bleibt', async () => { await ev(B, 'c1', 'chat'); await as(B, 'select delete_my_account()'); expect(await as(A, `select data from events where id='c1'`)).toEqual([{ data: { redacted: true } }]); expect((await db.query(`select * from step_days where user_id='${B}'`)).rows).toEqual([]); expect((await as(A, 'select * from events')).length).toBe(4); await as(A, 'select delete_my_account()'); expect((await db.query('select * from worlds')).rows).toEqual([]) })
})
