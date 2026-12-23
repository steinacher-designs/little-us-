import { describe, expect, it } from 'vitest'
import { sampleWorld } from '../src/sync/sample'
import { fold } from '../src/engine/reducer'
import { buildActivity } from '../src/engine/activity'
import { due } from '../src/engine/sim'
import { allFinds, guestOf, jointSteps, moments, plantSize, timeline, tree, treeDue, weatherAt, whereIs, yearsSince, yearOn, workStage } from '../src/engine/story'
import { TREE, WORKS } from '../src/config/story'
import { addDays, dayKey, dayStart } from '../src/engine/rng'
import type { GameEvent, StepDay } from '../src/engine/types'
const s = JSON.parse(sampleWorld(['Lea', 'Jonas'])), now = s.at as number, act = buildActivity(s.days, s.workouts), w = fold(s.events as GameEvent[])
describe('Geschichte', () => {
  const start = Date.now() - 400 * 864e5, join = (id: string, name: string, at: number): GameEvent => ({ id: 'j' + id, type: 'join', at, by: id, data: { name, goal: 7000, tint: '' } })
  const run = (perDay: number, n: number, two = true) => { const ev = [join('a', 'Änne', start), ...(two ? [join('b', 'jonas', start + 1)] : [])], days: StepDay[] = []; for (let i = 0; i <= n; i++) for (const u of two ? ['a', 'b'] : ['a']) days.push({ user: u, day: addDays(dayKey(start), i), steps: perDay }); const A = buildActivity(days, []), W = fold(ev), t = start + n * 864e5; for (const e of due(W, A, t, 'a')) if (e.type === 'milestone') ev.push(e); return { A, W: fold(ev), t, ev } }
  it('Baum entsteht genau bei einer Million gemeinsamer Schritte, am richtigen Tag', () => {
    const a = run(10_000, 48); expect(jointSteps(a.W, a.A, a.t)).toBe(980_000); expect(tree(a.W, a.A, a.t)).toBeNull()
    const b = run(10_000, 60), t = tree(b.W, b.A, b.t)!; expect(t.initials).toEqual(['Ä', 'J']); expect(dayKey(t.at)).toBe(addDays(dayKey(start), 49)); expect(t.size).toBeGreaterThan(TREE.phases[0].size)
    expect(run(20_000, 60, false).W.milestones.baum).toBeUndefined()                                      // allein entsteht er nicht
  })
  it('beide Geräte melden dasselbe Baum-Ereignis, es zählt einmal', () => { const x = run(10_000, 30), W = fold([join('a', 'A', start), join('b', 'B', start + 1)]), A = run(10_000, 60).A, t = start + 60 * 864e5, e1 = treeDue(W, A, t, 'a'), e2 = treeDue(W, A, t + 5e6, 'b'); expect(e1[0].id).toBe(e2[0].id); expect(e1[0].at).toBe(e2[0].at); const F = fold([join('a', 'A', start), join('b', 'B', start + 1), ...e1, ...e2]); expect(F.earned).toBe(x.W.earned - Object.values(x.W.milestones).reduce((t, m) => t + m.lp, 0)); expect(F.rejected.length).toBe(0) })
  it('Baum bleibt, auch wenn jemand geht, und schrumpft nie', () => { const x = run(20_000, 60), before = tree(x.W, x.A, x.t)!, W = fold([...x.ev, { id: 'l', type: 'leave', at: x.t, by: 'b', data: { lp: 1 } }]), after = tree(W, x.A, x.t)!; expect(after.at).toBe(before.at); expect(after.initials).toEqual(['Ä', 'J']); expect(after.phase).toBe(before.phase) })
  it('Jahresringe wachsen am Jahrestag', () => { expect(yearsSince(start, yearOn(start, 1) - 864e5)).toBe(0); expect(yearsSince(start, yearOn(start, 1))).toBe(1); expect(tree(run(10_000, 390).W, run(10_000, 390).A, start + 390 * 864e5)!.rings).toBe(1) })
  it('Beispielwelt: Erinnerungen stimmen, sind eindeutig und liegen nie in der Zukunft', () => { const m = moments(w, act, now), id = m.map(x => x.id); expect(new Set(id).size).toBe(id.length); for (const k of ['einzug', 'spaziergang', 'schritte100000', 'gross', 'geburt', 'jahr1', 'schnee', 'baum']) expect(id).toContain(k); expect(m.every(x => x.at <= now && x.pets.every(p => w.pets[p]) && w.habitats[x.hab])).toBe(true) })
  it('100.000 Schritte: Datum und Anteile ergeben die echte Summe', () => { let t = 0; const d = timeline(w, act, now).find(x => (t += x.steps) >= 100_000)!; const m = moments(w, act, now).find(x => x.id === 'schritte100000')!; expect(dayKey(m.at)).toBe(d.d); const n = [...m.text.matchAll(/([\d.]+)(?=[,.]?($|\s|,))/g)].map(x => +x[1].replace(/\./g, '')).filter(x => x > 1000); expect(n.reduce((a, b) => a + b, 0)).toBe(t) })
  it('Fundstücke nur nach Tagen, an denen beide unterwegs waren', () => { const T = timeline(w, act, now), f = allFinds(w, act, now); expect(f.length).toBeGreaterThan(20); for (const x of f) expect(T.find(d => d.d === addDays(x.day, -1))!.both).toBe(true); expect(allFinds(run(500, 60).W, run(500, 60).A, start + 60 * 864e5)).toHaveLength(0) })
  it('Besuch ist selten und wohnt nur in entdeckten Gebieten', () => { let n = 0; for (let i = 0; i < 400; i++) { const g = guestOf(w, dayKey(now - i * 864e5)); if (g) { n++; expect(w.habitats[g.habitat]).toBeTruthy() } } expect(n).toBeGreaterThan(10); expect(n).toBeLessThan(80) })
  it('Wetter wechselt natürlich, Schnee nur im Winter', () => { const c: Record<string, number> = {}; for (let i = 0; i < 365 * 4; i++) { const t = dayStart('2026-01-01') + i * 6 * 36e5 + 36e5, x = weatherAt(t); c[x] = (c[x] ?? 0) + 1; if (x === 'schnee') expect([11, 0, 1]).toContain(new Date(t).getMonth()) } expect(c.klar).toBeGreaterThan(600); for (const k of ['wolken', 'regen', 'schnee', 'wind']) expect(c[k]).toBeGreaterThan(20) })
  it('Gepflanztes wächst mit Bewegung, Altes ist ausgewachsen', () => { const p = Object.values(w.placements).find(x => x.item === 'birke')!; expect(plantSize(w, act, now, p)).toBe(1); expect(plantSize(w, act, now, { ...p, at: now })).toBeLessThan(.6); expect(plantSize(w, act, now, { ...p, at: undefined })).toBe(1) })
  it('Bauwerke entstehen schrittweise, Tiere bleiben in passenden Gebieten', () => { expect([0, WORKS[0].from, WORKS[0].to - 1, WORKS[0].to].map(t => workStage(0, t))).toEqual([0, 1, 3, 4]); for (const i of w.order) for (let h = 0; h < 48; h++) expect(w.habitats[whereIs(w, w.pets[i], now + h * 36e5)]).toBeTruthy() })
})
