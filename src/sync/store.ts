/**
 * Zentraler Zustand. Zwei streng getrennte Räume:
 *   cloud  – echte Welten (Supabase), allein oder mit bis zu sechs Personen. Nur echte Schritte: Health, Handysensor, manuell Eingetragenes.
 *   test   – Testwelt auf diesem Gerät mit simulierter Aktivität. Wird nie hochgeladen.
 */
import { GAME } from '../config/game'
import { apply, emptyWorld } from '../engine/reducer'
import { buildActivity, type Activity } from '../engine/activity'
import { weatherAt } from '../engine/story'
import { activeMembers, balance, due, worldTotal } from '../engine/sim'
import { addDays, dayKey, uid } from '../engine/rng'
import type { EventData, EventType, GameEvent, StepDay, Workout, World } from '../engine/types'
import type { Season } from '../art/flora'
import type { Weather } from '../art/scene'
import { db } from './db'
import { configured, remote, type HealthStatus, type WorldInfo } from './remote'

export interface Settings { weather: boolean; place: string; lat: number | null; lon: number | null; early: boolean; notify: { partner: boolean; birth: boolean; daily: boolean }; push: boolean; pet: string | null; motion: boolean; panel: boolean | null }
const DEFAULTS: Settings = { weather: false, place: '', lat: null, lon: null, early: true, notify: { partner: true, birth: true, daily: false }, push: false, pet: null, motion: true, panel: null }
export interface State {
  ready: boolean; mode: 'none' | 'test' | 'cloud'; me: string; worldId: string | null; world: World; activity: Activity; total: number; balance: number
  days: StepDay[]; workouts: Workout[]; pending: number; online: boolean; live: boolean; syncing: boolean; syncError: string | null; lastSync: number | null
  settings: Settings; now: number; weather: Weather; env: { hour?: number; season?: Season; weather?: Weather }; toasts: { id: string; text: string }[]; health: HealthStatus | null; worlds: WorldInfo[]; update: boolean
}
let confirmed = emptyWorld(), pending: GameEvent[] = [], lastSeq = 0, offset = 0, unsub: (() => void) | null = null, space = '', outbox: Record<string, Workout & { deleted?: boolean }> = {}, lines: string[] = [], actCursor: string | null = null, who = '', loading = false
let last: { name: string; goal: number } | null = null
/** Name und Ziel aus der zuletzt offenen Welt, damit man sie in der nächsten nicht neu eintippt */
export const lastProfile = () => last
export let S: State = { ready: false, mode: 'none', me: '', worldId: null, world: emptyWorld(), activity: {}, total: 0, balance: 0, days: [], workouts: [], pending: 0, online: typeof navigator === 'undefined' ? true : navigator.onLine, live: false, syncing: false, syncError: null, lastSync: null, settings: DEFAULTS, now: Date.now(), weather: 'klar', env: {}, toasts: [], health: null, worlds: [], update: false }
const subs = new Set<() => void>()
export const subscribe = (f: () => void) => { subs.add(f); return () => { subs.delete(f) } }
const set = (p: Partial<State>) => { S = { ...S, ...p }; subs.forEach(f => f()) }
export const now = () => Date.now() + offset
export const toast = (text: string) => { const id = uid(); set({ toasts: [...S.toasts.slice(-2), { id, text }] }); setTimeout(() => set({ toasts: S.toasts.filter(t => t.id !== id) }), 3600) }

/** Ansicht = bestätigter Stand + eigene, noch nicht bestätigte Ereignisse */
function rebuild(p: Partial<State> = {}) {
  const world = pending.length ? pending.reduce(apply, structuredClone(confirmed)) : structuredClone(confirmed)
  const days = p.days ?? S.days, workouts = p.workouts ?? S.workouts, activity = buildActivity(days, workouts, world.retags), total = worldTotal(world, activity)
  set({ ...p, world, activity, total, balance: balance(world, total), pending: pending.length + Object.keys(outbox).length + lines.length, now: now() })
}
const persist = (e: GameEvent[]) => db.putEvents(space, e).catch(() => set({ syncError: 'Der lokale Speicher ist voll oder gesperrt.' }))

export function dispatch<T extends EventType>(type: T, data: EventData[T], id = uid()): boolean {
  if (S.mode === 'none' || loading) return false
  const e = { id, type, at: now(), by: S.me, data } as GameEvent
  const probe = apply(structuredClone(S.world), e), why = probe.rejected.find(r => r.id === id)
  if (why) { toast(why.reason); return false }
  if (S.mode === 'test') { e.seq = ++lastSeq; apply(confirmed, e) } else pending.push(e)
  void persist([e]); rebuild(); if (S.mode === 'cloud') queueSync()
  return true
}
/** Guthaben wird beim Auslösen geprüft. Kaufen beide offline gleichzeitig, wird das Guthaben kurz negativ statt etwas wegzunehmen. */
export function spend<T extends EventType>(price: number, type: T, data: EventData[T]): boolean {
  if (S.balance < price) { toast(`Dafür fehlen noch ${(price - S.balance).toLocaleString('de-DE')} Life Points.`); return false }
  return dispatch(type, data)
}
function runDue() {
  if (S.mode === 'none' || loading || !S.world.members[S.me]) return
  for (let i = 0; i < 4; i++) {
    const ev = due(S.world, S.activity, now(), S.me); if (!ev.length) return
    for (const e of ev) if (S.mode === 'test') { e.seq = ++lastSeq; apply(confirmed, e) } else if (!pending.some(p => p.id === e.id)) pending.push(e)
    void persist(ev); rebuild()
  }
  if (S.mode === 'cloud') queueSync()
}

// ───────── Aktivität ─────────
const saveAct = () => Promise.all([db.set(space + ':days', S.days), db.set(space + ':workouts', S.workouts), db.set(space + ':act', { outbox, lines, actCursor, who })]).catch(() => {})
function mergeActivity(days: StepDay[], ws: Workout[], gone: string[] = []) {
  const D = new Map(S.days.map(d => [d.user + d.day, d])); for (const d of days) D.set(d.user + d.day, d)
  const W = new Map(S.workouts.map(w => [w.user + w.id, w])); for (const w of ws) W.set(w.user + w.id, w)
  const g = new Set(gone); rebuild({ days: [...D.values()], workouts: [...W.values()].filter(w => !g.has(w.id)) }); void saveAct(); runDue()
}
/** Manuell erfasste Aktivität. Überschneidet sie sich mit einer Aufzeichnung aus Apple Health, zählt nur eine von beiden. */
export async function addWorkout(w: { sport: string; start: number; mins: number; dist?: number }) {
  const end = w.start + w.mins * 6e4
  const x: Workout = { id: 'm-' + uid(), user: S.me, sport: w.sport, start: w.start, end, mins: w.mins, day: dayKey(w.start), dist: w.dist, source: S.mode === 'test' ? 'Simulation' : 'Manuell', manual: true }
  if (S.mode === 'cloud') outbox[x.id] = x
  mergeActivity([], [x]); if (S.mode === 'cloud') queueSync()
  const r = S.activity[S.me]?.[x.day!]?.workouts.find(v => v.id === x.id)
  toast(r?.duplicate ? 'Diese Einheit ist schon aus Apple Health bekannt und zählt nur einmal.' : `Gespeichert. +${(r?.bonus ?? 0).toLocaleString('de-DE')} Life Points`)
}
export function removeWorkout(id: string) {
  const w = S.workouts.find(x => x.id === id); if (!w || w.user !== S.me) return
  if (S.mode === 'cloud') outbox[id] = { ...w, deleted: true }
  rebuild({ workouts: S.workouts.filter(x => x !== w) }); void saveAct(); if (S.mode === 'cloud') queueSync()
}
/** Nur Testwelt. In der echten Welt wird simulierte Aktivität hier und nirgends sonst abgewiesen. */
export function simulate(users: string[], o: { steps?: number; sport?: string; mins?: number; dist?: number; day?: string }) {
  if (S.mode !== 'test') throw new Error('Simulation ist nur in der Testwelt erlaubt')
  const t = now(), day = o.day ?? dayKey(t), days: StepDay[] = [], ws: Workout[] = []
  for (const u of users) {
    if (o.steps) { const old = S.days.find(d => d.user === u && d.day === day), h = old?.hours ? [...old.hours] : Array(24).fill(0), hr = o.day ? 0 : new Date(t).getHours(); if (o.day) { const p = [0, 0, 0, 0, 0, 0, 2, 7, 9, 4, 3, 5, 9, 6, 3, 4, 7, 12, 11, 7, 5, 3, 2, 1]; p.forEach((v, i) => h[i] += Math.round(o.steps! * v / 100)) } else h[hr] += o.steps; days.push({ user: u, day, steps: (old?.steps ?? 0) + o.steps, hours: h }) }
    if (o.sport) { const m = o.mins ?? 45, end = o.day ? new Date(day + 'T18:00').getTime() : t; ws.push({ id: 'sim-' + uid(), user: u, sport: o.sport, start: end - m * 6e4, end, mins: m, day, dist: o.dist, source: 'Simulation', steps: 0 }) }
  }
  mergeActivity(days, ws)
}
export function skipDays(n: number, activity: number) {
  if (S.mode !== 'test') return
  for (let i = 0; i < n; i++) { const d = dayKey(now()); for (const m of Object.values(S.world.members)) if (!S.days.some(x => x.user === m.id && x.day === d && x.steps > 0) || activity > 0) { const st = Math.round(m.goal * activity * (.8 + Math.random() * .4)); if (st) simulate([m.id], { steps: st, day: d }); else if (!S.days.some(x => x.user === m.id && x.day === d)) mergeActivity([{ user: m.id, day: d, steps: 0, hours: Array(24).fill(0) }], []) } offset += 864e5 }
  void db.set(space + ':offset', offset); rebuild(); runDue()
}
export const setEnv = (e: State['env']) => { set({ env: { ...S.env, ...e } }) }

/** Schritte eines Tages von Hand. Ersetzt den bisherigen manuellen Wert; gegenüber Apple Health zählt der höhere, nie die Summe. */
export function addSteps(day: string, steps: number) {
  const old = S.days.find(d => d.user === S.me && d.day === day)
  if (S.mode === 'cloud') { lines.push(`S|${day}|${Math.round(steps)}|manuell`); mergeActivity([{ user: S.me, day, steps: Math.max(old?.steps ?? 0, steps), hours: old?.hours }], []); queueSync() }
  else mergeActivity([{ user: S.me, day, steps: Math.max(old?.steps ?? 0, steps), hours: old?.hours }], [])
  toast(old && old.steps >= steps ? 'Es ist schon ein höherer Wert vorhanden.' : 'Schritte gespeichert.')
}
/** Vom Handy gezählte Tageswerte. Je Quelle gilt immer nur der höchste Stand eines Tages, Quellen werden nie addiert. */
export function addCounted(days: [string, number][], source: string) {
  const out: StepDay[] = []
  for (const [day, n] of days) {
    if (!(n > 0)) continue; const old = S.days.find(d => d.user === S.me && d.day === day), v = Math.min(200_000, Math.round(n)), head = `S|${day}|`, tail = `|${source}`
    if (S.mode === 'cloud') lines = [...lines.filter(l => !(l.startsWith(head) && l.endsWith(tail))), head + v + tail]
    if (!old || old.steps < v) out.push({ user: S.me, day, steps: v, hours: old?.hours })
  }
  mergeActivity(out, []); if (S.mode === 'cloud') queueSync(900)
}
/** Ergebnistext des Kurzbefehls aus der Zwischenablage übernehmen (Alternative ohne Automation) */
export async function pasteHealth(text: string) { const r = await remote.ingest(text); queueSync(0); return r }
export async function loadHealthStatus() { if (S.mode !== 'cloud') return; try { set({ health: await remote.healthStatus() }) } catch { /* offline: letzter Stand bleibt */ } }
export const newHealthKey = async () => { const k = await remote.issueKey(); await loadHealthStatus(); return k }
export const revokeHealthKey = async () => { await remote.revokeKey(); set({ health: null }) }

// ───────── Web-Push (iPhone: nur in der installierten PWA) ─────────
const VAPID = import.meta.env.VITE_VAPID_PUBLIC_KEY as string | undefined
export const pushPossible = () => !!VAPID && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window
export async function enablePush(on: boolean) {
  const reg = await navigator.serviceWorker.ready; let sub = await reg.pushManager.getSubscription()
  if (!on) { if (sub) { await remote.dropPush(sub.endpoint).catch(() => {}); await sub.unsubscribe() } saveSettings({ push: false }); return }
  if (await Notification.requestPermission() !== 'granted') { toast('Mitteilungen sind für little us. in den iPhone-Einstellungen ausgeschaltet.'); return }
  const raw = atob(VAPID!.replace(/-/g, '+').replace(/_/g, '/')); sub ??= await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: Uint8Array.from(raw, c => c.charCodeAt(0)) })
  await remote.savePush(S.me, sub.toJSON(), S.settings.notify); saveSettings({ push: true }); toast('Mitteilungen sind eingeschaltet.')
}

// ───────── Synchronisierung ─────────
let timer: ReturnType<typeof setTimeout> | undefined, busy = false, again = false, fails = 0
export function queueSync(ms = 250) { clearTimeout(timer); timer = setTimeout(() => void sync(), ms) }
export async function sync() {
  if (S.mode !== 'cloud' || !S.worldId || loading) return
  if (busy) { again = true; return }
  busy = true; const w = S.worldId, sp = space; set({ syncing: true })
  try {
    for (const k of await db.keys(sp + ':up:')) { const b = await db.get<Blob>(k); if (b) await remote.uploadPhoto(k.slice((sp + ':up:').length), b); await db.del(k) }
    if (sp !== space) return
    const news = pending.find(e => e.type === 'chat' || e.type === 'gift' || e.type === 'note' || e.type === 'birth')?.type
    if (pending.length) { await remote.push(w, [...pending]); if (sp !== space) return }
    if (news && configured) void remote.notify(news === 'birth' ? 'birth' : 'partner', w).catch(() => {})
    const got = await remote.pull(w, lastSeq); if (sp !== space) return
    if (got.length) {
      const before = new Set(confirmed.rejected.map(r => r.id)); for (const e of got) apply(confirmed, e)
      lastSeq = got.at(-1)!.seq!; const ids = new Set(got.map(e => e.id)); pending = pending.filter(e => !ids.has(e.id)); const seq = lastSeq; await db.putEvents(sp, got).catch(() => set({ syncError: 'Der lokale Speicher ist voll oder gesperrt.' })); await db.set(sp + ':seq', seq); if (sp !== space) return
      for (const r of confirmed.rejected) if (!before.has(r.id) && got.some(e => e.id === r.id && e.by === S.me && !/^(ms|st|birth):/.test(e.id))) toast(r.reason)
    }
    if (S.workouts.some(x => x.source === 'Simulation')) throw new Error('Simulierte Daten in echter Welt')   // Sicherheitsnetz
    if (lines.length) { const l = [...lines]; await remote.ingest(l.join('\n')); if (sp !== space) return; lines = lines.filter(x => !l.includes(x)) }
    if (Object.keys(outbox).length) { const ob = { ...outbox }; await remote.saveWorkouts(Object.values(ob)); if (sp !== space) return; for (const k in ob) if (outbox[k] === ob[k]) delete outbox[k] }
    const users = [...new Set([S.me, ...activeMembers(confirmed).map(m => m.id)])].sort(), key = users.join(), a = await remote.pullActivity(key === who ? actCursor : null, users); if (sp !== space) return; actCursor = a.cursor; who = key;   // kommt jemand dazu, einmal alles holen
    mergeActivity(a.days.filter(d => !(d.user === S.me && lines.some(l => l.includes(d.day)))), a.workouts.filter(x => !outbox[x.id]), a.gone)
    fails = 0; set({ syncError: null, lastSync: Date.now() }); rebuild(); if (Date.now() - worldsAt > 6e4 || !S.worlds.length) await loadWorlds()
  } catch (e) { if (sp !== space) return; fails++; set({ syncError: S.online ? String((e as Error).message ?? e) : null }); queueSync(Math.min(300_000, 4000 * 2 ** Math.min(fails, 6))) }
  finally { busy = false; set({ syncing: false }); if (again) { again = false; queueSync() } }
}

// ───────── Räume öffnen ─────────
async function load(sp: string) {
  space = sp; confirmed = emptyWorld(); pending = []; lastSeq = 0
  const ev = await db.events<GameEvent>(sp).catch(() => [] as GameEvent[])
  const done = ev.filter(e => e.seq).sort((a, b) => a.seq! - b.seq!); for (const e of done) apply(confirmed, e); lastSeq = done.at(-1)?.seq ?? 0; pending = ev.filter(e => !e.seq).sort((a, b) => a.at - b.at)
  offset = sp === 'test' ? (await db.get<number>('test:offset').catch(() => 0)) ?? 0 : 0
  const act = await db.get<{ outbox: typeof outbox; lines: string[]; actCursor: string | null; who?: string }>(sp + ':act').catch(() => undefined); outbox = act?.outbox ?? {}; lines = act?.lines ?? []; actCursor = act?.actCursor ?? null; who = act?.who ?? ''
  const st = await db.get<Settings>(sp + ':settings').catch(() => undefined)
  return { days: (await db.get<StepDay[]>(sp + ':days').catch(() => [])) ?? [], workouts: (await db.get<Workout[]>(sp + ':workouts').catch(() => [])) ?? [], settings: { ...DEFAULTS, ...st, notify: { ...DEFAULTS.notify, ...st?.notify } } }
}
export async function openTest(seed?: () => void) {
  unsub?.(); unsub = null; const d = await load('test'); void db.set('mode', 'test')
  rebuild({ mode: 'test', me: 'a', worldId: null, ...d, env: {}, syncError: null }); if (!Object.keys(S.world.members).length) seed?.(); runDue(); void backup()
}
/** In der Testwelt zwischen beiden Personen wechseln */
export const playAs = (id: string) => { if (S.mode === 'test') set({ me: id }) }
export async function openCloud(worldId: string, me: string) {
  if (loading) return
  loading = true; clearTimeout(timer); const booting = !S.ready, m0 = S.world.members[S.me]; if (S.mode === 'cloud' && m0) last = { name: m0.name, goal: m0.goal }
  // noch nicht gesendete eigene Aktivität gehört zur Person, nicht zur Welt: sie wandert mit
  const old = space, carry = S.mode === 'cloud' && S.me === me && old !== 'w' + worldId + me ? { lines, outbox } : null
  try {
    if (!booting) set({ ready: false }); unsub?.(); unsub = null; const d = await load('w' + worldId + me); await db.set('mode', 'cloud').catch(() => {}); await db.set('cloud', { worldId, me }).catch(() => {})
    const worlds = await db.get<WorldInfo[]>('worlds:' + me).catch(() => undefined) ?? []
    if (carry && (carry.lines.length || Object.keys(carry.outbox).length)) { lines = [...carry.lines, ...lines]; outbox = { ...carry.outbox, ...outbox }; await db.set(space + ':act', { outbox, lines, actCursor, who }).catch(() => {}); const o = await db.get<object>(old + ':act').catch(() => undefined); await db.set(old + ':act', { ...o, outbox: {}, lines: [] }).catch(() => {}) }
    worldsAt = 0; rebuild({ mode: 'cloud', me, worldId, ...d, env: {}, health: null, lastSync: null, syncError: null, worlds, ...(booting ? {} : { ready: true }) })
  } finally { loading = false; if (!booting && !S.ready) set({ ready: true }) }
  unsub = remote.subscribe(worldId, () => queueSync(80), live => { set({ live }); if (live) queueSync(80) })
  void sync().then(() => { runDue(); void loadHealthStatus(); void backup() })
}
// ───────── Welten ─────────
let worldsAt = 0
export async function loadWorlds() {
  if (S.mode !== 'cloud') return; const me = S.me, id = S.worldId, L = await remote.worlds(me); if (S.me !== me || S.mode !== 'cloud') return
  worldsAt = Date.now(); set({ worlds: L }); void db.set('worlds:' + me, L).catch(() => {})
  if (id === S.worldId && !loading && !L.some(w => w.id === id)) { toast('Du bist in dieser Welt nicht mehr dabei.'); if (L[0]) await openCloud(L[0].id, me); else await closeWorld() }   // auf einem anderen Gerät verlassen
}
export async function switchWorld(id: string) { if (id !== S.worldId) await openCloud(id, S.me) }
export async function newWorld() { await openCloud(await remote.createWorld(), S.me) }
export async function joinWorld(code: string) { const id = await remote.join(code); if (!id) throw new Error('Dieser Code ist ungültig oder abgelaufen.'); if (id === S.worldId) toast('In dieser Welt bist du schon.'); else await openCloud(id, S.me) }
/** Eigene Life Points in einer Welt; sie bleiben den Tieren als anonyme Summe erhalten */
async function myShare(id: string): Promise<number | null> {
  const w = id === S.worldId ? S.world : (await remote.pull(id, 0)).reduce(apply, emptyWorld()), m = w.members[S.me]; if (!m || m.left) return null
  const a = id === S.worldId ? S.activity : buildActivity(S.days.filter(d => d.user === S.me), S.workouts.filter(x => x.user === S.me), w.retags); return Object.values(a[S.me] ?? {}).filter(d => d.day >= dayKey(m.joinedAt)).reduce((t, d) => t + Math.max(0, d.lp), 0)
}
async function sayGoodbye(id: string) { const lp = await myShare(id); if (lp != null) await remote.push(id, [{ id: `leave:${S.me}:${uid()}`, type: 'leave', at: Date.now(), by: S.me, data: { lp } }]) }
export async function leaveWorld() {
  const id = S.worldId!, me = S.me, sp = space; await sync(); if (S.syncError || S.pending) throw new Error('Bitte zuerst eine Internetverbindung herstellen.')
  await sayGoodbye(id); await remote.leave(id); const rest = S.worlds.filter(w => w.id !== id); await db.set('worlds:' + me, rest).catch(() => {})
  if (rest[0]) await openCloud(rest[0].id, me); else { await db.del('cloud'); await closeWorld() } await db.wipe(sp)
}
export async function closeWorld() { unsub?.(); unsub = null; space = ''; confirmed = emptyWorld(); pending = []; offset = 0; await db.set('mode', 'none'); rebuild({ mode: 'none', me: '', worldId: null, days: [], workouts: [], env: {}, worlds: [], health: null }) }
export async function resetTest() { await db.wipe('test'); await closeWorld() }
export async function logout() { if (S.settings.push) await enablePush(false).catch(() => {}); await remote.signOut(); await db.del('cloud'); await closeWorld() }
export async function deleteAccount() {
  const me = S.me; await sync(); if (S.syncError) throw new Error('Bitte zuerst eine Internetverbindung herstellen.')
  await loadWorlds(); const all = S.worlds.map(w => w.id)
  for (const id of all) await sayGoodbye(id)                                              // nur eine anonyme Summe bleibt, damit kein Tier schrumpft
  await remote.deleteAccount(all, me); for (const id of all) await db.wipe('w' + id + me); await db.del('worlds:' + me); await db.del('cloud'); await closeWorld()
}
export const saveSettings = (p: Partial<Settings>) => {
  const settings = { ...S.settings, ...p }; set({ settings }); void db.set(space + ':settings', settings)
  if (p.notify && settings.push && S.mode === 'cloud') void enablePush(true).catch(() => {})
  if (p.weather !== undefined || p.lat !== undefined) void loadWeather()
}

// ───────── Fotos ─────────
export async function storePhoto(file: Blob): Promise<string> {
  const url = URL.createObjectURL(file); try {
    const im = new Image(); await new Promise((r, j) => { im.onload = r; im.onerror = () => j(new Error('Dieses Bildformat kann nicht gelesen werden.')); im.src = url })
    const k = Math.min(1, GAME.chat.maxPhotoEdge / Math.max(im.width, im.height)), c = document.createElement('canvas'); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k); c.getContext('2d')!.drawImage(im, 0, 0, c.width, c.height)   // entfernt auch Orts-Metadaten
    const b = await new Promise<Blob>((r, j) => c.toBlob(x => x ? r(x) : j(new Error('Foto konnte nicht verarbeitet werden.')), 'image/jpeg', .82))
    const path = S.mode === 'cloud' ? `${S.worldId}/${S.me}/${uid()}.jpg` : 'lokal/' + uid(); await db.set(space + ':photo:' + path, b); if (S.mode === 'cloud') { await db.set(space + ':up:' + path, b) } return path
  } finally { URL.revokeObjectURL(url) }
}
const urls = new Map<string, Promise<string>>()
export const photoUrl = (path: string) => { let u = urls.get(path); if (!u) { u = (async () => { let b = await db.get<Blob>(space + ':photo:' + path); if (!b) { b = await remote.photo(path); void db.set(space + ':photo:' + path, b) } return URL.createObjectURL(b!) })(); u.catch(() => urls.delete(path)); urls.set(path, u) } return u }

// ───────── Sicherung ─────────
const snapshot = async () => ({ app: 'little-us', v: 1, space: S.mode, at: Date.now(), events: await db.events<GameEvent>(space), days: S.days, workouts: S.workouts, offset })
export async function backup() {
  if (S.mode === 'none') return; const k = space + ':backup:' + dayKey(Date.now()); if (await db.get(k).catch(() => true)) return
  await db.set(k, await snapshot()).catch(() => {}); const ks = (await db.keys(space + ':backup:')).sort(); for (const o of ks.slice(0, -GAME.backup.keepDays)) await db.del(o)
}
export const backups = async () => (await db.keys(space + ':backup:')).map(k => k.split(':backup:')[1]).sort().reverse()
export const exportData = async () => JSON.stringify(await snapshot())
/** Wiederherstellen = fehlende Ereignisse ergänzen. Vorhandenes wird nie überschrieben. */
export async function restore(src: string) {
  const j = src.length < 12 ? await db.get<Awaited<ReturnType<typeof snapshot>>>(space + ':backup:' + src) : JSON.parse(src); if (j?.app !== 'little-us' || !Array.isArray(j.events)) throw new Error('Das ist keine Sicherung von little us.')
  if (j.space !== S.mode) throw new Error('Diese Sicherung gehört zu einem anderen Bereich (Testwelt oder echte Welt).')
  const have = new Set((await db.events<GameEvent>(space)).map(e => e.id)), miss = (j.events as GameEvent[]).filter(e => !have.has(e.id)).sort((a, b) => (a.seq ?? 1e15) - (b.seq ?? 1e15) || a.at - b.at)
  for (const e of miss) { if (S.mode === 'test') { e.seq = ++lastSeq; apply(confirmed, e) } else if (e.by === S.me) pending.push({ ...e, seq: undefined }) }
  await persist(S.mode === 'test' ? miss : pending); if (S.mode === 'test') { if (j.offset > offset) { offset = j.offset; void db.set('test:offset', offset) } mergeActivity(j.days ?? [], j.workouts ?? []) } else { rebuild(); queueSync() } return miss.length
}

// ───────── Wetter (optional, Open-Meteo, nur grobe Koordinaten des eingegebenen Orts) ─────────
export async function findPlace(q: string) { const r = await fetch('https://geocoding-api.open-meteo.com/v1/search?count=1&language=de&name=' + encodeURIComponent(q)); const j = await r.json(); const p = j.results?.[0]; return p ? { place: p.name as string, lat: Math.round(p.latitude * 10) / 10, lon: Math.round(p.longitude * 10) / 10 } : null }
export async function loadWeather() {
  const s = S.settings; if (!s.weather || s.lat == null) { set({ weather: weatherAt(now()) }); return }
  try { const j = await (await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${s.lat}&longitude=${s.lon}&current=weather_code,wind_speed_10m`)).json(), c = j.current.weather_code as number, v = j.current.wind_speed_10m as number; set({ weather: (c >= 71 && c <= 77) || c === 85 || c === 86 ? 'schnee' : c >= 51 ? 'regen' : v > 30 ? 'wind' : c >= 3 ? 'wolken' : 'klar' }) } catch { /* ohne Netz: letztes Wetter behalten */ }
}

let booted = false
export const announceUpdate = () => { if (!S.update) set({ update: true }) }
export async function boot() {
  if (booted) return; booted = true
  addEventListener('online', () => { set({ online: true }); queueSync() }); addEventListener('offline', () => set({ online: false, live: false }))
  const wake = () => { if (document.visibilityState === 'visible') { set({ now: now() }); runDue(); queueSync(); void loadHealthStatus(); void loadWeather(); void backup() } }
  document.addEventListener('visibilitychange', wake); setInterval(() => { if (document.visibilityState === 'visible') { set({ now: now() }); runDue() } }, 30_000); setInterval(() => { if (document.visibilityState === 'visible') { queueSync(); void loadWeather() } }, 9e5); setInterval(() => { if (document.visibilityState === 'visible' && S.mode === 'cloud' && S.online && !S.live) queueSync() }, 20_000)
  const mode = await db.get<string>('mode').catch(() => undefined)
  if (mode === 'test') await openTest(); else if (mode === 'cloud' && configured) { const c = await db.get<{ worldId: string; me: string }>('cloud'); if (c) await openCloud(c.worldId, c.me) }
  set({ ready: true }); void loadWeather()
}
