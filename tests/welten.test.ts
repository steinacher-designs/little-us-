// Migration 0003: bestehende Daten bleiben, mehrere Welten, bis zu sechs Personen, Zugriff nur für Mitglieder.
import { beforeAll, describe, expect, it } from 'vitest'
import { PGlite } from '@electric-sql/pglite'
import { readFileSync } from 'node:fs'
const U = (n: number) => `00000000-0000-0000-0000-0000000000${String(n).padStart(2, '0')}`, A = U(1), B = U(2), C = U(3), mig = (f: string) => readFileSync(`supabase/migrations/${f}.sql`, 'utf8')
let db: PGlite, old = '', neu = ''
const as = async <T = Record<string, unknown>>(u: string | null, sql: string, p: unknown[] = []) => { await db.exec(`set role ${u ? 'authenticated' : 'anon'}; select set_config('app.uid', '${u ?? ''}', false)`); try { return (await db.query<T>(sql, p)).rows } finally { await db.exec('reset role') } }
const one = async (u: string, sql: string, p: unknown[] = []) => (await as<{ v: string }>(u, `select ${sql} v`, p))[0].v
const ev = (u: string, w: string, id: string, type = 'buy', by = u) => as(u, `insert into events(world_id,seq,id,type,data,by,at) values ($1,0,$2,$3,'{"x":1}',$4,1)`, [w, id, type, by])
const dump = async () => JSON.stringify(await Promise.all(['worlds', 'world_members', 'events', 'step_days', 'workouts', 'step_sources'].map(async t => (await db.query(`select * from ${t} order by 1,2`)).rows)))
beforeAll(async () => {
  db = new PGlite(); await db.exec(`create role anon; create role authenticated; create schema auth; create schema storage; grant usage on schema auth, storage, public to anon, authenticated;
    create table auth.users(id uuid primary key); create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('app.uid', true), '')::uuid $$;
    create table storage.buckets(id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]); create table storage.objects(bucket_id text, name text); alter table storage.objects enable row level security; grant all on storage.objects to authenticated;
    create function storage.foldername(n text) returns text[] language sql immutable as $$ select (string_to_array(n,'/'))[1:array_length(string_to_array(n,'/'),1)-1] $$; create publication supabase_realtime;
    ${Array.from({ length: 20 }, (_, i) => `insert into auth.users values ('${U(i + 1)}');`).join('')}`)
  await db.exec(mig('0001_init')); await db.exec(mig('0002_realtime_storage'))
  old = await one(A, 'create_world()'); await one(B, 'join_world($1)', [await one(A, 'create_invite()')]); await ev(A, old, 'e1'); await ev(B, old, 'e2'); await as(A, `select ingest_mine('S|' || current_date || '|5000|manuell')`)
})
describe('Mehrere Welten', () => {
  it('Migration ändert keine bestehenden Daten', async () => { const a = await dump(); await db.exec(mig('0003_mehrere_welten')); expect(await dump()).toBe(a) })
  it('alte App-Version arbeitet weiter: gleiche Welt, lesen, schreiben', async () => { expect(await one(A, 'create_world()')).toBe(old); expect(await one(A, 'my_world()')).toBe(old); await ev(A, old, 'e3'); expect((await as(B, 'select id from events')).length).toBe(3); expect((await as(B, 'select steps from step_days'))).toEqual([{ steps: 5000 }]) })
  it('zweite Welt für dasselbe Konto, sauber getrennt', async () => {
    neu = await one(A, 'new_world()'); expect(neu).not.toBe(old); expect(await one(A, 'my_world()')).toBe(old); await ev(A, neu, 'n1')
    await one(C, 'join_with($1)', [await one(A, 'invite_to($1)', [neu])]); expect(await as(C, 'select id from events')).toEqual([{ id: 'n1' }]); expect((await as(B, `select id from events where world_id='${neu}'`))).toEqual([]); await expect(ev(B, neu, 'x')).rejects.toThrow(/row-level/); await expect(ev(C, old, 'x')).rejects.toThrow(/row-level/); await expect(ev(A, neu, 'x', 'buy', C)).rejects.toThrow(/row-level/)
    expect((await as(C, 'select steps from step_days')).length).toBe(1); expect((await as(A, 'select distinct world_id from world_members')).length).toBe(2); expect((await as(C, 'select user_id from world_members')).length).toBe(2); await expect(one(B, 'invite_to($1)', [neu])).rejects.toThrow(/KEINE_WELT/); await expect(as(B, `select redeem('x', false)`)).rejects.toThrow(/permission denied/); await expect(as(null, 'select new_world()')).rejects.toThrow(/permission denied/)
  })
  it('alte Version kann einer zweiten Welt nicht versehentlich beitreten', async () => { const c = await one(A, 'invite_to($1)', [neu]); await expect(one(B, 'join_world($1)', [c])).rejects.toThrow(/SCHON_IN_WELT/); expect(await one(B, 'join_with($1)', [c])).toBe(neu) })
  it('sechs Personen passen hinein, die siebte nicht; Codes gelten einzeln und einmal', async () => {
    const cs = [await one(A, 'invite_to($1)', [neu]), await one(C, 'invite_to($1)', [neu]), await one(A, 'invite_to($1)', [neu]), await one(A, 'invite_to($1)', [neu])]; for (const i of [0, 1, 2]) expect(await one(U(4 + i), 'join_with($1)', [cs[i]])).toBe(neu)
    expect(await one(U(8), 'join_with($1)', [cs[0]])).toBeNull(); await expect(one(U(8), 'join_with($1)', [cs[3]])).rejects.toThrow(/WELT_VOLL/); await expect(one(A, 'invite_to($1)', [neu])).rejects.toThrow(/WELT_VOLL/)
  })
  it('höchstens acht Welten je Konto', async () => { for (let i = 0; i < 8; i++) await one(U(9), 'new_world()'); await expect(one(U(9), 'new_world()')).rejects.toThrow(/ZU_VIELE_WELTEN/) })
  it('Fotos nur in eigenen Welten', async () => { for (const w of [old, neu]) await as(A, `insert into storage.objects values ('photos',$1)`, [`${w}/${A}/x.jpg`]); expect((await as(C, 'select name from storage.objects')).length).toBe(1); expect(await as(U(9), 'select name from storage.objects')).toEqual([]); await expect(as(C, `insert into storage.objects values ('photos',$1)`, [`${old}/${C}/x.jpg`])).rejects.toThrow(/row-level/) })
  it('Verlassen betrifft nur diese Welt, die letzte Person löscht sie', async () => {
    await ev(C, neu, 'c1', 'chat'); await as(C, 'select leave_world($1)', [neu]); expect(await as(C, 'select id from events')).toEqual([]); expect(await as(A, `select data from events where id='c1'`)).toEqual([{ data: { redacted: true } }]); expect(await as(C, 'select * from step_days')).toEqual([])
    await as(C, 'select leave_world($1)', [old]); expect((await as(A, `select id from events where world_id='${old}'`)).length).toBe(3); const w = await one(U(10), 'new_world()'); await as(U(10), 'select leave_world($1)', [w]); expect((await db.query('select 1 from worlds where id=$1', [w])).rows).toEqual([])
  })
  it('Kontolöschung räumt alle Welten auf, gemeinsame bleiben den anderen', async () => { const solo = await one(A, 'new_world()'); await as(A, 'select delete_my_account()'); const ids = (await db.query<{ id: string }>('select id from worlds')).rows.map(r => r.id); expect(ids).not.toContain(solo); expect(ids).toContain(old); expect(ids).toContain(neu); expect((await db.query('select 1 from step_days where user_id=$1', [A])).rows).toEqual([]); expect((await as(B, `select id from events where world_id='${old}'`)).length).toBe(3) })
})
