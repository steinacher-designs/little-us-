/** Abgeleitete Werte: Wachstum, Gesundheit, Energie, Samen, fällige Ereignisse. Alles rein und testbar. */
import { GAME } from '../config/game'
import { SP } from '../config/species'
import type { GameEvent, Member, Pet, World } from './types'
import type { Activity } from './activity'
import { addDays, clamp, dayKey, dayStart, lerp, smooth, weekKey } from './rng'
import { makeLitter } from './genetics'
import { treeDue } from './story'

export const lpOf = (s: Activity, u: string, day: string) => s[u]?.[day]?.lp ?? 0
export const stepsOf = (s: Activity, u: string, day: string) => s[u]?.[day]?.steps ?? 0
export const activeMembers = (w: World) => Object.values(w.members).filter(m => !m.left)
/** Gemeinsam gesammelte Life Points seit Beitritt. Historie von davor erscheint nur in der Statistik. */
export function worldTotal(w: World, s: Activity): number {
  let t = w.legacyLP
  for (const m of activeMembers(w)) { const from = dayKey(m.joinedAt); for (const d in s[m.id] ?? {}) if (d >= from) t += Math.max(0, s[m.id][d].lp) }
  return t
}
export const dayTotal = (w: World, s: Activity, day: string) => activeMembers(w).reduce((t, m) => t + lpOf(s, m.id, day), 0)
export const balance = (w: World, total: number) => total + w.earned - w.spent
export const paused = (m: Member, day: string) => m.pauses.some(p => p.from <= day && (!p.to || day <= p.to))

const SIZE = [0, .14, .3, .5, .74, 1, 1, 1]
export interface Growth { life: number; stage: number; frac: number; g: number; senior: number; next: number | null; to: number }
export function growth(p: Pet, total: number): Growth {
  const life = Math.max(0, total - p.bornTotal) + p.baseSteps, st = GAME.stages
  let i = 0; while (i + 1 < st.length && life >= st[i + 1].at) i++
  if (i < p.stageFloor) i = p.stageFloor
  if (i === 5 && p.litters > 0) i = 6
  if (i === 6 && !p.litters && p.stageFloor < 6) i = 5          // „Elterntier“ wird man nur mit Nachwuchs
  const lo = st[i].at, hi = (i === 5 && life >= st[6].at ? st[7] : st[i + 1])?.at ?? null, frac = hi ? clamp((life - lo) / (hi - lo)) : 1
  return { life, stage: i, frac, g: i >= 5 ? 1 : lerp(SIZE[i], SIZE[i + 1], frac), senior: i >= 7 ? lerp(.55, 1, smooth((life - st[7].at) / 1e7)) : 0, next: hi, to: hi ? st.findIndex(x => x.at === hi) : i }
}
export interface Health { value: number; activity: number; care: number; level: number; id: string; name: string; thin: number; resting: boolean }
export function health(w: World, p: Pet, s: Activity, now: number): Health {
  const H = GAME.health, ms = activeMembers(w), today = dayKey(now), born = dayKey(p.bornAt)
  let sum = 0, wt = 0, n = 0
  for (let i = 1; i <= H.windowDays; i++) {
    const d = addDays(today, -i); if (d < born) break
    let st = 0, goal = 0
    for (const m of ms) { const row = s[m.id]?.[d]; if (!row || paused(m, d) || d < dayKey(m.joinedAt)) continue; st += row.lp; goal += m.goal }   // fehlende Daten sind neutral
    if (!goal) continue
    const k = 1 - (i - 1) / H.windowDays * .5; sum += clamp(st / goal / H.comfortable) * k; wt += k; n++
  }
  let activity = n ? sum / wt : 1
  if (n < H.graceDays) activity = lerp(1, activity, n / H.graceDays * .5)
  const since = now - H.careWindowDays * 864e5, has = (k: string) => p.recent.some(r => r.k === k && r.at >= since)
  const allPaused = ms.length > 0 && ms.every(m => paused(m, today))
  const care = allPaused ? 1 : clamp((has('feed') ? .4 : 0) + (has('care') ? .2 : 0) + (has('play') ? .15 : 0) + (has('rest') ? .15 : 0) + (has('pet') ? .1 : 0))
  let value = activity * H.activityWeight + care * (1 - H.activityWeight)
  if (allPaused) value = Math.max(value, .7)
  if (now - p.bornAt < H.graceDays * 864e5) value = Math.max(value, .62)
  const level = H.levels.findIndex(l => value >= l.min), L = H.levels[level]
  return { value, activity, care, level, id: L.id, name: L.name, thin: smooth((.46 - value) / .4), resting: allPaused }
}
export const expectingOf = (w: World, id: string) => Object.values(w.expecting).find(o => !o.born && o.petId === id)
export const gestation = (w: World, id: string, total: number) => { const o = expectingOf(w, id); return o ? clamp((total - o.startTotal) / GAME.offspring.durationLP) : 0 }
export function energy(w: World, p: Pet, h: Health, now: number): number {
  const hr = new Date(now).getHours() + new Date(now).getMinutes() / 60, night = hr < 6 || hr >= 22
  let e = .35 + h.value * .6 - p.recent.filter(r => r.k === 'play' && now - r.at < 72e5).length * .1 + (p.recent.some(r => r.k === 'rest' && now - r.at < 144e5) ? .2 : 0)
  if (night) e -= .3; if (p.trait === 'verschlafen') e -= .1; if (p.trait === 'verspielt') e += .08; if (expectingOf(w, p.id)) e -= .15
  return clamp(e, .05, 1)
}
export function asleep(w: World, p: Pet, h: Health, now: number): boolean {
  const awake = Math.max(p.last.pet?.at ?? 0, p.last.feed?.at ?? 0, p.last.play?.at ?? 0, p.last.care?.at ?? 0)
  if (now - (p.last.rest?.at ?? 0) < 12e5 && (p.last.rest!.at > awake)) return true
  if (now - awake < 6e5) return false
  const hr = new Date(now).getHours(), nap = Math.floor(now / 18e5) % (p.trait === 'verschlafen' ? 3 : h.level >= 3 ? 3 : 7) === p.id.charCodeAt(0) % 3
  return hr >= 22 || hr < 6 || nap
}
export const bondOf = (p: Pet, u: string) => { const v = p.bond[u] ?? 0; return clamp(1 - Math.exp(-v / GAME.bond.full * 2.6)) }
export const bondName = (b: number) => b < .04 ? 'Noch fremd' : b < .15 ? 'Neugierig' : b < .35 ? 'Vertraut' : b < .6 ? 'Eng verbunden' : b < .85 ? 'Unzertrennlich' : 'Seelenverwandt'
export const SKILLS: [string, number][] = [['Winken', 3], ['Hüpfer', 10], ['Drehung', 25], ['Verbeugung', 50], ['Singen', 100], ['Salto', 200], ['Tanzen', 400], ['Schatzsuche', 800]]
export const skillsOf = (p: Pet) => SKILLS.filter(([, n]) => p.plays >= n).map(([s]) => s)
export function body(p: Pet, g: Growth, h: Health, preg = 0) {
  const sp = SP[p.species], t = Math.pow(g.g, 1.4)
  return { kg: lerp(sp.kg[0], sp.kg[1], t) * (1 + p.genes.body * .1) * (1 - .14 * h.thin) * (1 + preg * .12), cm: lerp(sp.cm[0], sp.cm[1], g.g) * (1 + p.genes.body * .03) }
}
const related = (w: World, a: Pet, b: Pet) => !!(a.parents?.includes(b.id) || b.parents?.includes(a.id) || a.parents?.some(x => b.parents?.includes(x)))
export const mates = (w: World, p: Pet, total: number) => Object.values(w.pets).filter(q => q.species === p.species && q.id !== p.id && q.sex !== p.sex && growth(q, total).stage >= GAME.offspring.minStage && !related(w, p, q) && !Object.values(w.expecting).some(o => !o.born && (o.petId === q.id || o.mateId === q.id)))
/** Nächste Schwelle für Nachwuchs in Lebenszeit-LP; ready = jetzt möglich. */
export function offspringState(w: World, p: Pet, total: number, early: boolean = GAME.offspring.earlyEnabled) {
  const O = GAME.offspring, { life, stage } = growth(p, total)
  const allowed = (early && life >= O.earlyAt ? 1 : 0) + Math.floor(life / O.milestoneAt)
  const busy = Object.values(w.expecting).some(o => !o.born && (o.petId === p.id || o.mateId === p.id))
  const nextAt = p.litters < (early ? 1 : 0) ? O.earlyAt : O.milestoneAt * Math.max(1, p.litters + (early ? 0 : 1))
  return { ready: stage >= O.minStage && !busy && p.litters < allowed, busy, nextAt, life }
}

/** Automatische Ereignisse. IDs sind deterministisch: melden beide Geräte dasselbe, zählt es trotzdem nur einmal. */
export function due(w: World, s: Activity, now: number, by: string): GameEvent[] {
  const out: GameEvent[] = [], total = worldTotal(w, s), R = GAME.rewards, ms = activeMembers(w), today = dayKey(now)
  if (!w.createdAt) return out
  const ms_ = (key: string, title: string, sd: number, walk = false) => { if (!w.milestones[key]) out.push({ id: 'ms:' + key, type: 'milestone', at: now, by, data: { key, title, lp: sd, walk } }) }
  const start = dayKey(w.createdAt)
  for (let i = 0; i < 8; i++) {
    const d = addDays(today, -i); if (d < start) break
    const hit = ms.filter(m => d >= dayKey(m.joinedAt) && lpOf(s, m.id, d) >= m.goal)
    for (const m of hit) ms_(`tag:${d}:${m.id}`, `${m.name} hat das Tagesziel erreicht`, R.personalGoal)
    if (ms.length > 1 && hit.length === ms.length) ms_(`paar:${d}`, `Ihr habt ${ms.length === 2 ? 'beide' : 'alle'} euer Ziel erreicht: ${dayTotal(w, s, d).toLocaleString('de-DE')} Life Points.`, R.sharedGoal, true)
  }
  for (const wk of [weekKey(today), addDays(weekKey(today), -7)]) {
    let t = 0, g = 0; for (let i = 0; i < 7; i++) { const d = addDays(wk, i); for (const m of ms) { t += lpOf(s, m.id, d); if (!paused(m, d)) g += m.goal } }
    if (g && t >= g * .8 && addDays(wk, 6) >= start) ms_(`woche:${wk}`, ms.length > 1 ? 'Wochenziel gemeinsam geschafft' : 'Wochenziel geschafft', R.week)
  }
  for (const [n, sd] of GAME.longTerm) if (total >= n) ms_(`welt:${n}`, `${n.toLocaleString('de-DE')} gemeinsame Life Points`, sd)
  out.push(...treeDue(w, s, now, by))
  for (const p of Object.values(w.pets)) { const g = growth(p, total); for (let i = p.stageFloor + 1; i <= g.stage; i++) out.push({ id: `st:${p.id}:${i}`, type: 'stage', at: now, by, data: { pet: p.id, stage: i } }) }
  for (const o of Object.values(w.expecting)) if (!o.born && total - o.startTotal >= GAME.offspring.durationLP) out.push({ id: 'birth:' + o.id, type: 'birth', at: now, by, data: { of: o.id, total, kids: makeLitter(o.id, w.pets[o.petId], w.pets[o.mateId], o.count) } })
  return out
}
export function nextMilestone(total: number) { const n = GAME.longTerm.find(([x]) => x > total); const prev = [...GAME.longTerm].reverse().find(([x]) => x <= total)?.[0] ?? 0; return n ? { at: n[0], lp: n[1], frac: (total - prev) / (n[0] - prev) } : null }
export function ageText(from: number, now: number) {
  const d = Math.max(0, Math.round((dayStart(dayKey(now)) - dayStart(dayKey(from))) / 864e5)); if (d === 0) return 'heute angekommen'; if (d < 60) return d === 1 ? '1 Tag' : `${d} Tage`
  const m = Math.floor(d / 30.44); if (m < 24) return `${m} Monate`; const y = Math.floor(d / 365.25); return `${y} Jahre`
}
