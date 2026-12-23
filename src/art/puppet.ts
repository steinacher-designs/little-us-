/** Papierfigur: fügt die gemalten Teile zusammen und bewegt sie. Ein Puppet = ein Tier in einem bestimmten Aussehen. */
import { Part, drawStroke, drawBlob, ell, mir, shade, alpha, type Ctx, type Pt } from './brush'
import { Kit, type Look, type Rig } from './animals/kit'
import { ANIMALS } from './animals'
import { SP } from '../config/species'
import { accessory } from './accessories'
import { clamp, rng, smooth } from '../engine/rng'
import type { Sprite } from './items'

export type Anim = 'idle' | 'walk' | 'sleep' | 'eat' | 'joy' | 'love' | 'spin' | 'bow' | 'wave' | 'sing' | 'flip' | 'dance' | 'shy' | 'groom' | 'sniff' | 'wobble' | 'run' | 'swim' | 'climb' | 'stretch' | 'lift' | 'slide' | 'kick' | 'yawn' | 'shake' | 'peek' | 'nuzzle'
export interface Pose { t: number; anim: Anim; p?: number; dir?: 1 | -1; look?: number; tired?: number; wag?: number; lean?: number; carry?: Sprite | null }
const HEAD = new Set(['head', 'earL', 'earR'])

export class Puppet {
  rig: Rig; front: Part[] = []; scale: number; sp; seed: number; baked = 0; cute = 0; hs = 1
  constructor(public look: Look, public wear: string | null = null) {
    this.sp = SP[look.species]; this.rig = ANIMALS[look.species](new Kit(look)); this.seed = rng(look.seed)() * 100
    // Wachstum der Gesamtgröße: stufenlos
    this.scale = .42 + .58 * look.g
    // Kindchenschema: je jünger, desto größer Kopf und Augen. Verliert sich bis zum heranwachsenden Tier.
    this.cute = smooth(1 - look.g / .72); this.hs = 1 + (this.rig.neck.y > -this.rig.h * .3 ? .05 : .25) * this.cute; this.rig.h = Math.max(this.rig.h * .94, -(this.rig.neck.y + (-this.rig.h - this.rig.neck.y) * this.hs))
    const r = rng(look.seed + 'x'), R = this.rig
    if (look.stage === 0 && this.sp.birth === 'ei') {
      const w = Math.max(40, R.w * .85), h = R.h * .34, zig = (y: number): Pt[] => Array.from({ length: 9 }, (_, i) => [-w + i * w / 4, y + (i % 2 ? -h * .22 : h * .1)] as Pt)
      const p = new Part('front', 0, 0, r); const z = zig(-h); p.ops.push(c => { c.fillStyle = '#efe6d2'; c.beginPath(); z.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.bezierCurveTo(w * 1.05, h * .1, w * .5, 8, 0, 8); c.bezierCurveTo(-w * .5, 8, -w * 1.05, h * .1, -w, -h); c.fill() }); p.x0 = -w * 1.1; p.x1 = w * 1.1; p.y0 = -h * 1.4; p.y1 = 14; p.ticks(0, -h * .35, w * .8, h * .5, 16, '#b9a98c', { len: 5 }); this.front.push(p)
      const q = new Part('head', 0, R.crown.y, r).o(R.crown.x, R.crown.y + 5); const cw = Math.max(18, R.crown.w * .8); q.blob([[-cw, 2], [-cw * .8, -cw * .5], [0, -cw * .82], [cw * .8, -cw * .5], [cw, 2], [cw * .6, -4], [cw * .3, 4], [0, -4], [-cw * .3, 4], [-cw * .6, -4]], '#efe6d2', { rough: 1 }).ticks(0, -cw * .3, cw * .7, cw * .4, 7, '#b9a98c', { len: 4 }); R.parts.push(q)
    } else if (look.stage === 0 && this.sp.birth === 'traechtig') {
      const w = R.w * 1.12, h = R.h * .25, p = new Part('front', 0, 0, r); p.blob([[-w, 2], [-w * 1.02, -h * .5], [-w * .6, -h], [0, -h * .82], [w * .55, -h * 1.02], [w * 1.02, -h * .5], [w, 2], [0, 8]], '#8d9a78', { rough: 2.6 }); for (let i = 0; i < 5; i++) p.line([[-w, -h * .12 - i * h * .2], [0, -h * .02 - i * h * .2], [w, -h * .14 - i * h * .2]], 2.4, i % 2 ? '#d9d2bd' : '#626d50', { clip: true, dry: .5 }); this.front.push(p)
    }
    if (look.stage === 6 && !wear) { const c = R.crown, p = new Part('head', c.x, c.y, r).o(c.x + c.w * .62, c.y + 6); p.line([[-7, 8], [2, -4], [10, -15]], 2.4, '#59643f'); for (const [x, y] of [[3, -12], [11, -8], [12, -20]]) p.blob(ell(x, y, 5, 3.4, 7), '#7f8a5c', { rough: .7 }); p.blob(ell(-4, 0, 5.5, 5.5, 7), '#f3ead6', { rough: 1.2 }).blob(ell(-4, 0, 2, 2, 6), '#a89a78', { rough: .4 }); R.parts.push(p) }
    if (wear) for (const p of accessory(wear, R, r)) R.parts.push(p)
  }
  bake(px: number) { if (this.baked >= px * .9) return this; for (const p of [...this.rig.parts, ...this.front]) { p.bake(px) } this.baked = px; return this }
  /** äußere Grenzen der ganzen Zeichnung, inkl. Schwanz, Ohren und Schnauze */
  get box() { let l = 0, r = 0, t = 0, b = 0; for (const p of [...this.rig.parts, ...this.front]) if (p.img) { const k = HEAD.has(p.role) ? this.hs : 1, N = this.rig.neck, X = (v: number) => N.x + (v - N.x) * k, Y = (v: number) => N.y + (v - N.y) * k; l = Math.min(l, X(p.x0)); r = Math.max(r, X(p.x1)); t = Math.min(t, Y(p.y0)); b = Math.max(b, Y(p.y1)) } return { l, r, t, b } }
  /** tatsächliche halbe Breite der Zeichnung, ohne dünne Schwanzspitzen */
  get half() { let l = 0, r = 0; for (const p of this.rig.parts) { const k = p.role === 'tail' ? .72 : .94; l = Math.max(l, -p.x0 * k); r = Math.max(r, p.x1 * k) } return Math.max(this.rig.w, (l + r) / 2) }
  /** Höhe in Einheiten, inkl. Wachstum */
  get height() { return this.rig.h * this.scale }

  draw(c: Ctx, x: number, y: number, s: number, po: Pose, only?: 'head') {
    const R = this.rig, t = po.t + this.seed, a = po.anim, st = this.look.stage, tired = po.tired ?? 0, pr = po.p ?? 0, sin = Math.sin
    const slow = 1 - tired * .4 - (st >= 7 ? .25 : 0) + (st >= 1 && st <= 3 ? .25 : 0)
    let br = sin(t * 1.9 * slow) * .012, hx = 0, hy = sin(t * 1.9 * slow - .6) * 1.1, hr = sin(t * .53) * .035 + (po.look ?? 0) * .06, tail = sin(t * (1.6 + (po.wag ?? 0) * 7) * slow) * (.06 + (po.wag ?? 0) * .16), ear = sin(t * .9) * .02, arm = 0, legs = 0, by = 0, rot = 0, sx = 1, sy = 1, flip = 0, closed = 0
    const blink = (t * .21 % 1) < .03 || (t * .21 + .13) % 1 < .018 ? 1 : 0; closed = blink
    { const q = (t * .083) % 1; if (q < .05) ear += Math.sin(q * 20 * Math.PI) * Math.sin(t * 34) * .16 }      // Ohrwackeln
    ear += tired * .16; hy += tired * 5; hr += tired * .05
    // eigene Leerlauf-Bewegung je Entwicklungsstufe
    if (a === 'idle') {
      if (st === 0) { closed = Math.max(blink, sin(t * .43) < -.45 ? 1 : 0); hr += sin(t * .7) * .07; br *= 1.8; rot = sin(t * .7) * .02 + (sin(t * .23) > .9 ? sin(t * 9) * .02 : 0) }
      else if (st === 1) { rot = sin(t * 1.3) * .05; hr += sin(t * .8) * .09 }
      else if (st === 2) { by = -Math.max(0, sin(t * 2.2)) * (sin(t * .31) > .55 ? 12 : 1); tail *= 1.5 }
      else if (st === 3) { hr += sin(t * .9) * .05; tail *= 1.7; by = -Math.max(0, sin(t * 3)) * (sin(t * .37) > .8 ? 9 : 0) }
      else if (st === 4) hr += sin(t * .33) * .09
      else if (st === 6) { hr += sin(t * .4) * .04 + .03 }
      else if (st === 7) { closed = Math.max(closed, .35); hy += 2 }
    }
    if (a === 'walk') { const m = this.sp.move, w = t * (m === 'kriech' ? 3 : m === 'huepf' ? 6 : 8) * slow; if (m === 'huepf') { const j = Math.abs(sin(w * .5)); by = -j * 20; sy = 1 + j * .05 - (j < .15 ? .06 : 0) } else if (m === 'schwimm') { rot = sin(w * .5) * .06; by = sin(w * .3) * 6 } else { legs = w; rot = sin(w * .5) * (m === 'watschel' ? .055 : .02); by = -Math.abs(sin(w * .5)) * (m === 'kriech' ? 1 : 4) } hy += sin(w) * 1.5; tail += sin(w * .5) * .1; arm = sin(w * .5) * .2 }
    if (a === 'run') { legs = t * 15; rot = sin(t * 7.5) * .05 + .05; by = -Math.abs(sin(t * 7.5)) * 12; ear += .22; tail = sin(t * 15) * .15; arm = sin(t * 15) * .4 }
    if (a === 'swim') { rot = .1 + sin(t * 2.4) * .08; by = -14 + sin(t * 2.4) * 9; arm = sin(t * 4.8) * .9; legs = t * 7; tail = sin(t * 4.8) * .22 }
    if (a === 'climb') { by = -22 - Math.abs(sin(t * 1.6)) * 42; arm = -.9 + sin(t * 6) * .4; legs = t * 6; hy -= 4; hr = -.08 }
    if (a === 'stretch') { const q = (1 - Math.cos(t * 1.2)) / 2; sy = 1 + q * .1; sx = 1 - q * .05; arm = -q * 1.3; hr = sin(t * .6) * .12; closed = q > .4 ? 1 : 0 }
    if (a === 'lift') { const q = Math.pow(Math.max(0, sin(t * 2.4)), .6); arm = -1.1 * q; sy = .95 + q * .07; hy += (1 - q) * 5; closed = q > .8 ? 1 : 0; rot = sin(t * 26) * .008 * q }
    if (a === 'slide') { rot = -.13 + sin(t * 2) * .05; by = -3; arm = -.6; ear += .2; sx = 1.02 }
    if (a === 'kick') { const q = Math.max(0, sin(t * 5)); legs = Math.PI / 2 * (q > 0 ? 1 : 0) + q * .4; rot = -q * .09; by = -q * 9; tail = sin(t * 10) * .2 }
    if (a === 'sleep' || (st === 0 && !['eat', 'idle', 'love', 'joy', 'peek', 'nuzzle'].includes(a))) { closed = 1; if (a === 'sleep') { hy += st === 0 ? 0 : 11; hr = .1 + sin(t * .5) * .01; br = sin(t * 1.1) * .024; sy = .95; sx = 1.03; tail = 0; ear += .1 } }
    if (a === 'eat') { hy += 5 + Math.abs(sin(t * 9)) * 5; closed = sin(t * 2) > .6 ? 1 : 0; arm = -.15 }
    if (a === 'sniff') { hy += 9 + sin(t * 12) * 1.6; hr = sin(t * 2) * .1 }
    if (a === 'joy') { const j = Math.abs(sin(t * 6)); by = -j * 30; sy = .96 + j * .08; arm = -j * .8; tail = sin(t * 18) * .25; ear += -j * .15; closed = .9 }
    if (a === 'love') { hr = sin(t * 2.4) * .1; closed = 1; tail = sin(t * 7) * .14; sx = 1.01 }
    if (a === 'shy') { hy += 8; hr = -.14; closed = .5; sx = .97 }
    if (a === 'groom') { hr = sin(t * 3.4) * .13; closed = 1; hy += 3 }
    let gape = 0
    if (a === 'yawn') { const q = Math.pow(sin(clamp(pr) * Math.PI), .7); hr = -.13 * q; hy -= 5 * q; closed = q > .25 ? 1 : 0; sy = 1 + .035 * q; ear += .12 * q; gape = q }
    if (a === 'shake') { const q = sin(clamp(pr) * Math.PI); rot = sin(t * 36) * .042 * q; hr = sin(t * 36 + 1) * .1 * q; ear += sin(t * 36 + 2) * .3 * q; tail = sin(t * 30) * .22 * q; closed = q > .2 ? 1 : 0 }
    if (a === 'peek') { const q = sin(clamp(pr) * Math.PI); hr = .1 * q + sin(t * .9) * .03; hx = 7 * q; hy -= 4 * q; rot = .025 * q; ear -= .06 * q }
    if (a === 'nuzzle') { const q = sin(clamp(pr) * Math.PI); hx = 9 * q; hy += 3 + sin(t * 8) * 1.6 * q; hr = .07 * q; closed = sin(t * 1.7) > .2 ? 1 : 0; tail = sin(t * 6) * .13 }
    rot += po.lean ?? 0
    if (a === 'wobble') rot = sin(t * 12) * .06
    if (a === 'wave') { arm = -1 - sin(t * 10) * .35; hr = .08; legs = 0; rot = sin(t * 5) * .03 }
    if (a === 'bow') { const q = sin(clamp(pr) * Math.PI); sy = 1 - q * .16; hy += q * 24; hr = q * .22; closed = q }
    if (a === 'spin') sx = Math.cos(clamp(pr) * Math.PI * 4)
    if (a === 'flip') { flip = clamp(pr) * Math.PI * 2; by = -sin(clamp(pr) * Math.PI) * 120 }
    if (a === 'dance') { rot = sin(t * 5) * .1; by = -Math.abs(sin(t * 5)) * 12; arm = sin(t * 5) * .7; tail = sin(t * 5) * .2; hr = -sin(t * 5) * .1 }
    if (a === 'sing') { hr = -.12 + sin(t * 4) * .03; hy -= 5; closed = 1 }
    if (Math.abs(sx) < .06) sx = .06
    const S = s * this.scale; c.save(); c.translate(x, y + by * S); c.scale(S * (po.dir ?? 1) * sx, S * sy)
    if (flip) { c.translate(0, -R.h * .45); c.rotate(flip); c.translate(0, R.h * .45) }
    c.rotate(rot)
    const headT = () => { c.translate(R.neck.x, R.neck.y); c.rotate(hr); c.scale(this.hs, this.hs); c.translate(-R.neck.x + hx, -R.neck.y + hy) }
    const put = (p: Part) => { if (p.img) c.drawImage(p.img, p.x0, p.y0, p.x1 - p.x0, p.y1 - p.y0) }
    const pivot = (p: Part, r: number, dx = 0, dy = 0) => { c.translate(p.px + dx, p.py + dy); c.rotate(r); c.translate(-p.px, -p.py) }
    let eyesDone = false
    for (const p of R.parts) {
      const role = p.role; if (only && !HEAD.has(role) && role !== 'body' && role !== 'neck') { if (role === 'tail' || role.startsWith('leg')) continue }
      c.save()
      if (HEAD.has(role)) { headT(); if (role === 'earL') pivot(p, -ear + (sin(t * .37) > .97 ? sin(t * 22) * .12 : 0)); if (role === 'earR') pivot(p, ear) }
      else if (role === 'tail') pivot(p, tail)
      else if (role === 'legL') pivot(p, legs ? sin(legs) * .12 : 0, 0, legs ? Math.min(0, sin(legs)) * 7 : 0)
      else if (role === 'legR') pivot(p, legs ? -sin(legs) * .12 : 0, 0, legs ? Math.min(0, -sin(legs)) * 7 : 0)
      else if (role === 'armL') pivot(p, a === 'wave' ? 0 : -arm)
      else if (role === 'armR') pivot(p, arm)
      else if (role === 'body' || role === 'neck') c.scale((1 - br * .4) * (1 + .05 * this.cute), 1 + br)
      put(p); c.restore()
      void eyesDone
    }
    c.save(); headT(); this.eyes(c, closed, tired, a === 'joy' || a === 'love' || a === 'sing')
    const mo = R.mouth, u = R.crown.w; if (gape > .12) { c.fillStyle = '#5a3a33'; c.beginPath(); c.ellipse(mo[0], mo[1] + u * .05 * gape, u * .085, u * .105 * gape, 0, 0, 7); c.fill(); c.fillStyle = '#b98078'; c.beginPath(); c.ellipse(mo[0], mo[1] + u * .1 * gape, u * .05, u * .04 * gape, 0, 0, 7); c.fill() }
    if (po.carry) { const s = po.carry, z = Math.max(.34, u * .0155); c.translate(mo[0] + u * .1, mo[1] + 3); c.scale(z, z); c.drawImage(s.img, s.x, s.y, s.w, s.h) }
    c.restore()
    for (const p of this.front) put(p)
    c.restore()
  }
  private eyes(c: Ctx, closed: number, tired: number, happy: boolean) {
    const R = this.rig, q = this.cute, cx = R.eyes.reduce((t, e) => t + e.x, 0) / Math.max(1, R.eyes.length)
    if (q > .05) { c.save(); c.lineCap = 'round'; c.strokeStyle = '#d9826e'; for (const e of R.eyes) { const s = R.eyes.length > 1 ? Math.sign(e.x - cx) || 1 : -.4, X = e.x + s * e.r * 1.5, Y = e.y + e.r * 2.35; for (let i = -1; i < 2; i++) { c.globalAlpha = .3 * q; c.lineWidth = e.r * .62; c.beginPath(); c.moveTo(X + i * e.r * .62 - e.r * .16, Y + e.r * .2); c.lineTo(X + i * e.r * .62 + e.r * .16, Y - e.r * .2); c.stroke() } } c.restore() }   // zarte Wangen, drei kurze Striche
    for (const e0 of R.eyes) {
      const e = { x: cx + (e0.x - cx) * (1 + .05 * q), y: e0.y + e0.r * .22 * q, r: e0.r * (1 + .5 * q) }
      if (closed > .7) { c.strokeStyle = '#1d1a18'; c.lineWidth = Math.max(1.8, e.r * .42); c.lineCap = 'round'; c.beginPath(); const d = happy ? -1 : 1; c.moveTo(e.x - e.r * 1.15, e.y); c.quadraticCurveTo(e.x, e.y + e.r * 1.05 * d, e.x + e.r * 1.15, e.y); c.stroke(); continue }
      if (R.rim) { c.fillStyle = R.rim; c.beginPath(); c.ellipse(e.x, e.y, e.r * 1.3, e.r * 1.5, 0, 0, 7); c.fill() }
      c.fillStyle = R.eyeColor; c.beginPath(); const r = rng(Math.round(e.x * 7) + 3)
      for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283, q = e.r * (1 + r.range(-.07, .07)); const X = e.x + Math.cos(a) * q * .9, Y = e.y + Math.sin(a) * q * 1.12; i ? c.lineTo(X, Y) : c.moveTo(X, Y) } c.closePath(); c.fill()
      c.fillStyle = 'rgba(255,248,232,.85)'; c.beginPath(); c.arc(e.x + e.r * .3, e.y - e.r * .4, e.r * (.2 + .13 * q), 0, 7); c.fill(); if (q > .15) { c.globalAlpha = q; c.beginPath(); c.arc(e.x - e.r * .32, e.y + e.r * .42, e.r * .15, 0, 7); c.fill(); c.globalAlpha = 1 }
      const lid = Math.max(closed, tired * .62); if (lid > .12) { c.save(); c.beginPath(); c.rect(e.x - e.r * 1.6, e.y - e.r * 1.6, e.r * 3.2, e.r * 2.6 * lid + e.r * .3); c.clip(); c.fillStyle = shade(R.lid, -.06); c.beginPath(); c.ellipse(e.x, e.y, e.r * 1.2, e.r * 1.4, 0, 0, 7); c.fill(); c.restore(); c.strokeStyle = '#1d1a18'; c.lineWidth = 1.5; c.beginPath(); const ly = e.y - e.r * 1.3 + e.r * 2.6 * lid; c.moveTo(e.x - e.r * 1.1, ly + 1); c.lineTo(e.x + e.r * 1.1, ly); c.stroke() }
    }
  }
}
void drawStroke; void drawBlob; void mir; void alpha
