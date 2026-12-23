/** Pinsel-Engine: raue Konturen, trockene Kanten, Haarstriche, Papierkorn. Alles prozedural auf Canvas 2D. */
import { rng, type Rng } from '../engine/rng'
export type Pt = [number, number]
export type Ctx = CanvasRenderingContext2D
export const canvas = (w: number, h: number) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h)); return c }

const rgb = (h: string) => { const n = parseInt(h.slice(1, 7), 16); return [n >> 16, (n >> 8) & 255, n & 255] }
const hex = (a: number[]) => '#' + a.map(v => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('')
export const mix = (a: string, b: string, t: number) => { const x = rgb(a), y = rgb(b); return hex(x.map((v, i) => v + (y[i] - v) * t)) }
export const shade = (c: string, t: number) => (t < 0 ? mix(c, '#1b1a17', -t) : mix(c, '#fff8e8', t))
/** Natürliche Abstufung für Landschaft und Gegenstände: leicht entsättigt, Orange wird zu Lehm, Gelbgrün zu Salbei. Tiere bleiben davon unberührt. */
export function grade(c: string): string {
  if (c[0] !== '#') return c
  const [r, g, b] = rgb(c).map(v => v / 255), mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn, l = (mx + mn) / 2; let s = d ? d / (1 - Math.abs(2 * l - 1)) : 0, h = !d ? 0 : mx === r ? ((g - b) / d + 6) % 6 * 60 : mx === g ? ((b - r) / d + 2) * 60 : ((r - g) / d + 4) * 60
  if (h < 48 || h > 330) { h = h > 330 ? 14 : 31 + (h - 31) * .55; s *= s > .4 ? .5 : .74 } else if (h < 165) { h += (98 - h) * .42; s *= .8 } else s *= .85
  const L = l + (.9 - l) * .03, C = (1 - Math.abs(2 * L - 1)) * s, X = C * (1 - Math.abs(h / 60 % 2 - 1)), m = L - C / 2, [R, G, B] = h < 60 ? [C, X, 0] : h < 120 ? [X, C, 0] : h < 180 ? [0, C, X] : h < 240 ? [0, X, C] : h < 300 ? [X, 0, C] : [C, 0, X]
  return hex([(R + m) * 255, (G + m) * 255, (B + m) * 255])
}
export const alpha = (c: string, a: number) => { const [r, g, b] = rgb(c); return `rgba(${r},${g},${b},${a})` }
export const lum = (c: string) => { const v = rgb(c); return v[0] * .3 + v[1] * .59 + v[2] * .11 }
export function tune(c: string, hue: number, sick: number) {   // leichte individuelle Verschiebung + Blässe
  const v = rgb(c), l = v[0] * .3 + v[1] * .59 + v[2] * .11, w = hue * 7
  return mix(hex([v[0] + w, v[1] + w * .15, v[2] - w * .9]), hex([l * .98 + 6, l + 5, l * .93 + 4]), sick * .55)
}

/** Geschlossene oder offene Catmull-Rom-Kurve als Polylinie */
export function curve(p: Pt[], closed = true, step = 5): Pt[] {
  const n = p.length, out: Pt[] = [], at = (i: number) => closed ? p[(i + n) % n] : p[Math.max(0, Math.min(n - 1, i))]
  if (n < 3 && !closed) { const [a, b] = [p[0], p[n - 1]], k = Math.max(2, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / step)); for (let i = 0; i <= k; i++) out.push([a[0] + (b[0] - a[0]) * i / k, a[1] + (b[1] - a[1]) * i / k]); return out }
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)], k = Math.max(2, Math.ceil(Math.hypot(c[0] - b[0], c[1] - b[1]) / step))
    for (let j = 0; j < k; j++) { const t = j / k, t2 = t * t, t3 = t2 * t; out.push([0, 1].map(q => .5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t2 + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t3)) as Pt) }
  }
  if (!closed) out.push(p[n - 1]); return out
}
export const ell = (cx: number, cy: number, rx: number, ry: number, n = 12): Pt[] => Array.from({ length: n }, (_, i) => { const a = i / n * Math.PI * 2; return [cx + Math.sin(a) * rx, cy - Math.cos(a) * ry] })
/** rechte Konturhälfte von oben nach unten → symmetrische Form */
export const mir = (p: Pt[]): Pt[] => [...p, ...p.filter(q => q[0] !== 0).reverse().map(([x, y]) => [-x, y] as Pt)]

let grain: HTMLCanvasElement | null = null
/** Papierkorn: kleine, unregelmäßige Löcher und Kratzer */
export function grainTile(): HTMLCanvasElement {
  if (grain) return grain
  const S = 320, c = grain = canvas(S, S), x = c.getContext('2d')!, r = rng(77)
  for (let i = 0; i < 1500; i++) { x.fillStyle = `rgba(0,0,0,${r.range(.08, .5)})`; const s = r() < .9 ? r.range(.4, 1.1) : r.range(1, 1.9); x.fillRect(r() * S, r() * S, s, s * r.range(.6, 1.6)) }
  for (let i = 0; i < 60; i++) { x.strokeStyle = `rgba(0,0,0,${r.range(.05, .22)})`; x.lineWidth = r.range(.4, 1); const a = r() * S, b = r() * S, q = r.range(-.4, .4) + 1.3, l = r.range(4, 22); x.beginPath(); x.moveTo(a, b); x.lineTo(a + Math.cos(q) * l, b + Math.sin(q) * l); x.stroke() }
  return c
}
export interface BlobOpt { rough?: number; dry?: number; clip?: boolean; a?: number }
export interface FurOpt { len: number; gap?: number; down?: number; w?: number; from?: number; to?: number }

export function drawBlob(c: Ctx, r: Rng, pts: Pt[], color: string, o: BlobOpt = {}) {
  const line = curve(pts), n = line.length, amp = o.rough ?? 1.5, seeds = Array.from({ length: 24 }, () => r.range(-1, 1))
  const j = line.map(([x, y], i): Pt => { const u = i / n * 24, k = Math.floor(u), f = u - k, v = seeds[k % 24] * (1 - f) + seeds[(k + 1) % 24] * f; return [x + v * amp + r.range(-.45, .45) * amp, y + v * amp * .7 + r.range(-.45, .45) * amp] })
  c.save(); if (o.clip) c.globalCompositeOperation = 'source-atop'; c.globalAlpha = o.a ?? 1
  c.fillStyle = color; c.beginPath(); j.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.closePath(); c.fill()
  const d = o.dry ?? .5
  c.strokeStyle = color; c.lineCap = 'round'
  for (let i = 0; i < n * d * .35; i++) { const s = r.int(n), l = 2 + r.int(6), off = r.range(-.5, 2.2) * Math.min(1.4, amp); c.lineWidth = r.range(.5, 1.7); c.globalAlpha = (o.a ?? 1) * r.range(.35, .95); c.beginPath(); for (let q = 0; q <= l; q++) { const [x, y] = j[(s + q) % n], [a, b] = j[(s + q + 1) % n], dx = a - x, dy = b - y, m = Math.hypot(dx, dy) || 1; const X = x + dy / m * off, Y = y - dx / m * off; q ? c.lineTo(X, Y) : c.moveTo(X, Y) } c.stroke() }
  c.restore()
}
/** Haarbüschel entlang einer Kontur, wie kurze Kreidestriche */
export function drawFur(c: Ctx, r: Rng, pts: Pt[], color: string, o: FurOpt, closed = true) {
  const line = curve(pts, closed, 3), n = line.length, gap = o.gap ?? 4; let area = 0
  for (let i = 0; i < n; i++) { const [x, y] = line[i], [a, b] = line[(i + 1) % n]; area += x * b - a * y }
  const sg = area > 0 ? 1 : -1; c.save(); c.strokeStyle = color; c.lineCap = 'round'
  let clump = 0, cl = 1
  for (let i = Math.floor((o.from ?? 0) * n); i < (o.to ?? 1) * n - 1; i += Math.max(1, Math.round(gap / 3 * r.range(.5, 1.5)))) {
    const [x, y] = line[i], [a, b] = line[(i + 1) % n], m = Math.hypot(a - x, b - y) || 1
    if (clump-- <= 0) { clump = 2 + r.int(5); cl = r() < .22 ? .15 : r.range(.55, 1.25) }
    let nx = (b - y) / m * sg, ny = -(a - x) / m * sg; ny += (o.down ?? .6) * (1 - Math.max(0, -ny) * .7); const k = Math.hypot(nx, ny) || 1; nx /= k; ny /= k
    const l = o.len * cl * r.range(.7, 1.2) * (ny > .85 ? .45 : 1), q = r.range(-.25, .25); c.lineWidth = (o.w ?? 2.1) * r.range(.45, 1.15); c.globalAlpha = r.range(.6, 1)
    c.beginPath(); c.moveTo(x - nx * 5, y - ny * 5); c.quadraticCurveTo(x + nx * l * .5 - ny * q * l * .5, y + ny * l * .5 + nx * q * l * .5, x + nx * l, y + ny * l + (o.down ?? .6) * l * .15); c.stroke()
  }
  c.restore()
}
/** Pinselstrich aus mehreren Borsten mit Druckverlauf */
export function drawStroke(c: Ctx, r: Rng, pts: Pt[], w: number, color: string, o: { clip?: boolean; a?: number; dry?: number; closed?: boolean } = {}) {
  const line = curve(pts, !!o.closed, 3), n = line.length; if (n < 2) return
  c.save(); if (o.clip) c.globalCompositeOperation = 'source-atop'; c.strokeStyle = color; c.lineCap = 'round'; c.lineJoin = 'round'
  const B = Math.max(1, Math.round(w / 1.5))
  for (let b = 0; b < B; b++) {
    const off = B === 1 ? 0 : (b / (B - 1) - .5) * (w - 1.4), s = r() < .3 ? r.int(Math.ceil(n * .15)) : 0, e = n - (r() < .4 ? r.int(Math.ceil(n * .2)) : 0)
    c.lineWidth = Math.min(w, (B === 1 ? w : 2.1) * r.range(.85, 1.15)); c.globalAlpha = (o.a ?? 1) * (o.dry && r() < o.dry ? r.range(.2, .6) : 1); c.beginPath()
    for (let i = s; i < e; i++) { const [x, y] = line[i], p = line[Math.min(n - 1, i + 1)], q = line[Math.max(0, i - 1)], dx = p[0] - q[0], dy = p[1] - q[1], m = Math.hypot(dx, dy) || 1, t = i / (n - 1), pr = o.closed ? 1 : .55 + .45 * Math.sin(Math.min(1, t * 1.3 + .12) * Math.PI * .75); const X = x - dy / m * off * pr + r.range(-.22, .22), Y = y + dx / m * off * pr + r.range(-.22, .22); i === s ? c.moveTo(X, Y) : c.lineTo(X, Y) }
    c.stroke()
  }
  c.restore()
}

/** Ein bewegliches Bildteil. Zeichenbefehle werden gesammelt, dann einmal in einen passenden Puffer gemalt. */
export class Part {
  ops: ((c: Ctx) => void)[] = []; x0 = 1e9; y0 = 1e9; x1 = -1e9; y1 = -1e9
  tone: (c: string) => string = c => c
  ox = 0; oy = 0; s = 1; sy = 1; img: HTMLCanvasElement | null = null; grain = 1
  constructor(public role: string, public px: number, public py: number, public r: Rng) {}
  /** lokales Koordinatensystem setzen */
  o(x: number, y: number, s = 1, sy = s) { this.ox = x; this.oy = y; this.s = s; this.sy = sy; return this }
  private t(p: Pt[], pad = 4): Pt[] { return p.map(([x, y]) => { const X = this.ox + x * this.s, Y = this.oy + y * this.sy; this.x0 = Math.min(this.x0, X - pad); this.x1 = Math.max(this.x1, X + pad); this.y0 = Math.min(this.y0, Y - pad); this.y1 = Math.max(this.y1, Y + pad); return [X, Y] }) }
  blob(p: Pt[], color: string, o: BlobOpt = {}) { color = this.tone(color); if (o.clip) { const [a, b, c, d] = [this.x0, this.y0, this.x1, this.y1], q = this.t(p); [this.x0, this.y0, this.x1, this.y1] = [a, b, c, d]; this.ops.push(c => drawBlob(c, this.r, q, color, o)) } else { const q = this.t(p); this.ops.push(c => drawBlob(c, this.r, q, color, o)) } return this }
  fur(p: Pt[], color: string, o: FurOpt, closed = true) { color = this.tone(color); const q = this.t(p, o.len * 1.6 + 5); this.ops.push(c => drawFur(c, this.r, q, color, o, closed)); return this }
  line(p: Pt[], w: number, color: string, o: { clip?: boolean; a?: number; dry?: number; closed?: boolean } = {}) { color = this.tone(color); const [a, b, c, d] = [this.x0, this.y0, this.x1, this.y1], q = this.t(p, w); if (o.clip) [this.x0, this.y0, this.x1, this.y1] = [a, b, c, d]; this.ops.push(c => drawStroke(c, this.r, q, w * Math.sqrt(this.s === 0 ? 1 : 1), color, o)); return this }
  /** lose Striche über einer Fläche, wie Kreideschraffur */
  ticks(cx: number, cy: number, rx: number, ry: number, n: number, color: string, o: { len?: number; w?: number; ang?: number; fan?: number } = {}) {
    color = this.tone(color); const X = this.ox + cx * this.s, Y = this.oy + cy * this.sy, RX = rx * this.s, RY = ry * this.sy
    this.ops.push(c => { c.save(); c.globalCompositeOperation = 'source-atop'; c.strokeStyle = color; c.lineCap = 'round'
      for (let i = 0; i < n; i++) { const a = this.r() * 6.283, d = Math.sqrt(this.r()), x = X + Math.cos(a) * d * RX, y = Y + Math.sin(a) * d * RY, l = (o.len ?? 9) * this.r.range(.5, 1.4), an = (o.ang ?? 1.45) + (x - X) / RX * -(o.fan ?? .7) + this.r.range(-.18, .18); c.lineWidth = (o.w ?? 1.2) * this.r.range(.6, 1.3); c.globalAlpha = this.r.range(.35, .9); c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(an) * l, y + Math.sin(an) * l); c.stroke() }
      c.restore() }); return this
  }
  /** direkt in einen vorhandenen Kontext malen (Landschaften) */
  paint(c: Ctx) { for (const f of this.ops) f(c); this.ops = []; return this }
  bake(px: number) {
    if (this.img || this.x1 < this.x0) return this
    this.x0 -= 3; this.y0 -= 3; this.x1 += 3; this.y1 += 3
    const im = canvas((this.x1 - this.x0) * px, (this.y1 - this.y0) * px), c = im.getContext('2d')!; c.scale(px, px); c.translate(-this.x0, -this.y0)
    for (const f of this.ops) f(c)
    if (this.grain) { c.globalCompositeOperation = 'destination-out'; c.globalAlpha = .5 * this.grain; const pt = c.createPattern(grainTile(), 'repeat')!; c.fillStyle = pt; c.translate(this.r() * 200, this.r() * 200); c.scale(1.15, 1.15); c.fillRect(-900, -1400, 2400, 2600) }
    this.img = im; this.ops = []; return this
  }
}
