/** Eigener Schrittzähler (Bewegungssensor, solange die App offen ist) und Brücke zur Android-App. */
import { StepCounter } from '../engine/steps'
import { dayKey } from '../engine/rng'
import { S, addCounted, toast } from './store'
import { db } from './db'

// ───────── In der App mitzählen ─────────
export const walk = { on: false, steps: 0, since: 0, awake: false, moved: false }
const subs = new Set<() => void>(); export const onWalk = (f: () => void) => { subs.add(f); return () => { subs.delete(f) } }; const tell = () => subs.forEach(f => f())
type Lock = { release(): Promise<void>; addEventListener(t: 'release', f: () => void): void }
let c = new StepCounter(), base = 0, day = '', me = '', saved = 0, lock: Lock | null = null, timer: ReturnType<typeof setInterval> | undefined, events = 0
const key = () => `zaehler:${S.mode}:${me}:${day}`
export const canCount = () => typeof DeviceMotionEvent !== 'undefined'
const hear = (e: DeviceMotionEvent) => { const g = e.accelerationIncludingGravity; if (!g || g.x == null) return; events++; const n = c.add(e.timeStamp, g.x, g.y ?? 0, g.z ?? 0); if (n !== walk.steps - saved) { walk.steps = saved + n; tell() } }
let done = 0
async function save() { if (!me || me !== S.me) return; const n = c.steps - done; if (n > 0) { done = c.steps; base += n; await db.set(key(), base).catch(() => {}); addCounted([[day, base]], 'zaehler') } const d = dayKey(Date.now()); if (d !== day) { day = d; base = await db.get<number>(key()).catch(() => 0) ?? 0 } }
async function wake() { try { const w = (navigator as unknown as { wakeLock?: { request(t: 'screen'): Promise<Lock> } }).wakeLock; if (!w || lock) return; lock = await w.request('screen'); walk.awake = true; lock.addEventListener('release', () => { lock = null; walk.awake = false; tell() }) } catch { walk.awake = false } tell() }
const vis = () => { if (!walk.on) return; if (document.visibilityState === 'visible') void wake(); else void save() }
export async function startWalk() {
  if (walk.on) return
  const ask = (DeviceMotionEvent as unknown as { requestPermission?: () => Promise<string> }).requestPermission
  if (ask) { let r = 'denied'; try { r = await ask.call(DeviceMotionEvent) } catch { /* abgelehnt */ } if (r !== 'granted') { toast('Ohne Zugriff auf Bewegung kann die App nicht mitzählen.'); return } }
  me = S.me; day = dayKey(Date.now()); base = await db.get<number>(key()).catch(() => 0) ?? 0; c = new StepCounter(); saved = 0; done = 0; events = 0
  Object.assign(walk, { on: true, steps: 0, since: Date.now(), moved: false }); addEventListener('devicemotion', hear); document.addEventListener('visibilitychange', vis); addEventListener('pagehide', vis); void wake(); timer = setInterval(() => { if (me !== S.me || S.mode === 'none') void stopWalk(); else void save() }, 20_000); tell()
  setTimeout(() => { if (walk.on && !events) { void stopWalk(); toast('Dieses Gerät liefert keine Bewegungsdaten.') } }, 2500)
}
export async function stopWalk() { if (!walk.on) return; walk.on = false; removeEventListener('devicemotion', hear); document.removeEventListener('visibilitychange', vis); removeEventListener('pagehide', vis); clearInterval(timer); await save(); void lock?.release().catch(() => {}); lock = null; tell() }

// ───────── Android-App ─────────
/** hc: Health Connect (dorthin schreibt Samsung Health), sensor: Schrittsensor des Handys */
export interface NativeState { version: number; hc: 'bereit' | 'verbunden' | 'fehlt'; sensor: 'bereit' | 'verbunden' | 'fehlt' }
interface Bridge { state(): string; connect(kind: string): void; read(): void; openHealthConnect(): void; share(text: string): void; keepAwake(on: boolean): void }
const bridge = (globalThis as unknown as { LittleUsAndroid?: Bridge }).LittleUsAndroid
export const isNative = !!bridge
export const nativeState = (): NativeState | null => { try { return bridge ? JSON.parse(bridge.state()) as NativeState : null } catch { return null } }
export const nativeConnect = (kind: 'hc' | 'sensor') => bridge?.connect(kind)
export const nativeSettings = () => bridge?.openHealthConnect()
export const nativeShare = (text: string) => { if (!bridge) return false; bridge.share(text); return true }
export const nativeRead = () => { if (bridge && S.mode === 'cloud') bridge.read() }
/** Antwort der Android-App: Tageswerte je Quelle */
export function takeNative(j: { hc?: [string, number][]; sensor?: [string, number][] }) {
  if (S.mode !== 'cloud' || !S.world.members[S.me]) return
  const who = S.me; void (async () => { for (const [k, src] of [['hc', 'health connect'], ['sensor', 'android']] as const) { const seen = await db.get<Record<string, number>>(`nativ:${who}:${k}`).catch(() => undefined) ?? {}, L = (j[k] ?? []).filter(([d, n]) => /^20\d\d-\d\d-\d\d$/.test(d) && Number.isFinite(n) && n > (seen[d] ?? 0)); if (!L.length || S.me !== who) continue; addCounted(L, src); await db.set(`nativ:${who}:${k}`, Object.fromEntries([...Object.entries(seen), ...L].sort().slice(-60))).catch(() => {}) } tell() })()
}
if (bridge) { (globalThis as unknown as { littleUsSteps: typeof takeNative; littleUsChanged: () => void }).littleUsSteps = takeNative; (globalThis as unknown as { littleUsChanged: () => void }).littleUsChanged = () => { tell(); nativeRead() }; document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') nativeRead() }); setInterval(() => { if (document.visibilityState === 'visible') nativeRead() }, 60_000); setTimeout(nativeRead, 3000) }
