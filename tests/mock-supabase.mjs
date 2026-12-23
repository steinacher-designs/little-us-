// Kleiner Supabase-Ersatz für End-to-End-Tests: echte Migrationen in PGlite, REST- und Auth-Teilmenge, kein Realtime.
import { PGlite } from '@electric-sql/pglite'
import { createServer } from 'node:http'
import { readFileSync } from 'node:fs'
import { randomUUID } from 'node:crypto'
const db = new PGlite(), users = new Map(), files = new Map()
await db.exec(`create role anon; create role authenticated; create schema auth; create schema storage; grant usage on schema auth, storage, public to anon, authenticated; create table auth.users(id uuid primary key);
 create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('app.uid', true), '')::uuid $$; create table storage.buckets(id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]); create table storage.objects(bucket_id text, name text);
 create function storage.foldername(n text) returns text[] language sql immutable as $$ select (string_to_array(n,'/'))[1:array_length(string_to_array(n,'/'),1)-1] $$; create publication supabase_realtime;`)
for (const f of ['0001_init', '0002_realtime_storage']) await db.exec(readFileSync(new URL(`../supabase/migrations/${f}.sql`, import.meta.url), 'utf8'))
let lock = Promise.resolve(); const as = (u, sql, p = []) => { const r = lock.then(async () => { await db.exec(`set role ${u ? 'authenticated' : 'anon'}; select set_config('app.uid','${u ?? ''}',false)`); try { return await db.query(sql, p) } finally { await db.exec('reset role') } }); lock = r.catch(() => {}); return r }
const b64 = o => Buffer.from(JSON.stringify(o)).toString('base64url'), session = u => { const exp = Math.floor(Date.now() / 1000) + 3600; return { access_token: `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub: u.id, exp, role: 'authenticated' })}.x`, token_type: 'bearer', expires_in: 3600, expires_at: exp, refresh_token: 'r-' + u.id, user: { id: u.id, email: u.email, aud: 'authenticated', app_metadata: {}, user_metadata: {}, created_at: '2026-01-01' } } }
createServer(async (q, r) => {
  const H = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*', 'access-control-expose-headers': '*' }, send = (c, b) => { r.writeHead(c, { ...H, 'content-type': 'application/json' }); r.end(b === undefined ? '' : JSON.stringify(b)) }
  if (q.method === 'OPTIONS') return send(200, {}); const chunks = []; for await (const c of q) chunks.push(c); const raw = Buffer.concat(chunks), url = new URL(q.url, 'http://x'), P = url.pathname; let body = {}; try { body = JSON.parse(raw.toString() || '{}') } catch { /* Datei */ }
  const tk = (q.headers.authorization ?? '').split('.')[1]; let uid = null; try { uid = JSON.parse(Buffer.from(tk, 'base64url')).sub } catch { /* anon */ }
  try {
    if (P === '/auth/v1/signup') { if (users.has(body.email)) return send(422, { msg: 'User already registered' }); const u = { id: randomUUID(), email: body.email, pw: body.password }; users.set(u.email, u); await db.query('insert into auth.users values ($1)', [u.id]); return send(200, session(u)) }
    if (P === '/auth/v1/token') { const u = body.refresh_token ? [...users.values()].find(x => 'r-' + x.id === body.refresh_token) : users.get(body.email); return u && (body.refresh_token || u.pw === body.password) ? send(200, session(u)) : send(400, { error: 'invalid_grant', error_description: 'Invalid login credentials', msg: 'Invalid login credentials' }) }
    if (P.startsWith('/auth/')) return send(200, {})
    if (P.startsWith('/storage/v1/object/photos/')) { const k = P.split('/photos/')[1]; if (q.method === 'GET') { r.writeHead(200, { ...H, 'content-type': 'image/jpeg' }); return r.end(files.get(k)) } files.set(k, raw); return send(200, { Key: k }) }
    if (P.startsWith('/storage/')) return send(200, q.method === 'DELETE' ? (body.prefixes ?? []).map(n => (files.delete(n), { name: n })) : [...files.keys()].filter(k => k.startsWith(body.prefix ?? '~')).map(k => ({ name: k.split('/').pop() })))
    if (P.startsWith('/rest/v1/rpc/')) { const f = P.split('/').pop(), k = Object.keys(body), v = k.map(x => typeof body[x] === 'object' && body[x] ? JSON.stringify(body[x]) : body[x]); const x = await as(uid, `select public.${f}(${k.map((n, i) => `${n} => $${i + 1}`).join()}) v`, v); return send(200, x.rows[0].v) }
    const t = P.split('/').pop(); if (q.method === 'POST') { for (const x of [].concat(body)) await as(uid, `insert into public.${t} (${Object.keys(x).join()}) values (${Object.keys(x).map((_, i) => '$' + (i + 1)).join()})`, Object.values(x).map(v => typeof v === 'object' ? JSON.stringify(v) : v)); return send(201) }
    const w = [], a = []; for (const [k, v] of url.searchParams) { const m = /^(eq|gt)\.(.*)$/.exec(v); if (m && k !== 'select') { a.push(m[2]); w.push(`${k} ${m[1] === 'eq' ? '=' : '>'} $${a.length}`) } } const o = url.searchParams.get('order')?.split(',').map(s => s.split('.')[0]).join()
    const x = await as(uid, `select ${url.searchParams.get('select') ?? '*'} from public.${t} ${w.length ? 'where ' + w.join(' and ') : ''} ${o ? 'order by ' + o : ''} limit ${+(url.searchParams.get('limit') ?? 1000)} offset ${+(url.searchParams.get('offset') ?? 0)}`, a); return send(200, x.rows.map(z => { const c = { ...z }; if (c.day instanceof Date) c.day = c.day.toISOString().slice(0, 10); return c }))
  } catch (e) { send(400, { message: e.message, code: e.code }) }
}).listen(5300, () => console.log('mock bereit'))
