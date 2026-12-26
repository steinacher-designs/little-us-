/** Supabase-Anbindung. Alle Schreibwege sind idempotent; bei Netzfehlern bleibt die lokale Warteschlange bestehen. */
import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import type { GameEvent, StepDay, Workout } from '../engine/types'
const URL_ = import.meta.env.VITE_SUPABASE_URL as string | undefined, KEY = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined
export const configured = !!(URL_ && KEY)
export const supabase: SupabaseClient | null = configured ? createClient(URL_!, KEY!, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false } }) : null
export const endpoint = { url: URL_ ?? '', key: KEY ?? '' }
const sb = () => { if (!supabase) throw new Error('Backend nicht eingerichtet'); return supabase }
const ok = <T,>(r: { data: T; error: { message: string } | null }): T => { if (r.error) throw new Error(r.error.message); return r.data }
export interface IngestResult { ok: boolean; tage: number; trainings: number; uebersprungen: number; beispiel: string | null; meldung: string }
export interface HealthStatus { created: string; last: string | null; info: IngestResult | null }
export interface WorldInfo { id: string; names: string[] }
type Row = Record<string, unknown>
const PAGE = 1000

export const remote = {
  async user() { const { data } = await sb().auth.getSession(); return data.session?.user ?? null },
  async signUp(email: string, password: string) { const { data, error } = await sb().auth.signUp({ email, password }); if (error) throw error; return !!data.session },
  async signIn(email: string, password: string) { const { error } = await sb().auth.signInWithPassword({ email, password }); if (error) throw error },
  signOut: () => sb().auth.signOut({ scope: 'local' }),
  reset: async (email: string) => { const { error } = await sb().auth.resetPasswordForEmail(email); if (error) throw error },
  /** alle eigenen Welten, die älteste zuerst, mit den Namen der anderen */
  async worlds(me: string): Promise<WorldInfo[]> {
    const m = ok(await sb().from('world_members').select('world_id,user_id,joined_at').order('joined_at').limit(PAGE)) as { world_id: string; user_id: string }[], mine = [...new Set(m.filter(x => x.user_id === me).map(x => x.world_id))]
    const ev = mine.length ? ok(await sb().from('events').select('world_id,by,type,data,seq').in('type', ['join', 'member']).in('world_id', mine).order('seq').limit(PAGE)) as { world_id: string; by: string; data: { name?: string } }[] : [], name = new Map<string, string>(); for (const e of ev) if (e.data.name) name.set(e.world_id + e.by, e.data.name)
    return mine.map(id => ({ id, names: m.filter(x => x.world_id === id && x.user_id !== me).map(x => name.get(id + x.user_id) ?? 'jemand Neues') }))
  },
  createWorld: async () => ok(await sb().rpc('new_world')) as string,
  invite: async (world: string) => ok(await sb().rpc('invite_to', { p_world: world })) as string,
  join: async (code: string) => ok(await sb().rpc('join_with', { p_code: code })) as string | null,
  leave: async (world: string) => { ok(await sb().rpc('leave_world', { p_world: world })) },
  // Apple Kurzbefehle
  issueKey: async () => ok(await sb().rpc('issue_health_key')) as string,
  revokeKey: async () => { ok(await sb().rpc('revoke_health_key')) },
  healthStatus: async () => ok(await sb().rpc('health_status')) as HealthStatus | null,
  ingest: async (text: string) => ok(await sb().rpc('ingest_mine', { p_text: text })) as IngestResult,
  saveWorkouts: async (w: unknown[]) => { ok(await sb().rpc('save_workouts', { p: w })) },
  // Web-Push (optional, Supabase Edge Function „notify“)
  savePush: async (user: string, sub: PushSubscriptionJSON, prefs: unknown) => { ok(await sb().from('push_subs').upsert({ endpoint: sub.endpoint, user_id: user, keys: sub.keys, prefs, updated_at: new Date().toISOString() })) },
  dropPush: async (endpoint: string) => { ok(await sb().from('push_subs').delete().eq('endpoint', endpoint)) },
  notify: async (kind: string, world: string) => { await sb().functions.invoke('notify', { body: { kind, world } }) },
  async pull(world: string, since: number): Promise<GameEvent[]> {
    const out: GameEvent[] = []
    for (;;) {
      const rows = ok(await sb().from('events').select('id,seq,type,data,by,at').eq('world_id', world).gt('seq', out.at(-1)?.seq ?? since).order('seq').limit(PAGE)) as GameEvent[]
      out.push(...rows); if (rows.length < PAGE) return out
    }
  },
  async push(world: string, ev: GameEvent[]) {
    for (let i = 0; i < ev.length; i += 100) ok(await sb().from('events').insert(ev.slice(i, i + 100).map(e => ({ world_id: world, seq: 0, id: e.id, type: e.type, data: e.data, by: e.by, at: Math.round(e.at) }))))
  },
  async pullActivity(since: string | null, users: string[]) {
    const page = async (t: string, cols: string) => { const out: Row[] = []; for (;;) { let q = sb().from(t).select(cols).in('user_id', users).order('updated_at').order(t === 'workouts' ? 'id' : 'day').range(out.length, out.length + PAGE - 1); if (since) q = q.gt('updated_at', since); const rows = ok(await q) as unknown as Row[]; out.push(...rows); if (rows.length < PAGE) return out } }
    const [d, w] = await Promise.all([page('step_days', 'user_id,day,steps,hours,updated_at'), page('workouts', 'user_id,id,sport,start_ms,end_ms,mins,day,dist,steps,source,manual,deleted,updated_at')])
    const cur = [...d, ...w].reduce((m, r) => (r.updated_at as string) > m ? r.updated_at as string : m, since ?? '')
    return {
      cursor: cur ? new Date(new Date(cur).getTime() - 120_000).toISOString() : null,   // Überlappung für gleichzeitige Transaktionen
      days: d.map(r => ({ user: r.user_id, day: r.day, steps: r.steps, hours: r.hours ?? undefined }) as StepDay),
      workouts: w.filter(r => !r.deleted).map(r => ({ user: r.user_id, id: r.id, sport: r.sport, start: r.start_ms, end: r.end_ms, mins: r.mins ?? undefined, day: r.day, dist: r.dist ?? undefined, steps: r.steps ?? undefined, source: r.source, manual: r.manual }) as Workout),
      gone: w.filter(r => r.deleted).map(r => r.id as string),
    }
  },
  subscribe(world: string, onChange: (what: 'events' | 'activity') => void, onState: (up: boolean) => void) {
    const ch = sb().channel('welt-' + world)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'events', filter: `world_id=eq.${world}` }, () => onChange('events'))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'step_days' }, () => onChange('activity'))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'workouts' }, () => onChange('activity'))
      .subscribe(s => onState(s === 'SUBSCRIBED'))
    return () => { void sb().removeChannel(ch) }
  },
  uploadPhoto: async (path: string, blob: Blob) => { const { error } = await sb().storage.from('photos').upload(path, blob, { contentType: 'image/jpeg' }); if (error && !/exists|duplicate/i.test(error.message)) throw error },
  photo: async (path: string) => { const { data, error } = await sb().storage.from('photos').download(path); if (error) throw error; return data },
  async deleteAccount(worlds: string[], me: string) {
    for (const world of worlds) for (;;) { const { data, error } = await sb().storage.from('photos').list(`${world}/${me}`, { limit: 100 }); if (error) throw error; if (!data.length) break; const r = await sb().storage.from('photos').remove(data.map(f => `${world}/${me}/${f.name}`)); if (r.error) throw r.error; if (!r.data?.length) throw new Error('Fotos konnten nicht gelöscht werden') }
    ok(await sb().rpc('delete_my_account')); await sb().auth.signOut({ scope: 'local' })
  },
}
