import { Part, lum, ell, mir, shade, tune, type Pt } from '../brush'
import type { Genes, Sex } from '../../engine/types'
import { SP, coatOf } from '../../config/species'
import { EYE_COLORS } from '../../config/game'
import { lerp, rng, smooth, type Rng } from '../../engine/rng'

export interface Look { species: string; genes: Genes; sex: Sex; g: number; stage: number; senior: number; thin: number; sick: number; preg: number; seed: string }
export interface Rig { parts: Part[]; eyes: { x: number; y: number; r: number }[]; head: Pt; neck: { x: number; y: number; w: number }; crown: { x: number; y: number; w: number }; mouth: Pt; h: number; w: number; eyeColor: string; lid: string; rim: string }
/** Werkzeugkasten einer Tierzeichnung. Jede Art baut daraus einen eigenen Körper. */
export class Kit {
  base: string; belly: string; acc: string; dark: string; r: Rng; parts: Part[] = []; g: number; b: number
  eyes: Rig['eyes'] = []; constructor(public k: Look) {
    const c = coatOf(SP[k.species], k.genes.coat), f = (x: string) => tune(x, k.genes.hue, k.sick)
    this.base = f(c[1]); this.belly = f(c[2]); this.acc = f(c[3]); this.dark = f(c[4]); this.g = smooth(k.g); this.b = 1 - this.g; this.r = rng(k.seed)
  }
  /** Wert zwischen Neugeborenem und Ausgewachsenem */
  L = (baby: number, adult: number) => lerp(baby, adult, this.g)
  get ear() { return 1 + this.k.genes.ear * .16 } get wide() { return (1 + this.k.genes.body * .09) * (1 - this.k.thin * .16) * (1 + this.k.preg * .2) } get mark() { return this.k.genes.mark }
  get lo() { return shade(this.base, -.22) } get hi() { return shade(this.base, .3) }
  part(role: string, px: number, py: number) { const p = new Part(role, px, py, rng(this.k.seed + role + this.parts.length)); this.parts.push(p); return p }
  eye(x: number, y: number, r: number) { this.eyes.push({ x, y, r: r * (1 + this.b * .12) }) }
  /** vererbbares Fellmuster, in die bereits gemalte Form geklippt */
  pattern(p: Part, cx: number, cy: number, rx: number, ry: number, col = this.acc) {
    const r = rng(this.k.genes.patternSeed + (p.role === 'head' ? 1 : 0)), pt = this.k.genes.pattern
    if (pt === 'flecken') for (let i = 0; i < 4; i++) { const a = r() * 6.28, d = r.range(.35, .95), s = r.range(.28, .55); p.blob(ell(cx + Math.cos(a) * d * rx, cy + Math.sin(a) * d * ry, rx * s, ry * s, 9).map(([x, y]) => [x + r.range(-1, 1) * rx * .08, y + r.range(-1, 1) * ry * .08]), col, { clip: true, rough: 2.4 }) }
    if (pt === 'tupfen') for (let i = 0; i < 22; i++) { const a = r() * 6.28, d = Math.sqrt(r()), s = r.range(2.4, 6); p.blob(ell(cx + Math.cos(a) * d * rx, cy + Math.sin(a) * d * ry, s, s * .85, 7), col, { clip: true, rough: .9 }) }
    if (pt === 'streifen') for (let i = 0; i < 5; i++) { const y = cy - ry * .75 + i * ry * .36, w = r.range(4, 7); for (const s of [-1, 1]) p.line([[cx + s * rx * 1.05, y - 4], [cx + s * rx * .72, y + 3], [cx + s * rx * r.range(.35, .5), y + 1]], w, col, { clip: true, dry: .3 }) }
    if (pt === 'sattel') p.blob(ell(cx + r.range(-.15, .15) * rx, cy - ry * .75, rx * 1.05, ry * .7, 11), col, { clip: true, rough: 2.6 })
  }
  /** Bein: Säule mit Pfote */
  leg(role: string, x: number, top: number, w: number, col: string, o: { foot?: string; fw?: number; fh?: number; lean?: number; y?: number; toes?: boolean } = {}) {
    const p = this.part(role, x, top), y = o.y ?? 0, fw = o.fw ?? w * 1.25, fh = o.fh ?? w * .6, ln = o.lean ?? 0
    p.blob([[x - w / 2, top], [x + w / 2, top], [x + w * .46 + ln, y - fh], [x + fw / 2 + ln, y - fh * .35], [x + fw * .42 + ln, y], [x - fw * .42 + ln, y], [x - fw / 2 + ln, y - fh * .35], [x - w * .46 + ln, y - fh]], col)
    if (o.foot) p.blob([[x - fw * .6 + ln, y - fh], [x + fw * .6 + ln, y - fh], [x + fw * .62 + ln, y + 6], [x - fw * .62 + ln, y + 6]], o.foot, { clip: true })
    if (o.toes !== false) for (const d of [-.16, .16]) p.line([[x + ln + fw * d, y - fh * .5], [x + ln + fw * d, y - 1]], 1.4, this.dark, { clip: true })
    return p
  }
  /** kleine Striche wie im Bilderbuch: hell und dunkel */
  sketch(p: Part, cx: number, cy: number, rx: number, ry: number, n = 14) { p.ticks(cx, cy, rx, ry, n, shade(this.base, -.35)); p.ticks(cx, cy, rx, ry, Math.round(n * .8), shade(this.base, .35), { w: 1.5 }); if (this.k.senior) p.ticks(cx, cy, rx, ry, Math.round(n * 2 * this.k.senior), '#e9e5da', { w: 1.6 }) }
  /** graue Schnauze im Alter */
  grey(p: Part, cx: number, cy: number, rx: number, ry: number) { if (this.k.senior) p.blob(ell(cx, cy, rx, ry), '#e4dfd3', { clip: true, a: .55 * this.k.senior, rough: 3 }) }
  mouth(p: Part, x: number, y: number, w: number, d = 1) { const e = lerp(-.14, .32 * d, this.g), m = lerp(.4, .3, this.g); p.line([[x, y - w * .35], [x, y]], 1.9, this.dark).line([[x - w, y + w * e], [x - w * .45, y + w * m], [x, y]], 2.1, this.dark).line([[x + w, y + w * e], [x + w * .45, y + w * m], [x, y]], 2.1, this.dark) }
  done(r: Omit<Rig, 'parts' | 'eyes' | 'eyeColor' | 'lid' | 'rim'>): Rig { return { ...r, parts: this.parts, eyes: this.eyes, eyeColor: EYE_COLORS[this.k.genes.eye % EYE_COLORS.length], lid: this.base, rim: lum(this.base) < 95 ? shade(this.base, .28) : '' } }
}
export type Draw = (k: Kit) => Rig
export { ell, mir, shade, type Pt }
