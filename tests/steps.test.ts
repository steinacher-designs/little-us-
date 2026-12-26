import { describe, expect, it } from 'vitest'
import { StepCounter } from '../src/engine/steps'
import { rng } from '../src/engine/rng'
/** künstlicher Gang: Grundschwingung je Schritt, Oberwelle, Schaukeln des Arms, Rauschen, Drehung des Handys */
function walk(o: { hz: number; amp: number; sec: number; rate?: number; noise?: number; seed?: string }) {
  const r = rng(o.seed ?? 'x'), c = new StepCounter(), rate = o.rate ?? 60; for (let i = 0; i < o.sec * rate; i++) { const t = i / rate, p = 2 * Math.PI * o.hz * t, m = 9.81 + o.amp * Math.sin(p) + o.amp * .35 * Math.sin(2 * p + .7) + o.amp * .25 * Math.sin(p / 2) + (r() - .5) * (o.noise ?? .6), q = .6 + .3 * Math.sin(t * .4); c.add(t * 1000, m * Math.cos(q) * .6, m * Math.sin(q), m * Math.cos(q) * .8) }
  return c.steps
}
describe('Schrittzähler', () => {
  for (const [n, o] of Object.entries({ langsam: { hz: 1.4, amp: 1.6 }, normal: { hz: 1.9, amp: 2.8 }, flott: { hz: 2.2, amp: 4 }, laufen: { hz: 2.8, amp: 9 } })) for (const rate of [30, 60, 100])
    it(`${n} bei ${rate} Hz auf 8 % genau`, () => { const soll = o.hz * 120, ist = walk({ ...o, sec: 120, rate }); expect(Math.abs(ist - soll) / soll).toBeLessThan(.08) })
  it('liegt das Handy still, zählt nichts', () => expect(walk({ hz: 1, amp: 0, sec: 300, noise: .5 })).toBe(0))
  it('einzelne Stöße zählen nicht', () => { const c = new StepCounter(), r = rng('stoss'); for (let i = 0; i < 60 * 120; i++) { const hit = i % 400 < 6 ? 14 : 0; c.add(i * 1000 / 60, 0, 0, 9.81 + hit + (r() - .5) * .4) } expect(c.steps).toBe(0) })
  it('wirres Schütteln zählt kaum', () => { const c = new StepCounter(), r = rng('w'); let v = 0; for (let i = 0; i < 60 * 60; i++) { if (r() < .09) v = (r() - .5) * 26; c.add(i * 1000 / 60, v, v * .3, 9.81 + v) } expect(c.steps).toBeLessThan(25) })
  it('Pausen unterbrechen, ohne etwas zu erfinden', () => { const c = new StepCounter(); let t = 0; for (let k = 0; k < 5; k++) { for (let i = 0; i < 60 * 20; i++, t += 1000 / 60) c.add(t, 0, 0, 9.81 + 3 * Math.sin(2 * Math.PI * 1.9 * i / 60)); for (let i = 0; i < 60 * 10; i++, t += 1000 / 60) c.add(t, 0, 0, 9.81) } expect(c.steps).toBeGreaterThan(165); expect(c.steps).toBeLessThan(200) })
})
