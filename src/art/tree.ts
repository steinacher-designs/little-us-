/** Euer Baum: wächst stufenlos, folgt den Jahreszeiten und trägt eure eingeritzten Initialen. Ursprung unten Mitte, ausgewachsen 300 Einheiten hoch. */
import { Part, SNOW, ell, mix, shade, type Pt, type Season } from './flora'
import { canvas, grade } from './brush'
import { clamp, lerp, rng } from '../engine/rng'

/** Geritzte Buchstaben: Linienzüge in einem 1 × 1 Feld, y nach unten */
const L: Record<string, string> = {
  A: '0,1 .5,0 1,1|.2,.62 .8,.62', B: '.05,0 .05,1|.05,0 .7,.06 .8,.26 .05,.48 .85,.56 .9,.86 .05,1', C: '.92,.14 .5,0 .08,.35 .1,.72 .5,1 .94,.86', D: '.05,0 .05,1|.05,0 .7,.12 .95,.5 .7,.9 .05,1', E: '.9,0 .08,0 .08,1 .92,1|.08,.5 .7,.5', F: '.92,0 .08,0 .08,1|.08,.48 .7,.48',
  G: '.92,.16 .5,0 .08,.35 .1,.75 .5,1 .92,.85 .92,.55 .58,.55', H: '.08,0 .08,1|.92,0 .92,1|.08,.5 .92,.5', I: '.5,0 .5,1', J: '.35,0 .85,0|.68,0 .68,.8 .4,1 .1,.8', K: '.08,0 .08,1|.9,0 .08,.55|.35,.4 .95,1', L: '.12,0 .12,1 .9,1', M: '.02,1 .1,0 .5,.6 .9,0 .98,1', N: '.08,1 .08,0 .92,1 .92,0', O: '.5,0 .1,.25 .08,.7 .5,1 .92,.72 .9,.25 .5,0',
  P: '.08,1 .08,0 .75,.06 .88,.3 .7,.52 .08,.55', Q: '.5,0 .1,.25 .08,.7 .5,1 .92,.72 .9,.25 .5,0|.6,.7 1,1.06', R: '.08,1 .08,0 .75,.06 .85,.28 .7,.48 .08,.52|.4,.52 .95,1', S: '.88,.12 .5,0 .12,.2 .3,.45 .72,.55 .9,.8 .5,1 .08,.88', T: '.02,0 .98,0|.5,0 .5,1', U: '.08,0 .1,.75 .5,1 .9,.75 .92,0', V: '.02,0 .5,1 .98,0', W: '0,0 .25,1 .5,.35 .75,1 1,0', X: '.05,0 .95,1|.95,0 .05,1', Y: '.02,0 .5,.5 .98,0|.5,.5 .5,1', Z: '.05,0 .95,0 .05,1 .95,1',
}
const plain = (c: string) => c.normalize('NFD')[0]?.toUpperCase() ?? ''
/** eure Initialen (eine bis sechs), darunter ein kleines, von Hand geritztes Herz */
export function carve(p: Part, x: number, y: number, h: number, ini: string[], wood = '#d8c6a4', cut = '#4b3a2a') {
  const w = Math.max(1, h * .1), scratch = (q: Pt[], k = 1) => { p.line(q.map(([a, b]) => [a + h * .035, b + h * .04] as Pt), w * .7 * k, wood, { a: .8, dry: .3 }).line(q, w * k, cut, { dry: .35 }) }
  const N = ini.length, n1 = N > 3 ? Math.ceil(N / 2) : N, h0 = h, y0 = y; if (N > 2) h = h0 * (N === 3 ? .74 : .56)
  ini.forEach((c, i) => { const row = N > 3 ? (i < n1 ? 0 : 1) : 0, cnt = row ? N - n1 : n1, k = row ? i - n1 : i, cx = N === 2 ? x + (i ? .22 : -1.0) * h : x + ((k - (cnt - 1) / 2) * 1.12 - .39) * h, y = N > 3 ? y0 - (row ? 0 : h * 1.44) : y0, d = c && dots(c), g = L[plain(c)] ?? L.I; for (const s of g.split('|')) scratch(s.split(' ').map(q => { const [a, b] = q.split(',').map(Number); return [cx + a * h * .78, y + (b - 1) * h + (i % 2 ? h * .05 : 0)] as Pt })); if (d) for (const e of [.25, .55]) scratch([[cx + e * h * .78, y - h * 1.24], [cx + e * h * .78 + h * .05, y - h * 1.16]]) })
  h = h0; const H = h * .52, X = x, Y = y + h * .42; scratch([[X, Y + H * .92], [X - H * .5, Y + H * .4], [X - H * .56, Y + H * .1], [X - H * .3, Y - H * .06], [X - H * .02, Y + H * .24]], .85); scratch([[X + H * .03, Y + H * .2], [X + H * .33, Y - H * .1], [X + H * .55, Y + H * .12], [X + H * .46, Y + H * .44], [X + H * .05, Y + H * .98]], .85)
}
const dots = (c: string) => /[ÄÖÜ]/i.test(c)
/** Astscheibe mit einem Ring je gemeinsamem Jahr */
export function ringDisc(p: Part, x: number, y: number, r: number, n: number) { p.blob(ell(x, y, r * 1.16, r * 1.1, 11), '#5d4a38', { rough: r * .05 }).blob(ell(x, y, r, r * .95, 11), '#d9c39c', { rough: r * .04 }); for (let i = 1; i <= Math.min(n, 24); i++) { const q = r * .92 * i / (Math.min(n, 24) + .6); p.line([...ell(x, y, q, q * .94, 12), [x, y - q * .94]], Math.max(.7, r * (n > 8 ? .035 : .055)), i === n ? '#8a5f3c' : '#a98660', { dry: .3, a: .95 }) } p.blob(ell(x, y, r * .07, r * .07, 5), '#7c5a3c', { rough: .2 }) }

export interface TreeLook { size: number; season: Season; snow: boolean; ini: string[]; rings: number }
export function paintTree(p: Part, o: TreeLook) {
  const r = rng('unserbaum'), S = o.size, H = 300 * S, tw = 9 + 33 * Math.pow(S, 1.25), top = -H * .4, bark = '#77604a', tips: { x: number; y: number; q: number; f: number }[] = [], segs: { a: Pt; b: Pt; w: number }[] = [], n = S < .5 ? 3 : 4
  const grow = (x: number, y: number, a: number, l: number, w: number, d: number, f: number) => { const b: Pt = [x + Math.cos(a) * l, y + Math.sin(a) * l], m: Pt = [(x + b[0]) / 2 + r.range(-.08, .08) * l, (y + b[1]) / 2 + r.range(-.05, .05) * l]; segs.push({ a: [x, y], b, w }); p.line([[x, y], m, b], w, shade(bark, d % 2 ? .06 : -.03), { dry: .35 }); if (!d) { tips.push({ x: b[0], y: b[1], q: r(), f }); return } const c = d === n - 1 ? 3 : 2; for (let i = 0; i < c; i++) grow(b[0], b[1], a + (i - (c - 1) / 2) * r.range(.62, .82) + r.range(-.12, .12) + (a + 1.57) * -.12, l * r.range(.66, .82), Math.max(1.2, w * .64), d - 1, f + i * .31) ; if (d < n - 1) tips.push({ x: b[0], y: b[1], q: r(), f: f + .5 }) }
  // Wurzeln, Schatten, Laub am Boden
  if (o.season === 'herbst') for (let i = 0; i < 70 * S + 12; i++) { const a = r() * 6.28, d = Math.sqrt(r()) * H * .42; p.blob(ell(Math.cos(a) * d, Math.sin(a) * d * .16 + 4, 3.6, 1.9, 6), ['#b5713a', '#c98f45', '#a5603a', '#9c8a4a'][i % 4], { rough: .5, dry: .2 }) }
  if (o.snow) p.blob([[-tw * 2.2, 5], [-tw, -3], [0, -5], [tw, -3], [tw * 2.3, 5], [0, 9]], SNOW, { rough: 2 })
  for (const d of [-1, 0, 1]) grow(d * tw * .16, top + Math.abs(d) * H * .05, -1.57 + d * .62 + r.range(-.06, .06), H * .2, tw * (d ? .46 : .62), n - 1, d + 1)
  p.blob([[-tw * .92, 4], [-tw * .56, -H * .05], [-tw * .46, -H * .2], [-tw * .47, top * .82], [-tw * .44, top * 1.0], [-tw * .16, top * 1.13], [0, top * 1.16], [tw * .18, top * 1.12], [tw * .44, top * 1.0], [tw * .45, top * .8], [tw * .44, -H * .2], [tw * .56, -H * .05], [tw * 1.0, 4], [tw * .3, 1], [0, 6], [-tw * .34, 1]], bark, { rough: 1 + S }).ticks(-tw * .1, top * .5, tw * .42, H * .19, Math.round(26 + 40 * S), shade(bark, -.3), { ang: 1.57, fan: 0, len: 9 + 9 * S, w: 1.5 }).ticks(-tw * .24, top * .5, tw * .16, H * .18, Math.round(12 + 16 * S), shade(bark, .3), { ang: 1.57, fan: 0, len: 8 + 6 * S, w: 1.3 })
  if (S > .5) for (const [x, y] of [[-tw * .9, 3], [tw * .95, 4]] as Pt[]) p.line([[x * .5, -H * .03], [x * 1.5, y + 3]], tw * .16, bark)
  // Krone
  const col = { fruehling: ['#a9b377', '#bcc48d', '#98a566'], sommer: ['#6f8248', '#82945a', '#5c7040'], herbst: ['#b98a52', '#a9763f', '#c39e64'], winter: ['#000'] }[o.season], q0 = H * lerp(.115, .092, S)
  if (o.season !== 'winter') {
    const keep = tips.filter(t => o.season !== 'herbst' || t.q < .62); keep.forEach((t, i) => { const q = q0 * lerp(.8, 1.3, t.q) * (o.season === 'fruehling' ? .82 : o.season === 'herbst' ? .74 : 1.06); p.blob(ell(t.x, t.y, q, q * .84, 9), shade(col[i % 3], -.07), { rough: 2 + S * 2.4 }) })
    keep.forEach((t, i) => { const q = q0 * lerp(.5, .82, t.q); p.blob(ell(t.x - q * .35, t.y - q * .4, q, q * .8, 9), shade(col[(i + 1) % 3], .08), { rough: 2 + S * 2 }).ticks(t.x - q * .3, t.y - q * .4, q * 1.1, q * .9, 7, shade(col[i % 3], .3), { len: 5 + 4 * S, w: 1.8 }).ticks(t.x + q * .5, t.y + q * .5, q, q * .7, 5, shade(col[i % 3], -.25), { len: 5 + 4 * S, w: 1.7 }) })
    if (o.season === 'fruehling') for (const t of keep) for (let i = 0; i < 9; i++) { const a = r() * 6.28, d = Math.sqrt(r()) * q0 * 1.15, s = r.range(1.9, 3.3) * (.7 + S * .5); p.blob(ell(t.x + Math.cos(a) * d, t.y + Math.sin(a) * d * .85, s, s * .9, 6), ['#f4ece4', '#ead6cd', '#f4ece4', '#e0c3b9'][i % 4], { rough: .5, dry: .15 }) }
    if (o.season === 'sommer' && S > .5) for (const t of keep.filter((_, i) => i % 3 === 0)) p.blob(ell(t.x + q0 * .3, t.y + q0 * .4, 2.6, 2.8, 6), '#a9563f', { rough: .3, dry: .1 })
  } else if (o.snow) for (const s of segs) { const dx = s.b[0] - s.a[0], dy = s.b[1] - s.a[1]; if (Math.abs(dx) < Math.abs(dy) * .35) continue; const k = s.w * .5 + 1; p.line([[s.a[0] + dx * .12, s.a[1] + dy * .12 - k], [s.a[0] + dx * .55, s.a[1] + dy * .55 - k - .6], [s.a[0] + dx * .96, s.a[1] + dy * .96 - k * .8]], Math.max(1.6, s.w * .55), SNOW, { dry: .3 }) }
  if (o.rings > 0) ringDisc(p, tw * .2, top * .86, Math.max(3, tw * .15), o.rings)
  p.blob(ell(0, -H * .175, tw * .36, tw * .34, 9), mix(bark, '#b89c78', .6), { rough: 1, a: .7, dry: .2, clip: true })
  carve(p, 0, -H * .16, Math.max(4.4, tw * .29), o.ini)
}
const cache = new Map<string, Part>()
export function treeSprite(o: TreeLook, px = 1.6): Part { const s = Math.round(o.size * 50) / 50, k = [s, o.season, o.snow, o.ini.join(), o.rings, px > 1.7 ? 2 : 1].join('|'); let p = cache.get(k); if (!p) { p = new Part('baum', 0, 0, rng('rinde')); p.tone = c => c[0] === '#' ? mix(grade(c), c, .3) : c; paintTree(p, { ...o, size: s }); p.bake(Math.min(2.4, px)); if (cache.size > 10) cache.delete(cache.keys().next().value!); cache.set(k, p) } return p }
/** Nahaufnahme der Rinde mit Initialen und Jahresringen */
export function barkSprite(ini: string[], rings: number): HTMLCanvasElement {
  const p = new Part('rinde', 0, 0, rng('nah')), W = 340, Hh = 170, b = '#7d6650'; p.tone = c => c[0] === '#' ? mix(grade(c), c, .3) : c; p.blob([[-20, -20], [W / 2, -20], [W + 20, -20], [W + 20, Hh / 2], [W + 20, Hh + 20], [W / 2, Hh + 20], [-20, Hh + 20], [-20, Hh / 2]], b, { rough: 0, dry: 0 }); const r = rng('borke'); for (let i = 0; i < 230; i++) { const x = r() * W, y = r() * Hh, l = r.range(14, 46); p.line([[x, y], [x + r.range(-3, 3), y + l * .5], [x + r.range(-2, 2), y + l]], r.range(1, 3.6), shade(b, r.chance(.6) ? r.range(-.34, -.1) : r.range(.08, .3)), { a: .75 }) }
  p.blob(ell(rings ? 122 : 170, 84, 84, 60, 14), mix(b, '#b89c78', .55), { rough: 5, a: .62 }); carve(p, rings ? 122 : 170, 88, 50, ini); if (rings) ringDisc(p, 262, 84, 42, rings); const c = canvas(W * 2, Hh * 2), x = c.getContext('2d')!; x.scale(2, 2); p.paint(x); return c
}
void clamp
