/** Geschichte eurer Welt: Baum, Erinnerungen, Fundstücke, Besuch, Freundschaften, Wetter.
 *  Alles ist eine reine Funktion aus Ereignissen und Aktivität. Beide Geräte kommen ohne Absprache zum selben Ergebnis. */
import { BLOOM, CAIRN_STEP, FINDS, GUESTS, KM_MARKS, STEP_M, STEP_MARKS, TREE, WORKS, type FindId } from '../config/story'
import { SPORT } from '../config/activities'
import { SP } from '../config/species'
import type { Activity } from './activity'
import { makeFounder } from './genetics'
import type { GameEvent, Pet, Placement, World } from './types'
import { addDays, clamp, dayKey, dayStart, hash, lerp, rng, smooth } from './rng'

export type Season = 'fruehling' | 'sommer' | 'herbst' | 'winter'
export type Weather = 'klar' | 'wolken' | 'regen' | 'schnee' | 'wind'
export const seasonAt = (t: number): Season => (['winter', 'winter', 'fruehling', 'fruehling', 'fruehling', 'sommer', 'sommer', 'sommer', 'herbst', 'herbst', 'herbst', 'winter'] as const)[new Date(t).getMonth()]
const nf = (n: number) => Math.round(n).toLocaleString('de-DE')
const members = (w: World) => Object.values(w.members).filter(m => !m.left).sort((a, b) => a.joinedAt - b.joinedAt || (a.id < b.id ? -1 : 1))

// ───── Wetter der Welt: wechselt alle sechs Stunden, für beide gleich ─────
export function weatherAt(t: number): Weather {
  const d = dayKey(t), s = seasonAt(t), r = rng('wetter' + d), m = r(), wet = { fruehling: .20, sommer: .13, herbst: .25, winter: .26 }[s], b = Math.floor(new Date(t).getHours() / 6), from = r.int(3)
  if (m < wet) return b === from || b === from + 1 ? (s === 'winter' && r() < .85 ? 'schnee' : 'regen') : 'wolken'
  if (m < wet + .11) return b === 1 || b === 2 ? 'wind' : 'klar'
  return m < wet + .30 ? (b === from ? 'klar' : 'wolken') : 'klar'
}
export const fogAt = (t: number) => { const h = new Date(t).getHours() + new Date(t).getMinutes() / 60, s = seasonAt(t); return hash('nebel' + dayKey(t)) % 100 < { fruehling: 42, sommer: 22, herbst: 62, winter: 34 }[s] ? clamp(1 - Math.abs(h - 7) / 2.4) : 0 }

// ───── Zeitleiste ─────
/** Wie viele an einem Tag unterwegs sein müssen: allein eine, zu zweit beide, in größeren Runden die Hälfte */
export const need = (n: number) => n < 3 ? n : Math.max(2, Math.ceil(n / 2))
export interface Day { d: string; steps: number; km: number; lp: number; by: Record<string, { steps: number; lp: number }>; both: boolean }
const memo = new WeakMap<Activity, { key: string; v: Day[] }>()
export function timeline(w: World, a: Activity, now: number): Day[] {
  const ms = members(w), key = ms.map(m => m.id + m.joinedAt).join() + dayKey(now), hit = memo.get(a); if (hit?.key === key) return hit.v
  const out: Day[] = [], end = dayKey(now); if (!ms.length) return out
  for (let d = dayKey(ms[0].joinedAt), i = 0; d <= end && i < 20000; d = addDays(d, 1), i++) {
    const day: Day = { d, steps: 0, km: 0, lp: 0, by: {}, both: false }
    for (const m of ms) { if (d < dayKey(m.joinedAt)) continue; const r = a[m.id]?.[d], st = Math.max(0, r?.steps ?? 0), lp = Math.max(0, r?.lp ?? 0); day.by[m.id] = { steps: st, lp }; day.steps += st; day.lp += lp; day.km += st * STEP_M / 1000; for (const x of r?.workouts ?? []) if (!x.duplicate && x.dist && (!(SPORT[x.sport] ?? SPORT.andere).stepBased || !st)) day.km += x.dist / 1000 }
    { const here = ms.filter(m => day.by[m.id]).length; day.both = here > 0 && ms.filter(m => (day.by[m.id]?.lp ?? 0) >= 2000).length >= need(here) } out.push(day)
  }
  memo.set(a, { key, v: out }); return out
}
export const jointSteps = (w: World, a: Activity, now: number) => timeline(w, a, now).reduce((t, d) => t + d.steps, 0)
export const jointKm = (w: World, a: Activity, now: number) => timeline(w, a, now).reduce((t, d) => t + d.km, 0)
/** Tag, an dem die zweite Person dazukam */
export const togetherAt = (w: World) => { const m = members(w); return m.length > 1 ? m[1].joinedAt : null }
export const daysTogether = (w: World, now: number) => { const t = togetherAt(w); return t == null ? 0 : Math.round((dayStart(dayKey(now)) - dayStart(dayKey(t))) / 864e5) + 1 }
/** n-ter Jahrestag, 29. Februar wird zum 1. März */
export const yearOn = (t: number, n: number) => { const d = new Date(t); return new Date(d.getFullYear() + n, d.getMonth(), d.getDate(), 12).getTime() }
export const yearsSince = (t: number, now: number) => { let n = 0; while (n < 200 && dayKey(yearOn(t, n + 1)) <= dayKey(now)) n++; return n }

// ───── Euer Baum ─────
export interface TreeInfo { at: number; initials: string[]; since: number; size: number; phase: number; rings: number; days: number; km: number; steps: number; phases: { phase: number; at: number }[] }
export const treeSize = (since: number) => { const P = TREE.phases; let i = 0; while (i + 1 < P.length && since >= P[i + 1].at) i++; return i + 1 < P.length ? lerp(P[i].size, P[i + 1].size, (since - P[i].at) / (P[i + 1].at - P[i].at)) : P[i].size }
const phaseOf = (since: number) => { let i = 0; while (i + 1 < TREE.phases.length && since >= TREE.phases[i + 1].at) i++; return i }
const letter = (name: string) => [...name.trim()][0]?.toUpperCase() ?? ''
export function tree(w: World, a: Activity, now: number): TreeInfo | null {
  const m = w.milestones.baum; if (!m) return null
  const steps = jointSteps(w, a, now), ini = [...m.title.replace(/^[^:]*: ?/, '').split(' + '), ...members(w).filter(x => x.joinedAt > m.at).map(x => letter(x.name))].filter(Boolean).slice(0, 6), phases = [{ phase: 0, at: m.at }]; for (let i = 1; i < TREE.phases.length; i++) { const x = w.milestones[`baum:${i}`]; if (x) phases.push({ phase: i, at: x.at }) }
  const floor = phases[phases.length - 1].phase, since = Math.max(0, steps - TREE.at, TREE.phases[floor].at), t0 = togetherAt(w) ?? m.at    // schrumpft nie, auch wenn jemand die Welt verlässt
  return { at: m.at, initials: ini, since, size: treeSize(since), phase: phaseOf(since), rings: yearsSince(t0, now), days: daysTogether(w, now), km: jointKm(w, a, now), steps, phases }
}
/** Fällige Baum-Ereignisse. Das Datum ist der Tag, an dem die Schwelle wirklich erreicht wurde. */
export function treeDue(w: World, a: Activity, now: number, by: string): GameEvent[] {
  const ms = members(w), out: GameEvent[] = []; if (!ms.length) return out
  let t = 0; const days = timeline(w, a, now), want = TREE.phases.map((p, i) => ({ i, n: TREE.at + p.at })).filter(x => !w.milestones[x.i ? `baum:${x.i}` : 'baum']); if (!want.length) return out
  for (const d of days) { t += d.steps; while (want.length && t >= want[0].n) { const { i } = want.shift()!, key = i ? `baum:${i}` : 'baum'; out.push({ id: 'ms:' + key, type: 'milestone', at: Math.min(now, dayStart(d.d) + 18 * 36e5), by, data: { key, title: i ? TREE.phases[i].name : `${ms.length > 1 ? 'Euer' : 'Dein'} Baum: ${ms.map(m => letter(m.name)).join(' + ')}`, lp: 0 } }) } }
  return out
}

// ───── Langsam wachsende Welt ─────
export const bloomOf = (total: number) => { let i = 0; while (i + 1 < BLOOM.length && total >= BLOOM[i + 1]) i++; return i }
/** 0 = noch nichts, 1 Pflöcke, 2 Gerüst, 3 fast fertig, 4 fertig */
export const workStage = (i: number, total: number) => { const k = WORKS[i]; return total < k.from ? 0 : total >= k.to ? 4 : 1 + Math.min(2, Math.floor((total - k.from) / (k.to - k.from) * 3)) }
export const nextWork = (total: number) => WORKS.find(k => total < k.to)
const GROW: Record<string, number> = { birke: 400_000, tanne: 450_000, apfelbaum: 550_000, ahorn: 600_000, busch: 160_000, sonnenblume: 90_000, mohn: 60_000, lavendel: 80_000, farn: 80_000 }
/** Gepflanztes wächst mit euren gemeinsamen Life Points seit dem Einpflanzen */
export function plantSize(w: World, a: Activity, now: number, p: Placement): number { const need = GROW[p.item]; if (!need || !p.at) return 1; const from = dayKey(p.at); let t = 0; const T = timeline(w, a, now); for (let i = T.length - 1; i >= 0 && T[i].d >= from; i--) { t += T[i].lp; if (t >= need) return 1 } return lerp(.42, 1, smooth(t / need) * .5 + t / need * .5) }
export const cairns = (w: World, a: Activity, now: number) => { const T = timeline(w, a, now); return members(w).map(m => ({ id: m.id, name: m.name, stones: Math.floor(T.reduce((t, d) => t + (d.by[m.id]?.lp ?? 0), 0) / CAIRN_STEP) })) }

// ───── Fundstücke und Besuch ─────
export interface Find { day: string; item: FindId; pet: string }
/** An Tagen, nachdem ihr zusammen (oder allein du) unterwegs wart, bringt manchmal ein Tier etwas mit */
export function findOf(w: World, a: Activity, day: string, now: number): Find | null {
  const T = timeline(w, a, now), prev = addDays(day, -1), y = T.find(d => d.d === prev); if (!y?.both || hash('fund' + day + w.createdAt) % 100 >= 46) return null
  const t = dayStart(day), who = w.order.filter(i => w.pets[i].bornAt < t - 6048e5 / 2); if (!who.length) return null
  const r = rng('fund' + day), s = seasonAt(t), L = (Object.keys(FINDS) as FindId[]).filter(k => FINDS[k].seasons.includes(s)); let q = r() * L.reduce((n, k) => n + FINDS[k].w, 0), item = L[0]; for (const k of L) { q -= FINDS[k].w; if (q <= 0) { item = k; break } }
  return { day, item, pet: who[hash('wer' + day) % Math.min(who.length, 6)] }
}
export function allFinds(w: World, a: Activity, now: number): Find[] { return timeline(w, a, now).map(d => findOf(w, a, d.d, now)).filter((x): x is Find => !!x) }
export function guestOf(w: World, day: string): Pet | null {
  if (!w.createdAt || day <= addDays(dayKey(w.createdAt), 9) || hash('besuch' + day + w.createdAt) % 100 >= 13) return null
  const r = rng('gast' + day + w.createdAt), species = r.pick(GUESTS), open = SP[species].habitats.filter(h => w.habitats[h] && dayKey(w.habitats[h]) <= day); if (!open.length) return null
  const f = makeFounder('gast-' + day, species, '', r.chance(.5) ? 'w' : 'm', 'gast' + day, r.int(SP[species].coats.length)); if (r.chance(.4)) f.genes.coat = 100
  return { ...f, bornAt: 0, bornTotal: 0, baseSteps: 2e6, parents: null, habitat: r.pick(open), stageFloor: 5, bond: {}, plays: 0, wear: null, last: {}, recent: [], stages: {}, litters: 0, origin: 'zuzug' }
}

// ───── Beziehungen und Gewohnheiten ─────
export const family = (a: Pet, b: Pet) => !!(a.parents?.includes(b.id) || b.parents?.includes(a.id) || a.parents?.some(x => b.parents?.includes(x)))
/** Beste Freundin oder bester Freund: Familie zuerst, sonst das Tier, das am besten passt */
export function friendOf(w: World, p: Pet): Pet | null { let b: Pet | null = null, m = -1; for (const i of w.order) { const q = w.pets[i]; if (i === p.id) continue; const mum = p.parents?.includes(i), v = (mum ? 300 : family(p, q) ? 160 : 0) + (q.species === p.species ? 40 : 0) + (hash([p.id, i].sort().join()) % 100) + (Object.values(w.expecting).some(o => (o.petId === p.id && o.mateId === i) || (o.petId === i && o.mateId === p.id)) ? 200 : 0); if (v > m) { m = v; b = q } } return b }
/** Wo sich ein Tier gerade aufhält. Meist zu Hause, manchmal für zwei Stunden an einem anderen passenden Ort. */
export function whereIs(w: World, p: Pet, now: number): string {
  const slot = Math.floor(now / 72e5), hr = new Date(now).getHours(); if (hr >= 21 || hr < 7 || now - p.bornAt < 2592e5) return p.habitat
  const L = SP[p.species].habitats.filter(h => w.habitats[h] && h !== p.habitat); return L.length && hash(p.id + slot) % 100 < (p.trait === 'unabhängig' || p.trait === 'neugierig' ? 34 : p.trait === 'verschlafen' || p.trait === 'schüchtern' ? 10 : 20) ? L[hash(p.id + 'ort' + slot) % L.length] : p.habitat
}
const HABIT = ['dreht sich dreimal um sich selbst, bevor es einschläft', 'schaut morgens als Erstes in den Himmel', 'versteckt kleine Dinge unter Blättern', 'gähnt immer zweimal hintereinander', 'horcht auf, wenn der Wind dreht', 'streckt sich nach jedem Nickerchen ganz lang', 'legt den Kopf schief, wenn es etwas Neues hört', 'sitzt gern dort, wo die Sonne zuletzt hinkommt', 'beobachtet am liebsten Schmetterlinge', 'schüttelt sich, obwohl es gar nicht nass ist', 'folgt gern der eigenen Spur zurück', 'wartet abends eine Weile, bevor es sich hinlegt']
export const habitOf = (p: Pet) => HABIT[hash(p.id + 'eigen') % HABIT.length]
export const favSpot = (w: World, p: Pet): Placement | null => { const L = Object.values(w.placements).filter(x => x.habitat === p.habitat && !['mohn', 'teich', 'steine'].includes(x.item)).sort((a, b) => a.id < b.id ? -1 : 1); return L.length ? L[hash(p.id + 'platz') % L.length] : null }

// ───── Erinnerungen ─────
export interface Moment { id: string; at: number; title: string; text: string; hab: string; pets: string[]; scene?: 'baum' | 'kuscheln' | 'gast' | 'spiel' | 'jung' | 'paar'; guest?: string; weather?: Weather }
const mm = new WeakMap<Activity, { w: World; day: string; v: Moment[] }>()
export function moments(w: World, a: Activity, now: number): Moment[] {
  const today = dayKey(now), hit = mm.get(a); if (hit?.w === w && hit.day === today) return hit.v
  const out: Moment[] = [], T = timeline(w, a, now), ms = members(w), first = w.pets[w.order[0]], hab = first?.habitat ?? 'wiese', t0 = togetherAt(w), nm = (p?: Pet) => p ? p.name || 'ein Junges' : 'euer Tier', noon = (d: string, h = 15) => Math.min(now, dayStart(d) + h * 36e5), alive = (t: number) => w.order.filter(i => w.pets[i].bornAt <= t), add = (m: Moment) => { if (m.at <= now) out.push({ ...m, title: m.title.replace(/^./, c => c.toUpperCase()) }) }
  if (!first) return out
  add({ id: 'einzug', at: first.bornAt, title: `${nm(first)} zieht ein`, text: 'So hat alles angefangen: ein kleines Tier und viel Platz.', hab, pets: [first.id], scene: 'jung' })
  if (t0 != null && t0 > first.bornAt + 6e4) add({ id: 'zuzweit', at: t0, title: 'Ab jetzt zu zweit', text: `${ms[0].name} und ${ms[1].name} teilen sich diese Welt.`, hab, pets: [first.id] })
  ms.slice(2).forEach((m, i) => add({ id: 'dabei' + m.id, at: m.joinedAt, title: `${m.name} ist jetzt dabei`, text: `Seit heute seid ihr zu ${['dritt', 'viert', 'fünft', 'sechst'][i]}.`, hab, pets: alive(m.joinedAt).slice(0, 2) }))
  const out2 = (d: Day) => ms.filter(m => (d.by[m.id]?.steps ?? 0) >= 2000), walk = T.find(d => ms.length > 1 && out2(d).length > 1); if (walk) add({ id: 'spaziergang', at: noon(walk.d), title: 'Unser erster gemeinsamer Spaziergang', text: `Am selben Tag unterwegs: ${out2(walk).map(m => `${m.name} ${nf(walk.by[m.id].steps)}`).join(', ')} Schritte.`, hab, pets: alive(noon(walk.d)).slice(0, 1) })
  for (const d of T) { let s = -1; for (let b = 0; b < 4; b++) if (weatherAt(dayStart(d.d) + (b * 6 + 3) * 36e5) === 'schnee' && b) { s = b; break } if (s > 0) { const t = dayStart(d.d) + (s * 6 + 3) * 36e5; if (t >= first.bornAt && t <= now) { add({ id: 'schnee', at: t, title: 'Unser erster Schnee', text: `In eurer Welt schneit es zum ersten Mal, und ${nm(first)} versteht nicht, wohin die Flocken verschwinden.`, hab: hab === 'wohnung' ? 'wiese' : hab, pets: alive(t).slice(0, 2), weather: 'schnee' }); break } } }
  { let t = 0, k = 0, km = 0, q = 0; const by: Record<string, number> = {}; for (const d of T) { t += d.steps; km += d.km; for (const m of ms) by[m.id] = (by[m.id] ?? 0) + (d.by[m.id]?.steps ?? 0); while (k < STEP_MARKS.length && t >= STEP_MARKS[k]) { const n = STEP_MARKS[k++]; if (n === TREE.at && w.milestones.baum) continue; add({ id: 'schritte' + n, at: noon(d.d, 17), title: `Die ersten ${nf(n)} Schritte`, text: ms.length > 1 ? `Zusammengetragen von euch ${ms.length === 2 ? 'beiden' : 'allen'}: ${ms.map(m => `${m.name} ${nf(by[m.id])}`).join(', ')}.` : 'Schritt für Schritt.', hab: Object.keys(w.habitats).filter(h => w.habitats[h] <= noon(d.d, 17))[k % Math.max(1, Object.keys(w.habitats).filter(h => w.habitats[h] <= noon(d.d, 17)).length)] ?? hab, pets: alive(noon(d.d)).slice(0, 2) }) } while (q < KM_MARKS.length && km >= KM_MARKS[q]) { const n = KM_MARKS[q++]; add({ id: 'km' + n, at: noon(d.d, 18), title: `${nf(n)} Kilometer`, text: n >= 40_000 ? 'Das ist einmal rund um die Erde.' : n >= 1000 ? 'So weit seid ihr zusammen schon gekommen.' : 'Weiter, als es sich angefühlt hat.', hab, pets: alive(noon(d.d)).slice(1, 3).concat(first.id).slice(0, 2) }) } } }
  const grown = w.order.map(i => w.pets[i]).filter(p => p.stages[5] && p.origin !== 'zuzug').sort((x, y) => x.stages[5] - y.stages[5])[0]; if (grown) add({ id: 'gross', at: grown.stages[5], title: `${nm(grown)} ist erwachsen`, text: 'Das erste Tier, das bei euch groß geworden ist.', hab: grown.habitat, pets: [grown.id] })
  const born = w.order.map(i => w.pets[i]).filter(p => p.origin === 'geburt').sort((x, y) => x.bornAt - y.bornAt)[0]; if (born) { const sib = w.order.filter(i => w.pets[i].bornAt === born.bornAt && w.pets[i].parents), mum = w.pets[born.parents![0]]; add({ id: 'geburt', at: born.bornAt, title: 'Das erste Junge', text: `${sib.length > 1 ? `${sib.map(i => nm(w.pets[i])).slice(0, 4).join(', ').replace(/, ([^,]*)$/, ' und $1')} sind` : `${nm(born)} ist`} bei ${nm(mum)} auf die Welt gekommen.`, hab: born.habitat, pets: [mum.id, ...sib.slice(0, 2)], scene: 'jung' }); if (now - born.bornAt > 6 * 864e5) add({ id: 'nah', at: born.bornAt + 6 * 864e5, title: `${nm(born)} schläft bei ${nm(mum)}`, text: 'Ganz dicht, die ganze Nacht.', hab: born.habitat, pets: [mum.id, born.id], scene: 'kuscheln' }) }
  { let n = 0; for (let i = 1; i < w.order.length && n < 8; i++) { const q = w.pets[w.order[i]], p = w.pets[w.order[i - 1]]; if (family(p, q) || p.origin === 'geburt' || q.origin !== 'adoption') continue; n++; add({ id: 'freunde' + q.id, at: q.bornAt + (5 + hash(q.id) % 12) * 864e5, title: `${nm(p)} und ${nm(q)}`, text: hash(q.id) % 2 ? 'Erst haben sie sich nur angeschaut. Dann lagen sie nebeneinander.' : 'Seit heute spielen sie zusammen Fangen.', hab: q.habitat, pets: [p.id, q.id], scene: hash(q.id) % 2 ? 'kuscheln' : 'spiel' }) } }
  { const seen = new Set<string>(); for (const d of T) { const g = guestOf(w, d.d); if (!g || seen.has(g.species) || seen.size > 11) continue; seen.add(g.species); add({ id: 'gast' + g.species, at: noon(d.d, 16), title: `Besuch: ${SP[g.species].name}`, text: 'Stand auf einmal da, blieb einen Tag und zog weiter.', hab: g.habitat, pets: [], scene: 'gast', guest: d.d }) } }
  const b = w.milestones.baum; if (b) { add({ id: 'baum', at: b.at, title: 'Eine Million Schritte', text: 'In der Blumenwiese steht jetzt ein kleiner Baum mit ' + (ms.length > 1 ? 'euren Initialen.' : 'deiner Initiale.'), hab: TREE.habitat, pets: alive(b.at).slice(0, 1), scene: 'baum' }); for (let i = 2; i < TREE.phases.length; i += 2) { const x = w.milestones[`baum:${i}`]; if (x) add({ id: 'baum' + i, at: x.at, title: `Euer Baum: ${TREE.phases[i].name}`, text: 'Er ist mit jedem eurer Schritte ein Stück gewachsen.', hab: TREE.habitat, pets: alive(x.at).slice(0, 2), scene: 'baum' }) } }
  if (t0 != null) for (let y = 1; dayKey(yearOn(t0, y)) <= today; y++) { const at = Math.min(now, yearOn(t0, y)), n = T.filter(d => d.d >= dayKey(yearOn(t0, y - 1)) && d.d < dayKey(yearOn(t0, y))), st = n.reduce((t, d) => t + d.steps, 0), bo = n.filter(d => d.both).length; add({ id: 'jahr' + y, at, title: y === 1 ? 'Unser erstes gemeinsames Jahr' : `${y} Jahre zusammen`, text: `${nf(st)} Schritte in diesem Jahr und ${nf(bo)} Tage, an denen ihr ${ms.length === 2 ? 'beide' : 'zusammen'} unterwegs wart.${b && b.at <= at ? ' Der Baum hat einen neuen Jahresring.' : ''}`, hab: b && b.at <= at ? TREE.habitat : hab, pets: alive(at).slice(0, 3), scene: b && b.at <= at ? 'baum' : 'paar' }) }
  for (let y = 1; y < 60 && dayKey(yearOn(first.bornAt, y)) <= today; y++) add({ id: 'geburtstag' + y, at: Math.min(now, yearOn(first.bornAt, y) + 36e5), title: `${nm(first)} ist ${y === 1 ? 'ein Jahr' : `${y} Jahre`} ${ms.length > 1 ? 'bei euch' : 'bei dir'}`, text: `${nm(first)} ${habitOf(first)}. Das war schon immer so.`, hab, pets: [first.id] })
  out.sort((x, y) => y.at - x.at); mm.set(a, { w, day: today, v: out }); return out
}
/** Heute vor einem oder mehreren Jahren */
export const onThisDay = (L: Moment[], now: number) => L.map(m => ({ m, y: yearsSince(m.at, now) })).find(({ m, y }) => y > 0 && dayKey(yearOn(m.at, y)) === dayKey(now)) ?? null
