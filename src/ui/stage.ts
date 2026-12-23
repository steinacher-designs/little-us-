/** Bühne: verbindet Landschaft, Tiere, platzierte Gegenstände und Berührung. Läuft unabhängig von der Oberfläche. */
import { Scene, WORLD, light, seasonOf, type Env } from '../art/scene'
import { itemSprite, type Sprite } from '../art/items'
import { grade } from '../art/brush'
import { heroScale, lookOf, puppet, worldScale } from '../art/look'
import type { Anim } from '../art/puppet'
import type { Look } from '../art/animals/kit'
import { IT } from '../config/items'
import { SP } from '../config/species'
import { SPORT } from '../config/activities'
import { lastWorkout } from '../engine/activity'
import { activeMembers, asleep, energy, expectingOf, gestation, health, skillsOf } from '../engine/sim'
import { clamp, hash, lerp } from '../engine/rng'
import type { Pet, Play } from '../engine/types'
import { S, dispatch } from '../sync/store'
import { GAME } from '../config/game'

interface Actor { id: string; x: number; y: number; dir: 1 | -1; anim: Anim; until: number; start: number; tx: number; ty: number; look: Look; scale: number; hidden?: boolean; busy?: boolean; tired: number; sleep: boolean; mood: Anim | null }
interface Prop { item: string; x: number; y: number; vx: number; vy: number; z: number; vz: number; life: number; spr: Sprite; kind: 'food' | 'ball' | 'busch' | 'kiste'; tag?: number; shake?: number }
interface Mark { x: number; y: number; t: number; k: number; c: string }
export type Mode = { kind: 'home' } | { kind: 'visit'; habitat: string; edit: boolean } | { kind: 'still'; habitat: string }
export type Tool = null | { kind: 'brush'; done: number } | { kind: 'play'; play: Play; round: number; target: number; hint: string }
const SNOWG = ['#c9cabd', '#a9a98f'].map(grade).join()
const TRICK: Record<string, Anim> = { Winken: 'wave', Hüpfer: 'joy', Drehung: 'spin', Verbeugung: 'bow', Singen: 'sing', Salto: 'flip', Tanzen: 'dance', Schatzsuche: 'sniff' }
const MOOD: Record<string, Anim> = { run: 'run', walk: 'walk', ride: 'run', lift: 'lift', swim: 'swim', climb: 'climb', stretch: 'stretch', slide: 'slide', kick: 'kick', dance: 'dance', rest: 'sleep', joy: 'joy' }

export class Stage {
  c!: CanvasRenderingContext2D; el!: HTMLCanvasElement; scene: Scene | null = null; mode: Mode = { kind: 'home' }; actors = new Map<string, Actor>(); props: Prop[] = []; marks: Mark[] = []; cam = 0; camT: number | null = null; tool: Tool = null
  off = false; hold = 0; fresh = 3; vc = 0; mt = 0; heroPx = 0; w = 0; h = 0; k = 1; oy = 0; dpr = 1; raf = 0; t = 0; last = 0; heroId: string | null = null; slow = false; sel: string | null = null; ghost: { item: string; x: number; y: number; flip: boolean } | null = null; petted = new Map<string, number>(); sig = ''; still = matchMedia('(prefers-reduced-motion: reduce)').matches
  onDrag: (on: boolean) => void = () => {}; onPet: (id: string) => void = () => {}; onTool: () => void = () => {}; onSelect: (id: string | null) => void = () => {}
  private down: { x: number; y: number; cam: number; id: string | null; place: string | null; moved: boolean; rub: number; t: number; px: number; py: number } | null = null
  mount(el: HTMLCanvasElement) {
    this.el = el; this.c = el.getContext('2d')!; const ro = new ResizeObserver(() => this.size()); ro.observe(el); this.size()
    const pos = (e: PointerEvent) => { const r = el.getBoundingClientRect(); return [(e.clientX - r.left) / this.k, (e.clientY - r.top - this.oy) / this.k] as const }
    el.onpointerdown = e => { try { el.setPointerCapture(e.pointerId) } catch { /* synthetische Ereignisse */ } this.pd(...pos(e)) }; el.onpointermove = e => this.pm(...pos(e)); el.onpointerup = e => this.pu(...pos(e)); el.onpointercancel = () => { this.down = null; if (this.ghost) { this.ghost = null; this.onDrag(false) } }
    const loop = (ms: number) => { this.raf = requestAnimationFrame(loop); if (document.visibilityState !== 'visible' || this.off) return; if (this.slow && this.fresh <= 0) return; const busy = this.down || this.tool || this.ghost || this.camT != null || Math.abs(this.vc) > 6 || Math.abs(this.oyT - this.oy) > .5, gap = this.still ? 200 : this.hold ? 110 : busy ? 14 : 30; if (ms - this.last < gap) return; this.fresh--; const dt = Math.min(.1, (ms - this.last) / 1000); this.last = ms; this.t += this.still ? dt * .25 : dt; this.step(dt); this.draw() }
    this.raf = requestAnimationFrame(loop); return () => { cancelAnimationFrame(this.raf); ro.disconnect() }
  }
  size() { const r = this.el.getBoundingClientRect(); if (!r.width || !r.height) return; this.fresh = 3; this.dpr = Math.min(2, devicePixelRatio || 1); this.w = r.width; this.h = r.height; this.el.width = Math.round(r.width * this.dpr); this.el.height = Math.round(r.height * this.dpr); this.k = Math.max(r.height / WORLD.h, r.width / WORLD.w); this.oy = this.oyT; this.cam = clamp(this.cam, 0, this.maxCam); if (!this.actors.size) this.cam = this.maxCam / 2 }
  get maxCam() { return Math.max(0, WORLD.w - this.w / this.k) } get vis() { return this.w / this.k }
  /** Standlinie des ausgewählten Tieres: knapp über den Bedienelementen */
  get oy0() { return (this.h - WORLD.h * this.k) * .62 }
  /** Verdecken Bedienfelder den Boden, rückt die ganze Landschaft nach oben, statt dass das Tier dahinter verschwindet */
  get oyT() { const need = this.mode.kind === 'visit' ? (this.mode.edit ? 868 : 745) : 640; return this.heroPx && this.mode.kind !== 'still' ? this.oy0 - Math.max(0, need * this.k + this.oy0 - this.heroPx) : this.oy0 }
  get heroY() { return this.heroPx ? clamp((this.heroPx - this.oyT) / this.k, 570, 715) : 640 }
  /** passt große Tiere in den freien Raum unter der Kopfzeile ein */
  hz(a: Actor) { const R = puppet(a.look, this.pet(a)?.wear ?? null, 1).rig, s = a.scale * (.42 + .58 * a.look.g), free = (this.heroPx || this.h * .6) - 118; return a.scale * Math.min(1, Math.max(.45, free / Math.max(1, R.h * s * this.k * 1.04))) }
  /** heller Himmel hinter der Kopfzeile? */
  get visiting() { return this.mode.kind === 'visit' }
  get bright() { const e = this.env(), l = light(e.hour, e.season).day; return l > .5 && this.habitat !== 'wasser' }
  get habitat() { return this.mode.kind === 'home' ? S.world.pets[this.heroId ?? '']?.habitat ?? 'wiese' : this.mode.habitat }
  env(): Env { const d = new Date(S.now), e = S.env; return { hour: e.hour ?? d.getHours() + d.getMinutes() / 60, season: e.season ?? seasonOf(d), weather: e.weather ?? S.weather } }
  setMode(m: Mode, hero: string | null) { const hab = this.habitat; this.mode = m; this.heroId = hero; this.sel = null; this.ghost = null; if (this.habitat !== hab) { this.actors.clear(); this.props = []; this.tool = null } this.sync(true) }
  /** Spielstand übernehmen */
  sync(force = false) {
    const sig = [this.habitat, S.world.order.length, S.total, Math.floor(S.now / 3e4), this.mode.kind, this.heroId, JSON.stringify(Object.values(S.world.pets).map(p => [p.habitat, p.wear, p.last.rest?.at]))].join(); if (!force && sig === this.sig) return; this.sig = sig; this.fresh = 3
    const w = S.world, here = this.mode.kind === 'still' ? [] : Object.values(w.pets).filter(p => p.habitat === this.habitat).slice(0, 14), lw = lastWorkout(S.activity, activeMembers(w).map(m => m.id), S.now), mood = lw ? MOOD[(SPORT[lw.sport] ?? SPORT.andere).mood] : null
    for (const id of this.actors.keys()) if (!here.some(p => p.id === id)) this.actors.delete(id)
    here.forEach((p, i) => {
      const look = lookOf(w, p, S.activity, S.total, S.now), hero = p.id === this.heroId && this.mode.kind === 'home', h = health(w, p, S.activity, S.now), sl = asleep(w, p, h, S.now), old = this.actors.get(p.id), scale = hero ? heroScale(look) : worldScale(look)
      const a: Actor = old ?? { id: p.id, x: hero ? WORLD.w / 2 : 140 + (hash(p.id) % 820), y: 0, dir: hash(p.id) % 2 ? 1 : -1, anim: 'idle', until: 0, start: 0, tx: 0, ty: 0, look, scale, tired: 0, sleep: sl, mood: null }
      a.look = look; a.scale = scale; a.tired = h.level >= 2 ? [0, 0, .35, .65, 1][h.level] : energy(w, p, h, S.now) < .3 ? .3 : 0; a.mood = mood; if (!a.busy && a.sleep !== sl && !(hero && this.tool)) { a.until = 0 } a.sleep = hero && this.tool ? false : sl
      if (!old) { a.y = hero ? this.heroY : this.mode.kind === 'home' ? 540 + (hash(p.id + 'y') % 5) * 7 : 575 + (hash(p.id + 'y') % 5) * 26 + i; if (!hero && this.mode.kind === 'home' && Math.abs(a.x - 550) < 130) a.x += a.x < 550 ? -150 : 150; a.tx = a.x; a.ty = a.y; if (hero) this.cam = clamp(a.x - this.vis / 2, 0, this.maxCam) } else if (hero && Math.abs(a.y - this.heroY) > 40 && !this.tool) { a.y = a.ty = this.heroY } this.actors.set(p.id, a)
    })
  }
  pet(a: Actor): Pet { return S.world.pets[a.id] }
  act(id: string, anim: Anim, secs: number, busy = true) { const a = this.actors.get(id); if (a) { a.anim = anim; a.start = this.t; a.until = this.t + secs; a.busy = busy; a.tx = a.x; a.ty = a.y } }
  spark(x: number, y: number, n = 7, c = '#fbfaf6') { for (let i = 0; i < n; i++) this.marks.push({ x, y, t: this.t, k: i / n, c }) }
  private brain(a: Actor) {
    const p = this.pet(a), tr = p.trait, r = Math.random(), hero = a.id === this.heroId && this.mode.kind === 'home', st = a.look.stage; a.busy = false; a.start = this.t
    const go = (d: number, anim: Anim = 'walk') => { const c = hero ? WORLD.w / 2 : a.x; a.tx = clamp(c + (Math.random() * 2 - 1) * d, 70, WORLD.w - 70); a.ty = hero ? this.heroY - Math.random() * 14 : this.mode.kind === 'home' ? a.y : clamp(a.y + (Math.random() * 2 - 1) * 50, 565, 720); if (Math.abs(a.tx - a.x) < 12) a.tx = a.x + 30; a.dir = a.tx > a.x ? 1 : -1; a.anim = anim; a.until = this.t + 30 }
    if (hero && this.tool) { a.anim = this.tool.kind === 'play' && this.tool.play === 'suchen' ? 'sniff' : 'idle'; a.until = this.t + 2; return }
    if (hero && Math.abs(a.x - WORLD.w / 2) > Math.max(90, this.vis * .24)) { a.tx = WORLD.w / 2; a.ty = this.heroY; a.dir = a.tx > a.x ? 1 : -1; a.anim = 'walk'; a.until = this.t + 30; return }
    if (a.sleep) { a.anim = 'sleep'; a.until = this.t + 20; return } if (st === 0) { a.anim = 'idle'; a.until = this.t + 6; return }
    const calm = a.tired > .5 || st >= 7, preg = a.look.preg > 0
    if (a.mood && !calm && !preg && Math.random() < .3) { if (a.mood === 'walk' || a.mood === 'run') { go(hero ? 130 : 260, a.mood); return } if (a.mood === 'sleep') { a.anim = 'stretch'; a.until = this.t + 4; return } a.anim = a.mood; a.until = this.t + 3.5; return }
    if (preg && r < .5) { a.anim = r < .25 ? 'stretch' : 'groom'; a.until = this.t + 4; return }
    if (tr === 'schüchtern' && r < .16) { a.anim = 'shy'; a.until = this.t + 3; return } if (tr === 'verspielt' && r < .2 && !calm) { a.anim = 'joy'; a.until = this.t + 1.6; return } if (tr === 'neugierig' && r < .3) { a.anim = 'sniff'; a.until = this.t + 3; return } if (tr === 'frech' && r < .14 && !calm) { a.anim = 'spin'; a.until = this.t + 1.4; return } if (tr === 'verfressen' && r < .24) { a.anim = 'sniff'; a.until = this.t + 4; return } if (tr === 'verschlafen' && r < .2) { a.anim = 'sleep'; a.until = this.t + 7; return }
    const other = [...this.actors.values()].find(b => b !== a && !b.busy && !b.sleep && Math.abs(b.x - a.x) < 170); if (other && r > .86) { a.dir = other.x > a.x ? 1 : -1; other.dir = a.x > other.x ? 1 : -1; a.anim = other.anim = Math.random() < .5 ? 'love' : 'joy'; a.until = other.until = this.t + 2.6; this.spark((a.x + other.x) / 2, a.y - 80, 5); return }
    if (r < (calm ? .16 : tr === 'unabhängig' ? .55 : .36)) go(hero ? 95 : 240); else if (r < .5) { a.anim = 'groom'; a.until = this.t + 3 } else { a.anim = 'idle'; a.until = this.t + 3 + Math.random() * 5 }
  }
  private step(dt: number) {
    this.oy += (this.oyT - this.oy) * (this.still || this.mode.kind === 'still' ? 1 : Math.min(1, dt * 9))
    if (!this.down && Math.abs(this.vc) > 6) { this.cam = clamp(this.cam + this.vc * dt, 0, this.maxCam); this.vc *= Math.exp(-dt * 4.5) }
    if (this.camT != null) { this.cam += (this.camT - this.cam) * Math.min(1, dt * 4); if (Math.abs(this.cam - this.camT) < 1) this.camT = null }
    for (const a of this.actors.values()) {
      if (!this.pet(a)) continue
      if (a.anim === 'walk' || a.anim === 'run') { const sp = (a.anim === 'run' ? 130 : { kriech: 13, schleich: 42, huepf: 55, watschel: 34, lauf: 48, schwimm: 40 }[SP[a.look.species].move]) * (1 - a.tired * .5) * lerp(.6, 1, a.look.g), dx = a.tx - a.x, dy = a.ty - a.y, d = Math.hypot(dx, dy); if (d < 4) { if (!a.busy) { a.until = 0; a.anim = 'idle' } } else { const m = Math.min(d, sp * dt); a.x += dx / d * m; a.y += dy / d * m } }
      if (this.t > a.until && !(a.busy && (a.anim === 'walk' || a.anim === 'run'))) this.brain(a)
    }
    for (const p of this.props) { if (p.kind === 'ball' || p.kind === 'food') { p.vz -= 900 * dt; p.z += p.vz * dt; if (p.z < 0) { p.z = 0; p.vz = Math.abs(p.vz) > 60 ? -p.vz * .5 : 0; p.vx *= .7 } const lo = this.mode.kind === 'home' ? this.cam + 55 : 40, hi = this.mode.kind === 'home' ? this.cam + this.vis - 55 : WORLD.w - 40; p.x = clamp(p.x + p.vx * dt, lo, hi) } p.life -= dt } this.props = this.props.filter(p => p.life > 0); this.marks = this.marks.filter(m => this.t - m.t < .9)
    this.gameStep()
  }
  draw() {
    const e = this.env(), H = WORLD.h * this.k, key = Scene.keyOf(this.habitat, e, this.w, H); if (!this.w) return
    if (!this.scene || this.scene.key !== key) this.scene = new Scene(this.habitat, e, this.w, H, this.dpr); this.scene.env = e
    const c = this.c, k = this.k, sc = this.scene; c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0); c.fillStyle = '#dfe2dd'; c.fillRect(0, 0, this.w, this.h); c.translate(0, this.oy); sc.back(c, this.t, this.cam); if (this.oy + H < this.h) { const g = sc.layers[2].img; c.drawImage(g, 0, g.height - 6, g.width, 5, -this.cam * k, H - 1, g.width / g.height * H, this.h - this.oy - H + 2) }
    type D = { y: number; f: () => void }; const list: D[] = [], glows: [number, number, number][] = [], season = e.season, snow = season === 'winter' && sc.info.grass === SNOWG
    if (this.mode.kind !== 'still') for (const p of Object.values(S.world.placements)) if (p.habitat === this.habitat && !(this.ghost && this.sel === p.id)) { const s = itemSprite(p.item, season, snow); if (!s) continue; const z = this.pz(p.y, p.item), me = this.sel === p.id; list.push({ y: p.y, f: () => { if (me) { c.save(); c.globalAlpha = .5 + .2 * Math.sin(this.t * 4); c.strokeStyle = '#fbfaf6'; c.lineWidth = 2; c.setLineDash([6, 6]); c.beginPath(); c.ellipse((p.x - this.cam) * k, p.y * k, s.w * z * .55 * k, 14 * k, 0, 0, 7); c.stroke(); c.restore() } this.spr(s, p.x, p.y, z, p.flip) } }); if (IT[p.item]?.glow) glows.push([p.x, p.y - 110 * z, 150]) }
    for (const a of this.actors.values()) {
      if (a.hidden || !this.pet(a)) continue; const hero = a.id === this.heroId && this.mode.kind === 'home', z = hero ? this.hz(a) : a.scale * this.zAt(a.y), pu = puppet(a.look, this.pet(a).wear, z * k * this.dpr * (.42 + .58 * a.look.g) * 1.02)
      list.push({ y: a.y, f: () => { const o = expectingOf(S.world, a.id); if (o && SP[a.look.species].birth !== 'traechtig') this.nest(a, o.count, gestation(S.world, a.id, S.total), z); c.save(); c.globalAlpha = .2; c.fillStyle = '#1d2119'; c.beginPath(); c.ellipse((a.x - this.cam) * k, (a.y + 1) * k, pu.rig.w * pu.scale * z * .82 * k, 9 * z * k, 0, 0, 7); c.fill(); c.restore(); pu.draw(c, (a.x - this.cam) * k, a.y * k, z * k, { t: this.t, anim: a.anim, dir: a.dir, tired: a.tired, p: clamp((this.t - a.start) / Math.max(.1, a.until - a.start)), wag: a.anim === 'joy' || a.anim === 'eat' ? 1 : 0 }) } })
    }
    for (const p of this.props) list.push({ y: p.y + .5, f: () => this.spr(p.spr, p.x + (p.shake ? Math.sin(this.t * 24) * p.shake : 0), p.y - p.z, p.kind === 'food' ? .32 : p.kind === 'ball' ? .32 : p.kind === 'busch' ? 1.05 : .62, false) })
    if (this.ghost) { const g = this.ghost, s = itemSprite(g.item, season, snow); if (s) list.push({ y: g.y, f: () => { c.save(); c.globalAlpha = .85; this.spr(s, g.x, g.y, this.pz(g.y, g.item), g.flip); c.restore() } }) }
    list.sort((a, b) => a.y - b.y).forEach(d => d.f()); sc.front(c, this.t, this.cam, glows)
    c.save(); c.lineCap = 'round'; for (const m of this.marks) { const u = (this.t - m.t) / .9, a = m.k * 6.283 - 1.57, r0 = 34 + u * 46, r1 = r0 + 13 * (1 - u); c.globalAlpha = 1 - u; c.strokeStyle = m.c; c.lineWidth = 3 * k; c.beginPath(); c.moveTo((m.x - this.cam + Math.cos(a) * r0) * k, (m.y + Math.sin(a) * r0) * k); c.lineTo((m.x - this.cam + Math.cos(a) * r1) * k, (m.y + Math.sin(a) * r1) * k); c.stroke() } c.restore()
    for (const a of this.actors.values()) if (a.anim === 'sleep' && !a.hidden) { c.save(); c.strokeStyle = '#fbfaf6'; c.lineCap = 'round'; c.lineJoin = 'round'; c.lineWidth = 2 * k; const hh = a.look.g * 90 + 80; for (let i = 0; i < 2; i++) { const u = (this.t * .28 + i * .5) % 1, x = (a.x - this.cam + 34 + u * 24) * k, y = (a.y - hh * .8 - u * 44) * k, s = (4 + u * 6) * k; c.globalAlpha = .8 * Math.sin(u * Math.PI); c.beginPath(); c.moveTo(x - s, y - s); c.lineTo(x + s, y - s); c.lineTo(x - s, y + s); c.lineTo(x + s, y + s); c.stroke() } c.restore() }
    if (this.tool?.kind === 'brush' && this.down) { const s = this.down; c.save(); c.translate((s.px - this.cam) * k, s.py * k); c.rotate(-.5); c.fillStyle = '#a39783'; c.beginPath(); c.roundRect(-34 * k, -10 * k, 68 * k, 16 * k, 8 * k); c.fill(); c.strokeStyle = '#efe6d2'; c.lineWidth = 2.4 * k; for (let i = -6; i <= 6; i++) { c.beginPath(); c.moveTo(i * 4.6 * k, 6 * k); c.lineTo(i * 4.8 * k, 19 * k); c.stroke() } c.restore() }
  }
  zAt(y: number) { return this.mode.kind === 'home' ? lerp(.62, .72, (y - 540) / 28) : lerp(.74, 1.12, (y - 565) / 200) }
  pz(y: number, item: string) { return (IT[item]?.size ?? 1) * lerp(.5, .82, clamp((y - 540) / 260)) * (['Pflanzen', 'Gebäude'].includes(IT[item]?.cat) ? .8 : .9) }
  private spr(s: Sprite, x: number, y: number, z: number, flip: boolean) { const c = this.c, k = this.k; c.save(); c.translate((x - this.cam) * k, y * k); c.scale(z * k * (flip ? -1 : 1), z * k); c.drawImage(s.img, s.x, s.y, s.w, s.h); c.restore() }
  private nest(a: Actor, n: number, g: number, z: number) { const c = this.c, k = this.k, x = (a.x - this.cam + (a.dir > 0 ? -1 : 1) * 105 * z) * k, y = (a.y + 10) * k, q = z * k; c.save(); c.translate(x, y); c.scale(q, q); c.fillStyle = '#b3a68c'; c.beginPath(); c.ellipse(0, -6, 26 + n * 9, 15, 0, 0, 7); c.fill(); for (let i = 0; i < n; i++) { const X = (i - (n - 1) / 2) * 19, wob = g > .8 ? Math.sin(this.t * 14 + i * 2) * .1 * (Math.sin(this.t * .9 + i) > .4 ? 1 : 0) : 0; c.save(); c.translate(X, -10); c.rotate(wob); c.fillStyle = i % 2 ? '#f2eee4' : '#e6e0d2'; c.beginPath(); c.ellipse(0, -9, 11, 14.5, 0, 0, 7); c.fill(); if (g > .7) { c.strokeStyle = '#6d5a40'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(-5, -12); c.lineTo(-1, -8); c.lineTo(2, -13); c.lineTo(6, -9); c.stroke() } c.restore() } c.strokeStyle = '#cfc4ab'; c.lineWidth = 2.4; for (let i = 0; i < 12; i++) { c.beginPath(); c.moveTo(-28 - n * 6 + i * (n + 4.4), -2 + i % 3); c.lineTo(-16 - n * 6 + i * (n + 4.4), -10 - i % 2 * 4); c.stroke() } c.restore() }

  // ───── Berührung ─────
  hitPet(x: number, y: number): Actor | null { let best: Actor | null = null; for (const a of [...this.actors.values()].sort((p, q) => q.y - p.y)) { if (a.hidden) continue; const hero = a.id === this.heroId && this.mode.kind === 'home', z = (hero ? this.hz(a) : a.scale * this.zAt(a.y)) * (.42 + .58 * a.look.g), r = puppet(a.look, this.pet(a)?.wear ?? null, z * this.k * this.dpr).rig, X = x + this.cam; if (X > a.x - r.w * z - 14 && X < a.x + r.w * z + 14 && y < a.y + 16 && y > a.y - r.h * z - 14) { best = a; break } } return best }
  hitPlace(x: number, y: number) { return Object.values(S.world.placements).filter(p => p.habitat === this.habitat).sort((a, b) => b.y - a.y).find(p => { const s = itemSprite(p.item)!, z = this.pz(p.y, p.item), X = x + this.cam; return X > p.x + s.x * z - 8 && X < p.x + (s.x + s.w) * z + 8 && y > p.y + s.y * z - 8 && y < p.y + (s.y + s.h) * z + 8 })?.id ?? null }
  private pd(x: number, y: number) { const ed = this.mode.kind === 'visit' && this.mode.edit, a = ed ? null : this.hitPet(x, y); this.camT = null; this.vc = 0; this.down = { x, y, cam: this.cam, id: a?.id ?? null, place: ed ? this.hitPlace(x, y) : null, moved: false, rub: 0, t: this.t, px: x + this.cam, py: y } }
  private pm(x: number, y: number) {
    const d = this.down; if (!d) return; const X = x + this.cam, mv = Math.hypot(X - d.px, y - d.py); if (Math.hypot(x - d.x, y - d.y) > 7) d.moved = true; d.px = X; d.py = y; if (!d.moved) return
    if (d.place && this.sel === d.place) { const p = S.world.placements[d.place]; if (!this.ghost && p) { this.ghost = { item: p.item, x: p.x, y: p.y, flip: p.flip }; this.onDrag(true) } if (this.ghost) { this.ghost.x = clamp(X, 30, WORLD.w - 30); this.ghost.y = clamp(y + 20, 545, 860) } return }
    if (d.id) { d.rub += mv; if (this.tool?.kind === 'brush') { this.tool.done = clamp(this.tool.done + mv / 1500); const a = this.actors.get(d.id); if (a && a.anim !== 'groom') this.act(d.id, 'groom', 1.4); if (this.tool.done >= 1) { this.finishBrush(d.id) } this.onTool(); return } if (d.rub > 60) { const a = this.actors.get(d.id)!; if (a.anim !== 'love' || a.until - this.t < .4) this.act(d.id, 'love', 1.6); this.stroke(d.id) } return }
    if (this.maxCam > 0) { const n = performance.now(), o = this.cam; this.cam = clamp(d.cam - (x - d.x), 0, this.maxCam); this.vc = this.vc * .5 + (this.cam - o) / Math.max(.006, (n - this.mt) / 1000) * .5; this.mt = n }
  }
  private pu(x: number, y: number) {
    const d = this.down; this.down = null; if (performance.now() - this.mt > 90) this.vc = 0; if (!d) return
    if (this.ghost && d.place) { const g = this.ghost; this.ghost = null; this.onDrag(false); dispatch('move', { id: d.place, x: Math.round(g.x), y: Math.round(g.y), flip: g.flip }); return }
    if (d.moved) return
    if (this.mode.kind === 'visit' && this.mode.edit) { this.sel = d.place; this.onSelect(d.place); return }
    if (this.tool?.kind === 'play') { this.gameTap(x + this.cam, y, d.id); return }
    if (d.id) { const p = S.world.pets[d.id], sk = skillsOf(p), a = this.actors.get(d.id)!; if (a.look.stage > 0) { const tr = sk.length && Math.random() < .7 ? TRICK[sk[Math.floor(Math.random() * sk.length)]] : p.trait === 'schüchtern' && (p.bond[S.me] ?? 0) < 30 ? 'shy' : 'joy'; this.act(d.id, tr, tr === 'joy' ? 1.1 : 2) } this.stroke(d.id); this.onPet(d.id) }
  }
  private stroke(id: string) { const l = this.petted.get(id) ?? 0; if (Date.now() - l < GAME.petThrottleMs) return; this.petted.set(id, Date.now()); if (dispatch('act', { pet: id, kind: 'pet' })) { const a = this.actors.get(id)!; this.spark(a.x, a.y - 120 * a.scale * (.42 + .58 * a.look.g)) } }
  private finishBrush(id: string) { this.tool = null; dispatch('act', { pet: id, kind: 'care' }); this.act(id, 'joy', 1.6); const a = this.actors.get(id)!; this.spark(a.x, a.y - 120, 10); this.onTool() }

  // ───── Aktionen ─────
  hero() { return this.heroId ? this.actors.get(this.heroId) : undefined }
  feed(item: string) { const a = this.hero(), s = itemSprite(item); if (!a || !s) return; if (!dispatch('act', { pet: a.id, kind: 'feed', item })) return; const x = a.x + a.dir * 74; this.props.push({ item, x, y: a.y + 14, vx: 0, vy: 0, z: 260, vz: 0, life: 4.4, spr: s, kind: 'food' }); setTimeout(() => this.act(a.id, 'eat', 3.2), 700); setTimeout(() => { this.act(a.id, 'love', 1.8); this.spark(a.x, a.y - 120, item === S.world.pets[a.id]?.favFood ? 12 : 6) }, 4000) }
  rest() { const a = this.hero(); if (a && dispatch('act', { pet: a.id, kind: 'rest' })) { this.act(a.id, 'stretch', 2.2); a.sleep = true } }
  startBrush() { const a = this.hero(); this.tool = { kind: 'brush', done: 0 }; if (a) { a.sleep = false; a.anim = 'idle'; a.until = this.t + 1 } this.onTool() }
  cancel() { this.tool = null; this.props = this.props.filter(p => p.kind === 'food'); for (const a of this.actors.values()) { a.hidden = false; a.busy = false } this.onTool() }
  startPlay(play: Play) { const a = this.hero(); if (!a) return; this.cancel(); a.sleep = false; a.anim = 'idle'; a.start = this.t; a.until = this.t + 1; this.tool = { kind: 'play', play, round: 0, target: 3, hint: '' }; this.heroPx = (document.querySelector('.nav')?.getBoundingClientRect().top ?? this.h - 80) - 46; a.x = a.tx = this.cam + this.vis / 2; a.y = a.ty = this.heroY; this.nextRound() }
  private nextRound() {
    const g = this.tool, a = this.hero(); if (g?.kind !== 'play' || !a) return; this.props = this.props.filter(p => p.kind === 'food'); a.hidden = false; a.busy = false
    if (g.round >= g.target) { const pl = g.play; this.tool = null; dispatch('act', { pet: a.id, kind: 'play', play: pl }); this.act(a.id, S.world.pets[a.id]?.favPlay === pl ? 'dance' : 'joy', 2); this.spark(a.x, a.y - 120, 12); this.onTool(); return }
    const cx = this.cam + this.vis / 2
    if (g.play === 'ball') { g.hint = 'Tippe dorthin, wo der Ball hinfliegen soll'; a.tx = cx; a.ty = this.heroY; if (Math.abs(a.tx - a.x) > 8) { a.anim = 'walk'; a.busy = true; a.until = this.t + 12; a.dir = a.tx > a.x ? 1 : -1 } this.props.push({ item: 'ball', x: cx + this.vis * .3, y: this.heroY + 26, vx: 0, vy: 0, z: 0, vz: 0, life: 1e9, spr: itemSprite('ball')!, kind: 'ball', tag: 0 }) }
    else if (g.play === 'verstecken') { const s = itemSprite('busch', this.env().season)!, n = Math.floor(Math.random() * 3); a.hidden = true; for (let i = 0; i < 3; i++) this.props.push({ item: 'busch', x: cx + (i - 1) * Math.min(150, this.vis / 3.3), y: this.heroY - 4 + (i % 2) * 12, vx: 0, vy: 0, z: 0, vz: 0, life: 1e9, spr: s, kind: 'busch', tag: i === n ? 1 : 0 }); g.hint = 'Wo raschelt es? Tippe auf den richtigen Busch' }
    else if (g.play === 'suchen') { const s = itemSprite('schatzkiste')!, n = Math.floor(Math.random() * 3); a.tx = a.x; for (let i = 0; i < 3; i++) this.props.push({ item: 'schatzkiste', x: cx + (i - 1) * Math.min(140, this.vis / 3.3), y: this.heroY + 34, vx: 0, vy: 0, z: 0, vz: 0, life: 1e9, spr: s, kind: 'kiste', tag: i === n ? 1 : 0 }); a.dir = n === 0 ? -1 : 1; this.act(a.id, 'sniff', 60); g.hint = 'Die Nase zeigt den Weg. Welche Kiste?' }
    else { g.target = 8; g.hint = `Tippe ${S.world.pets[a.id]?.name || 'das Tier'} immer wieder an` } this.onTool()
  }
  private gameTap(x: number, y: number, id: string | null) {
    const g = this.tool, a = this.hero(); if (g?.kind !== 'play' || !a) return
    if (g.play === 'ball') { const b = this.props.find(p => p.kind === 'ball'); if (!b || b.tag) return; const X = clamp(x, this.cam + 60, this.cam + this.vis - 60); b.tag = 1; b.vx = (X - b.x) * 1.02; b.z = 20; b.vz = 440; a.anim = 'run'; a.busy = true; a.until = this.t + 30; a.tx = X; a.ty = this.heroY; a.dir = X > a.x ? 1 : -1; return }
    if (g.play === 'verstecken' || g.play === 'suchen') { const p = this.props.find(q => (q.kind === 'busch' || q.kind === 'kiste') && Math.abs(q.x - x) < 75 && y < q.y + 30 && y > q.y - 170); if (!p) return; if (p.tag) { a.hidden = false; if (g.play === 'verstecken') { a.x = a.tx = p.x; a.y = a.ty = this.heroY } this.act(a.id, 'joy', 1.2); this.spark(p.x, p.y - 80, 9); g.round++; this.onTool(); this.props = this.props.filter(q => q === p); setTimeout(() => this.nextRound(), 1300) } else { p.shake = 7; setTimeout(() => { p.shake = 0 }, 420) } return }
    if (id === a.id) { const mv: Anim[] = g.play === 'tanzen' ? ['dance', 'spin', 'bow', 'dance'] : g.play === 'klettern' ? ['climb', 'climb', 'flip', 'climb'] : ['swim', 'joy', 'swim', 'flip']; this.act(a.id, mv[g.round % 4], 1.3); this.spark(a.x, a.y - 100, 5); g.round++; this.onTool(); if (g.round >= g.target) setTimeout(() => this.nextRound(), 900) }
  }
  private gameStep() {
    const g = this.tool; if (g?.kind !== 'play') return; const a = this.hero(); if (!a) return
    if (g.play === 'ball') { const b = this.props.find(p => p.kind === 'ball'); if (b?.tag) { a.tx = b.x; a.ty = this.heroY; a.dir = b.x > a.x ? 1 : -1; if (Math.abs(b.x - a.x) < 24 && b.z < 34) { this.props = this.props.filter(p => p !== b); this.act(a.id, 'joy', 1); this.spark(a.x, a.y - 100, 7); g.round++; this.onTool(); setTimeout(() => this.nextRound(), 900) } } }
    if (g.play === 'verstecken') for (const p of this.props) if (p.tag && p.kind === 'busch' && a.hidden) p.shake = Math.sin(this.t * 2.2) > .72 ? 5 : 0
  }
  focus(id: string) { const a = this.actors.get(id); if (a) this.camT = clamp(a.x - this.vis / 2, 0, this.maxCam) }
}
export const stage = new Stage()
