import { GAME, EYE_COLORS } from '../config/game'
import { SP } from '../config/species'
import type { Genes, NewPet, Play, Sex, Trait } from './types'
import { clamp, rng, type Rng } from './rng'
export const TRAITS: Trait[] = ['neugierig', 'verschlafen', 'verspielt', 'schüchtern', 'frech', 'verfressen', 'anhänglich', 'unabhängig']
export const PLAYS: Play[] = ['ball', 'verstecken', 'suchen', 'klettern', 'tanzen', 'planschen']
export const PLAY_NAMES: Record<Play, string> = { ball: 'Ball holen', verstecken: 'Verstecken', suchen: 'Suchspiele', klettern: 'Klettern', tanzen: 'Tanzen', planschen: 'Planschen' }

export function founderGenes(species: string, r: Rng, coat?: number): Genes {
  const sp = SP[species]
  return {
    coat: coat ?? r.int(sp.coats.length), eye: r.int(EYE_COLORS.length), pattern: r.pick(sp.patterns), patternSeed: r.int(1e9),
    body: r.range(-.8, .8), ear: r.range(-.8, .8), mark: r.range(.25, .95), hue: r.range(-1, 1),
    hidden: { coat: r.chance(.12) ? 100 + r.int(sp.rare.length) : r.int(sp.coats.length), pattern: r.pick(sp.patterns), eye: r.int(EYE_COLORS.length) },
  }
}
/** Jede Anlage kommt zu 70 % sichtbar, zu 30 % verdeckt vom jeweiligen Elternteil; danach Mutation und seltene Varianten. */
export function childGenes(species: string, a: Genes, b: Genes, r: Rng): Genes {
  const sp = SP[species], O = GAME.offspring
  const gene = <T,>(vis: (g: Genes) => T, hid: (g: Genes) => T) => { const from = (g: Genes) => (r.chance(.7) ? vis(g) : hid(g)); const x = from(a), y = from(b); return r.chance(.5) ? [x, y] as const : [y, x] as const }
  const num = (k: 'body' | 'ear' | 'mark' | 'hue', lo: number) => clamp((r.chance(.5) ? a[k] : b[k]) * .6 + (a[k] + b[k]) * .2 + r.range(-.25, .25), lo, 1)
  const [coat, hCoat] = gene(g => g.coat, g => g.hidden.coat), [pattern, hPat] = gene(g => g.pattern, g => g.hidden.pattern), [eye, hEye] = gene(g => g.eye, g => g.hidden.eye)
  let c = coat, p = pattern
  if (r.chance(O.mutationChance)) p = r.pick(sp.patterns)
  if (r.chance(O.mutationChance)) c = r.int(sp.coats.length)
  if (r.chance(O.rareChance)) c = 100 + r.int(sp.rare.length)
  return { coat: c, eye, pattern: p, patternSeed: r.int(1e9), body: num('body', -1), ear: num('ear', -1), mark: num('mark', 0), hue: num('hue', -1), hidden: { coat: hCoat, pattern: hPat, eye: hEye } }
}
export function makeFounder(id: string, species: string, name: string, sex: Sex, seed: string, coat?: number): NewPet {
  const r = rng(seed), sp = SP[species]
  return { id, species, name, sex, genes: founderGenes(species, r, coat), trait: r.pick(TRAITS), favFood: r.pick(sp.diet), favPlay: r.pick(PLAYS) }
}
/** Wurf ist allein durch die Ereignis-ID bestimmt: beide Geräte berechnen dieselben Jungtiere. */
export function makeLitter(offId: string, mother: NewPet, father: NewPet, count: number): NewPet[] {
  return Array.from({ length: count }, (_, i) => {
    const r = rng(offId + ':' + i)
    return {
      id: `${offId}-${i}`, species: mother.species, name: '', sex: r.chance(.5) ? 'w' : 'm', genes: childGenes(mother.species, mother.genes, father.genes, r),
      trait: r.chance(.6) ? r.pick([mother.trait, father.trait]) : r.pick(TRAITS), favFood: r.pick([mother.favFood, father.favFood, r.pick(SP[mother.species].diet)]), favPlay: r.pick([mother.favPlay, father.favPlay, r.pick(PLAYS)]),
    }
  })
}
