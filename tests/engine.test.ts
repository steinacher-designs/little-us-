import { describe, expect, it } from 'vitest'
import { GAME } from '../src/config/game'
import { SPECIES } from '../src/config/species'
import { HAB, HABITATS } from '../src/config/habitats'
import { IT } from '../src/config/items'
import { SPORTS, sportFromName } from '../src/config/activities'
import { buildActivity, scoreDay } from '../src/engine/activity'
import { apply, emptyWorld, fold } from '../src/engine/reducer'
import { childGenes, founderGenes, makeFounder, makeLitter } from '../src/engine/genetics'
import { due, growth, health, offspringState, worldTotal, balance } from '../src/engine/sim'
import { addDays, dayKey, rng } from '../src/engine/rng'
import type { GameEvent, StepDay, Workout } from '../src/engine/types'

const T0 = new Date(2026, 2, 2, 9).getTime(), D = 864e5
const ev = (id: string, type: string, data: unknown, by = 'a', at = T0) => ({ id, type, data, by, at }) as GameEvent
const pet = (id: string, sex: 'w' | 'm' = 'w', species = 'hund') => makeFounder(id, species, 'Mika', sex, id)
const base = () => fold([ev('j1', 'join', { name: 'A', goal: 7000, tint: '#000' }), ev('j2', 'join', { name: 'B', goal: 7000, tint: '#000' }, 'b'), ev('ad', 'adopt', { pet: pet('p1'), habitat: 'wiese', total: 0 })])
const steps = (n: number, days: number, users = ['a', 'b']): StepDay[] => users.flatMap(user => Array.from({ length: days }, (_, i) => ({ user, day: addDays(dayKey(T0), i), steps: n })))
const wo = (id: string, sport: string, h: number, mins: number, x: Partial<Workout> = {}): Workout => { const start = new Date(2026, 2, 2, h).getTime(); return { id, user: 'a', sport, start, end: start + mins * 6e4, source: 'Watch', ...x } }

describe('Inhalte', () => {
  it('hat mindestens 30 Arten, gültige Lebensräume und Futter', () => {
    expect(SPECIES.length).toBeGreaterThanOrEqual(30); expect(HABITATS.length).toBe(15); expect(new Set(SPECIES.map(s => s.id)).size).toBe(SPECIES.length)
    for (const s of SPECIES) { expect(s.habitats.every(h => HAB[h])).toBe(true); expect(s.diet.every(f => IT[f]?.cat === 'Futter')).toBe(true) }
    for (const h of HABITATS) expect(SPECIES.some(s => s.habitats.includes(h.id))).toBe(true)
  })
  it('erkennt Trainingsarten auf Deutsch und Englisch', () => { for (const [n, id] of [['Radfahren (Indoor)', 'rad'], ['Outdoor Cycling', 'rad'], ['Traditionelles Krafttraining', 'kraft'], ['Functional Strength Training', 'kraft'], ['Laufen', 'laufen'], ['Outdoor Walk', 'gehen'], ['Wandern', 'wandern'], ['Skilanglauf', 'langlauf'], ['Tischtennis', 'schlaeger'], ['Fußball', 'fussball'], ['Kernmuskeltraining (Core)', 'kraft'], ['Eislaufen', 'eislaufen'], ['Etwas Neues', 'andere'], ['Mountainbiken', 'mtb'], ['Freiwasserschwimmen', 'schwimmen'], ['Pilates', 'pilates']]) expect([n, sportFromName(n)]).toEqual([n, id]) })
  it('Tages-Raddistanz zählt nur, was in keinem Radtraining steckt', () => { const day = dayKey(T0), r = (x: Partial<Workout>[]) => scoreDay(day, undefined, x as Workout[]).lp, t = { id: 'rad-' + day, user: 'a', sport: 'rad', start: T0, end: T0, mins: 0, dist: 20000, source: '' }; expect(r([t])).toBe(7000); expect(r([t, wo('c', 'rad', 8, 60, { dist: 20000, steps: 0 })])).toBe(7000); expect(r([t, wo('c', 'rad', 8, 60, { steps: 0 })])).toBe(6600) })
})
describe('Life Points ohne doppelte Belohnung', () => {
  const day = dayKey(T0)
  it('ein Lauf zählt nicht als Training UND als Schritte', () => { const run = wo('r', 'laufen', 8, 30, { steps: 4800 }); expect(scoreDay(day, { user: 'a', day, steps: 9000 }, [run]).lp).toBe(9000) })
  it('Radfahren ohne Schritte kommt voll dazu', () => expect(scoreDay(day, { user: 'a', day, steps: 3000 }, [wo('c', 'rad', 8, 60, { steps: 0 })]).lp).toBe(3000 + 6600))
  it('Distanz wird genutzt, wenn sie mehr ergibt', () => expect(scoreDay(day, undefined, [wo('c', 'rad', 8, 60, { steps: 0, dist: 30000 })]).lp).toBe(10500))
  it('dieselbe Einheit aus Watch, Strava und manuell zählt einmal', () => { const r = scoreDay(day, { user: 'a', day, steps: 0 }, [wo('1', 'rad', 8, 60, { steps: 0 }), wo('2', 'rad', 8, 58, { steps: 0, source: 'Strava' }), wo('3', 'rad', 8, 60, { steps: 0, manual: true })]); expect(r.lp).toBe(6600); expect(r.workouts.filter(w => w.duplicate).map(w => w.id).sort()).toEqual(['2', '3']) })
  it('Schritte im Training werden notfalls aus dem Stundenprofil geschätzt', () => { const hours = Array(24).fill(0); hours[8] = 6000; expect(scoreDay(day, { user: 'a', day, steps: 6000, hours }, [wo('r', 'laufen', 8, 60)]).lp).toBe(9600) })
  it('schrittbasiertes Training ohne Detaildaten zählt vorsichtig', () => { expect(scoreDay(day, { user: 'a', day, steps: 5000 }, [wo('r', 'laufen', 8, 30)]).lp).toBe(5000); expect(scoreDay(day, undefined, [wo('r', 'laufen', 8, 30)]).lp).toBe(4800) })
  it('ein Tag liegt nie unter seinen Schritten', () => { const r = rng(1); for (let i = 0; i < 200; i++) { const s = r.int(20000); expect(scoreDay(day, { user: 'a', day, steps: s }, [wo('x', r.pick(SPORTS).id, r.int(20), r.int(200), { steps: r.int(s + 1) })]).lp).toBeGreaterThanOrEqual(s) } })
  it('Umordnen (Mountainbike) wirkt auf beiden Geräten', () => expect(buildActivity([], [wo('c', 'rad', 8, 60, { steps: 0 })], { c: 'mtb' }).a[day].lp).toBe(7800))
})
describe('Ereignislog', () => {
  it('wendet gleiche IDs nur einmal an', () => { const w = base(); const e = ev('b1', 'buy', { item: 'karotte', n: 2 }); apply(w, e); const s = w.spent; apply(w, e); expect(w.spent).toBe(s) })
  it('zwei Personen verfüttern den letzten Gegenstand: zweite wird abgelehnt', () => { const w = base(); w.inventory.apfel = 1; apply(w, ev('f1', 'act', { pet: 'p1', kind: 'feed', item: 'apfel' })); apply(w, ev('f2', 'act', { pet: 'p1', kind: 'feed', item: 'apfel' }, 'b')); expect(w.inventory.apfel).toBe(0); expect(w.rejected.at(-1)?.id).toBe('f2'); expect(w.pets.p1.last.feed?.by).toBe('a') })
  it('lässt sechs Personen zu, keine siebte', () => { const w = base(); for (const u of 'cdefg') apply(w, ev('j' + u, 'join', { name: u, goal: 1, tint: '' }, u)); expect(Object.keys(w.members).sort().join('')).toBe('abcdef') })
  it('wer geht und wiederkommt, zählt nicht doppelt', () => { const w = base(), act = buildActivity(steps(10000, 5), []), t = worldTotal(w, act), mine = Object.values(act.b).filter(d => d.day >= dayKey(w.members.b.joinedAt)).reduce((n, d) => n + d.lp, 0); apply(w, ev('l1', 'leave', { lp: mine }, 'b')); expect(worldTotal(w, act)).toBe(t); apply(w, ev('j9', 'join', { name: 'B', goal: 1, tint: '' }, 'b')); expect(w.members.b.left).toBeUndefined(); expect(worldTotal(w, act)).toBe(t); apply(w, ev('l2', 'leave', { lp: mine }, 'b')); expect(worldTotal(w, act)).toBe(t) })
  it('führt getrennte Bindungen', () => { const w = base(); for (let i = 0; i < 3; i++) apply(w, ev('p' + i, 'act', { pet: 'p1', kind: 'play' }, 'b')); expect(w.pets.p1.bond.b).toBeGreaterThan(0); expect(w.pets.p1.bond.a).toBeUndefined() })
  it('Geschenk kann nur die andere Person auspacken', () => { const w = base(); apply(w, ev('g', 'gift', { item: 'tuch' })); apply(w, ev('o1', 'open', { id: 'g' })); expect(w.inventory.tuch ?? 0).toBe(0); apply(w, ev('o2', 'open', { id: 'g' }, 'b')); expect(w.inventory.tuch).toBe(1) })
  it('bei Kontolöschung schrumpft kein Tier', () => { const w = base(), act = buildActivity(steps(10000, 5), []); const t = worldTotal(w, act); apply(w, ev('l', 'leave', { lp: 50000 }, 'b')); expect(worldTotal(w, { a: act.a })).toBe(t) })
})
describe('Wachstum und Gesundheit', () => {
  it('wächst stetig und verliert nie eine Stufe', () => { const w = base(), p = w.pets.p1; let last = -1; for (let t = 0; t < 2e6; t += 9999) { const g = growth(p, t); expect(g.g).toBeGreaterThanOrEqual(last); last = g.g } p.stageFloor = 4; expect(growth(p, 0).stage).toBe(4) })
  const H = (act: StepDay[], days: number, w = base(), ws: Workout[] = []) => health(w, w.pets.p1, buildActivity(act, ws), T0 + days * D)
  it('ein einzelner schlechter Tag ändert den Zustand kaum', () => { const a = steps(8000, 20); const good = H(a, 20).value; a.filter(d => d.day === addDays(dayKey(T0), 19)).forEach(d => d.steps = 0); expect(good - H(a, 20).value).toBeLessThan(.09) })
  it('mehrere Wochen ohne Bewegung machen kränklich, Bewegung und Pflege heilen vollständig', () => { const a = steps(0, 20), w = base(); expect(H(a, 20, w).id).toBe('kraenklich'); const b = [...a, ...steps(9000, 40).filter(d => d.day >= addDays(dayKey(T0), 20))]; for (const k of ['feed', 'care', 'play', 'pet', 'rest']) apply(w, ev('k' + k, 'act', { pet: 'p1', kind: k }, 'a', T0 + 39.5 * D)); expect(H(b, 40, w).id).toBe('strahlend') })
  it('fehlende Daten sind neutral, Urlaub schützt', () => { expect(H([], 20).level).toBeLessThanOrEqual(1); const w = base(); apply(w, ev('u1', 'pause', { on: true, day: dayKey(T0), reason: 'urlaub' })); apply(w, ev('u2', 'pause', { on: true, day: dayKey(T0), reason: 'krank' }, 'b')); expect(H(steps(0, 20), 20, w).level).toBeLessThanOrEqual(1) })
  it('nur Radfahren und Krafttraining halten das Tier genauso gesund', () => { const w = base(), ws = Array.from({ length: 20 }, (_, i) => (['a', 'b'].map(user => ({ id: user + i, user, sport: i % 2 ? 'rad' : 'kraft', start: T0 + i * D, end: T0 + i * D + 70 * 6e4, steps: 0, source: '' })))).flat(); expect(H(steps(0, 20), 20, w, ws).activity).toBe(1) })
})
describe('Nachwuchs und Genetik', () => {
  it('Schwellen: 5 Mio. optional früh, 100 Mio. als Meilenstein', () => { const w = base(), p = w.pets.p1; expect(offspringState(w, p, 4.9e6).ready).toBe(false); expect(offspringState(w, p, 5e6).ready).toBe(true); expect(offspringState(w, p, 5e6, false).ready).toBe(false); expect(offspringState(w, p, 1e8, false).ready).toBe(true); p.litters = 1; expect(offspringState(w, p, 9e7).ready).toBe(false); expect(offspringState(w, p, 1e8).ready).toBe(true) })
  it('Geburt ist auf beiden Geräten identisch und passiert einmal', () => {
    const w = base(), act = buildActivity(steps(1e5, 30), []), total = worldTotal(w, act); apply(w, ev('x1', 'expect', { pet: 'p1', mate: { pet: pet('m', 'm') }, total: total - GAME.offspring.durationLP }))
    const a = due(w, act, T0 + 30 * D, 'a').filter(e => e.type === 'birth'), b = due(w, act, T0 + 30 * D, 'b').filter(e => e.type === 'birth'); expect(a[0].id).toBe(b[0].id); expect(a[0].data).toEqual(b[0].data)
    apply(w, a[0]); const n = w.order.length; apply(w, b[0]); expect(w.order.length).toBe(n); expect(Object.values(w.pets).some(p => p.parents?.includes('p1'))).toBe(true); expect(w.pets.p1).toBeDefined()
  })
  it('nur innerhalb einer Art', () => { const w = base(); apply(w, ev('x', 'expect', { pet: 'p1', mate: { pet: pet('k', 'm', 'katze') }, total: 0 })); expect(w.expecting.x).toBeUndefined() })
  it('Jungtiere sind individuell, seltene Farben kommen vor', () => { const l = makeLitter('abc', pet('m1'), pet('v1', 'm'), 6); expect(new Set(l.map(k => JSON.stringify(k.genes))).size).toBe(6); const r = rng(5), a = founderGenes('hund', r), b = founderGenes('hund', r); a.hidden.coat = b.hidden.coat = 0; let rare = 0; for (let i = 0; i < 3000; i++) if (childGenes('hund', a, b, r).coat >= 100) rare++; expect(rare / 3000).toBeGreaterThan(.03); expect(rare / 3000).toBeLessThan(.1) })
})
describe('Belohnungen', () => { it('Meilensteine erhöhen nur das Guthaben, nicht das Wachstum', () => { const w = base(), act = buildActivity(steps(8000, 3), []), t = worldTotal(w, act), b0 = balance(w, t); for (const e of due(w, act, T0 + 2 * D, 'a')) apply(w, e); expect(worldTotal(w, act)).toBe(t); expect(balance(w, t)).toBeGreaterThan(b0); expect(due(w, act, T0 + 2 * D, 'b')).toEqual([]) }) })
