import { Puppet } from './puppet'
import { ANIMALS } from './animals'
import { Kit, type Look } from './animals/kit'
import { SP } from '../config/species'
import type { NewPet, Pet, World } from '../engine/types'
import type { Activity } from '../engine/activity'
import { gestation, growth, health } from '../engine/sim'
import { lerp } from '../engine/rng'
const q = (v: number, s: number) => Math.round(v / s) * s
export function lookOf(w: World, p: Pet, act: Activity, total: number, now: number): Look {
  const g = growth(p, total), h = health(w, p, act, now), sick = h.level === 4 ? 1 : h.level === 3 ? .55 : h.level === 2 ? .2 : 0, egg = SP[p.species].birth !== 'traechtig'
  return { species: p.species, genes: p.genes, sex: p.sex, g: q(g.g, .02), stage: g.stage, senior: q(g.senior, .1), thin: q(h.thin, .25), sick, preg: egg ? 0 : q(gestation(w, p.id, total), .2), seed: p.id }
}
export const lookNew = (p: Pick<NewPet, 'species' | 'genes' | 'sex' | 'id'>, stage = 5, g = 1): Look => ({ species: p.species, genes: p.genes, sex: p.sex, g, stage, senior: 0, thin: 0, sick: 0, preg: 0, seed: p.id })
const cache = new Map<string, Puppet>()
export function puppet(l: Look, wear: string | null, px: number): Puppet {
  const k = JSON.stringify([l, wear, px > 1.1 ? 2 : px > .5 ? 1 : 0]); let p = cache.get(k)
  if (!p) { p = new Puppet(l, wear); if (cache.size > 70) cache.delete(cache.keys().next().value!); cache.set(k, p) } else { cache.delete(k); cache.set(k, p) }
  return p.bake(Math.max(.35, Math.min(2.6, px)))
}
const ref = new Map<string, { h: number; w: number }>()
/** Maße des ausgewachsenen Tieres dieser Art */
export function adult(species: string) { let r = ref.get(species); if (!r) { const R = ANIMALS[species](new Kit({ species, genes: { coat: 0, eye: 0, pattern: 'uni', patternSeed: 1, body: 0, ear: 0, mark: .6, hue: 0, hidden: { coat: 0, pattern: 'uni', eye: 0 } }, sex: 'w', g: 1, stage: 5, senior: 0, thin: 0, sick: 0, preg: 0, seed: 'ref' })); ref.set(species, r = { h: R.h, w: R.w }) } return r }
export const heroScale = (l: Look) => { const a = adult(l.species); return Math.min(285 / a.h, 165 / a.w) * Math.pow(SP[l.species].size, .22) * lerp(1.95, 1, l.g) }
export const worldScale = (l: Look) => { const a = adult(l.species); return Math.min(205 / a.h, 130 / a.w) * Math.pow(SP[l.species].size, .75) * lerp(1.5, 1, l.g) }
