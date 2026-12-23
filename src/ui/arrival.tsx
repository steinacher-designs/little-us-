/** Ankunft: Ein neues Tier schlüpft aus dem Ei, aus der Laichblase oder kuschelt sich aus seiner Decke.
 *  Reine Darstellung. Das Tier ist beim Start schon gespeichert, ein Abbruch verliert also nichts. */
import { useEffect, useRef, useState } from 'preact/hooks'
import { S } from '../sync/store'
import { SP, coatOf } from '../config/species'
import { HAB } from '../config/habitats'
import { Scene } from '../art/scene'
import { Part, ell, mix, type Ctx, type Pt } from '../art/brush'
import { heroScale, lookOf, puppet } from '../art/look'
import { clamp, rng } from '../engine/rng'
import { stage } from './stage'
import { petName, useStore } from './kit'

let cur: string | null = null, tell: () => void = () => {}
export const arrive = (id: string) => { cur = id; tell() }
export function Arrival() { useStore(); const [, f] = useState(0); tell = () => f(n => n + 1); const p = cur ? S.world.pets[cur] : null; return p ? <Hatch key={p.id} id={p.id} close={() => { cur = null; tell() }} /> : null }

const TAPS = 3, ZIG: Pt[] = [-42, -30, -19, -8, 4, 15, 27, 42].map((x, i) => [x, -56 + (i % 2 ? -7 : 5)])
const EGG: Pt[] = Array.from({ length: 26 }, (_, i) => { const a = i / 26 * 6.283, y = Math.sin(a); return [Math.cos(a) * 38 * (1 + y * .13), -50 + y * 50] })
/** Hülle, etwa 100 Einheiten hoch, Fußpunkt bei 0/0 */
function shell(kind: string, tint: string, seed: string) {
  const r = rng(seed + 'huelle'), p = new Part('front', 0, 0, r)
  if (kind === 'ei') { const base = mix('#efe6d2', tint, .1); p.blob(EGG, base, { rough: .8 }).blob(ell(13, -34, 26, 34, 14), mix(base, '#8a7a5e', .16), { clip: true, rough: 2 }).blob(ell(-7, -57, 24, 34, 14), base, { clip: true, rough: 2.4 }).ticks(0, -50, 35, 46, 46, mix('#b9a98c', tint, .45), { len: 4, w: 1.7 }).ticks(-12, -70, 12, 16, 9, '#fbf7ea', { len: 8, w: 1.5 }) }
  else {
    const a = '#8d9a78', b = '#5f6b4e'
    p.blob([[-50, 0], [-54, -20], [-45, -47], [-25, -70], [-8, -80], [8, -80], [26, -69], [46, -46], [54, -19], [50, 0], [0, 5]], a, { rough: 2.2 })
    for (let i = 0; i < 9; i++) p.line([[-56, -4 - i * 9], [-20, 3 - i * 9.4], [20, 3 - i * 9.4], [56, -4 - i * 9]], i % 3 === 1 ? 3 : 1.7, i % 3 === 1 ? '#d9d2bd' : b, { clip: true, dry: .5 })
    p.line([[-3, -78], [-14, -48], [-6, -20], [-10, 2]], 2.4, b, { clip: true }).line([[4, -78], [16, -50], [30, -26], [36, 0]], 2, b, { clip: true })
    p.blob([[-9, -78], [-20, -96], [-8, -94], [0, -84], [10, -97], [21, -92], [9, -77]], a, { rough: 1.6 }).line([[-11, -79], [0, -76], [11, -79]], 4, '#93a9b6')
  }
  return p
}
const draw = (c: Ctx, p: Part) => { if (p.img) c.drawImage(p.img, p.x0, p.y0, p.x1 - p.x0, p.y1 - p.y0) }
const ease = (u: number) => 1 - Math.pow(1 - clamp(u), 3)

function Hatch({ id, close }: { id: string; close: () => void }) {
  const p = S.world.pets[id], sp = SP[p.species], ref = useRef<HTMLCanvasElement>(null), still = matchMedia('(prefers-reduced-motion: reduce)').matches, [done, setDone] = useState(still), [out, setOut] = useState(false)
  const g = useRef({ n: 0, at: 0, open: still ? -9 : 0, t: 0 }).current, btn = useRef<HTMLButtonElement>(null)
  const tap = () => { if (g.open || g.t - g.at < .32) return; g.n++; g.at = g.t; if (g.n > TAPS) { g.open = g.t; setTimeout(() => setDone(true), 1500) } }
  useEffect(() => { if (done) btn.current?.focus({ preventScroll: true }) }, [done])
  useEffect(() => {
    const el = ref.current!, dpr = Math.min(2, devicePixelRatio || 1), env = stage.env(), tint = coatOf(sp, p.genes.coat)[1], skin = sp.birth === 'laich' ? null : shell(sp.birth, tint, id); let raf = 0, last = 0, sc: Scene | null = null, oy = 0, hh = 0
    const size = () => { const r = el.getBoundingClientRect(); if (!r.width) return; el.width = r.width * dpr; el.height = r.height * dpr; hh = r.height; const k = Math.max(r.height / 900, r.width / 1100); oy = (r.height - 900 * k) * .62; sc = new Scene(p.habitat, env, r.width, 900 * k, dpr) }
    const ro = new ResizeObserver(size); ro.observe(el); size(); const t0 = performance.now()
    const loop = (ms: number) => {
      raf = requestAnimationFrame(loop); stage.off = true; if (!sc || ms - last < (still ? 200 : 15)) return; last = ms; const t = g.t = (ms - t0) / 1000
      if (!g.open && t - g.at > (g.n ? 1.7 : 2.4)) tap()                                  // geht auch ganz ohne Antippen weiter
      const c = el.getContext('2d')!, k = sc.k, cam = (1100 - sc.vis) / 2, look = lookOf(S.world, p, S.activity, S.total, S.now), s = heroScale(look) * 1.3, pu = puppet(look, null, s * k * dpr), R = pu.rig, ps = s * pu.scale
      const X = 550, foot = hh - 176, top = Math.min(0, foot - 70 - (oy + 690 * k)), Y = (foot - 70 - oy - top) / k   // Boden bleibt über dem Hinweisfeld
      const z = Math.max(R.h * ps * 1.1, R.w * ps * 2.05 / .76, 150) / 100, u = g.open ? t - g.open : 0, since = t - g.at, shake = !g.open ? (g.n ? Math.exp(-since * 3.4) * Math.sin(since * 30) * .15 : 0) + Math.sin(t * 2.3) * .022 : 0
      c.setTransform(dpr, 0, 0, dpr, 0, 0); c.fillStyle = '#56654f'; c.fillRect(0, 0, el.width, el.height); c.translate(0, oy + top); sc.back(c, t, cam)
      if (oy + top + 900 * k < hh) { const im = sc.layers[2].img; c.drawImage(im, 0, im.height - 6, im.width, 5, -cam * k, 900 * k - 1, im.width / im.height * 900 * k, hh - oy - top - 900 * k + 2) }
      const at = (f: () => void) => { c.save(); c.translate((X - cam) * k, Y * k); f(); c.restore() }
      at(() => { c.globalAlpha = .22; c.fillStyle = '#1d2119'; c.beginPath(); c.ellipse(0, 0, 46 * z * k, 8 * z * k, 0, 0, 7); c.fill() })
      const pet = (alpha: number, grow: number, hop: number) => { c.save(); c.globalAlpha = alpha; pu.draw(c, (X - cam) * k, (Y - hop) * k, s * k * grow, { t, anim: u > .5 && u < 2.1 ? 'love' : 'idle', dir: 1, wag: u > .5 ? 1 : 0 }); c.restore() }
      if (g.open) { const q = ease(u / .55); pet(1, .82 + .18 * q + Math.sin(clamp(u / .9) * Math.PI) * .07, Math.abs(Math.sin(clamp((u - .15) / 1.1) * Math.PI * 2)) * 22 * (1 - clamp((u - .15) / 1.1))) }
      if (skin) skin.bake(z * k * dpr)
      if (sp.birth === 'laich') {                                                            // durchsichtige Blase
        if (!g.open) { const w = 1 + Math.sin(t * 3) * .025 + shake * .5; pet(.5 + g.n * .13, .8, 8 + Math.sin(t * 1.7) * 4); at(() => { c.scale(z * k * w, z * k / w); const gr = c.createRadialGradient(-14, -66, 6, 0, -48, 52); gr.addColorStop(0, 'rgba(244,247,242,.62)'); gr.addColorStop(.6, 'rgba(178,203,206,.3)'); gr.addColorStop(1, 'rgba(142,173,180,.62)'); c.fillStyle = gr; c.beginPath(); c.arc(0, -48, 49, 0, 7); c.fill(); c.strokeStyle = 'rgba(241,239,231,.75)'; c.lineWidth = 1.4; c.stroke(); c.lineWidth = 3; c.lineCap = 'round'; c.beginPath(); c.arc(0, -48, 40, 3.5, 4.3); c.stroke() }) }
        else if (u < .7) at(() => { const q = ease(u / .7); c.scale(z * k, z * k); c.globalAlpha = 1 - q; c.fillStyle = '#dfeae8'; for (let i = 0; i < 16; i++) { const a = i / 16 * 6.283, d = 48 + q * (30 + i % 3 * 12); c.beginPath(); c.arc(Math.cos(a) * d, -48 + Math.sin(a) * d + q * q * 26, 3.4 - i % 3, 0, 7); c.fill() } })
      } else if (skin && !g.open) at(() => {
        const hop = g.n ? Math.abs(Math.sin(clamp(since / .5) * Math.PI)) * 5 : 0; c.scale(z * k, z * k); c.translate(0, -hop); c.rotate(shake); draw(c, skin)
        if (sp.birth === 'ei' && g.n) { const m = [0, 3, 5, 8][Math.min(3, g.n)], a = Math.floor((8 - m) / 2), q = clamp(since / .16), line = (v: Pt[], w: number) => { c.lineWidth = w; c.beginPath(); v.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.stroke() }; c.save(); c.beginPath(); EGG.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.clip(); c.strokeStyle = '#5c4d38'; c.lineJoin = c.lineCap = 'round'; c.globalAlpha = .6 + .4 * q; line(ZIG.slice(a, a + m), 1.7); line([ZIG[3], [-13, -74], [-7, -80]], 1.1); if (g.n > 1) line([ZIG[4], [8, -40], [2, -32]], 1.1); if (g.n > 2) { line([ZIG[6], [24, -76]], 1); line([ZIG[1], [-25, -44], [-29, -37]], 1) } c.restore() }
      })
      else if (skin && u < 1.5) {
        if (sp.birth === 'ei') for (const up of [0, 1]) at(() => {                         // Schale teilt sich entlang des Risses
          const q = clamp(u / (up ? .95 : 1.3)); c.globalAlpha = up ? 1 - Math.pow(q, 3) : 1 - clamp((u - .35) / .8); c.scale(z * k, z * k)
          if (up) { c.translate(62 * q, -78 * Math.sin(q * 2.5) + 26 * q * q); c.translate(0, -70); c.rotate(q * 2.1); c.translate(0, 70) } else c.translate(0, 4 * ease(q))
          c.beginPath(); ZIG.forEach(([x, y], i) => i ? c.lineTo(x * 1.3, y) : c.moveTo(x * 1.3, y)); c.lineTo(60, up ? -110 : 14); c.lineTo(-60, up ? -110 : 14); c.closePath(); c.clip(); draw(c, skin)
        })
        else for (const d of [-1, 1]) at(() => { const q = ease(u / .8); c.globalAlpha = 1 - clamp((u - .45) / .75); c.scale(z * k, z * k); c.translate(d * 34 * q, 0); c.rotate(d * q * .95); c.scale(1, 1 - q * .5); c.beginPath(); c.rect(d < 0 ? -80 : 0, -120, 80, 140); c.clip(); draw(c, skin) })
      }
      const ring = (q: number, r0: number, n: number) => { if (q <= 0 || q >= 1) return; at(() => { c.translate(0, -50 * z * k); c.strokeStyle = '#fbfaf6'; c.lineCap = 'round'; c.lineWidth = 3 * k; c.globalAlpha = 1 - q; for (let i = 0; i < n; i++) { const a = i / n * 6.283 + .2, d = (r0 + ease(q) * 42) * z * k, l = 9 * (1 - q) * z * k; c.beginPath(); c.moveTo(Math.cos(a) * d, Math.sin(a) * d); c.lineTo(Math.cos(a) * (d + l), Math.sin(a) * (d + l)); c.stroke() } }) }
      if (g.open) ring(u / 1, 46, 14); else if (g.n) ring(since / .6, 50, 7)
      sc.front(c, t, cam, [[X, Y - 40 * z, 125]])
    }
    raf = requestAnimationFrame(loop); return () => { cancelAnimationFrame(raf); ro.disconnect(); stage.off = false }
  }, [])
  const word = { ei: 'Das Ei bewegt sich', laich: 'In der Blase bewegt sich etwas', traechtig: 'In der Decke bewegt sich etwas' }[sp.birth], end = () => { setOut(true); setTimeout(close, 320) }
  return <div class={'arrival' + (out ? ' out' : '')} role="dialog" aria-modal="true" aria-label="Ein neues Tier kommt an" onPointerDown={tap}>
    <canvas class="stage" ref={ref} aria-hidden="true" />
    <div class="shell"><div class="on-foot glass" aria-live="polite" key={String(done)}>{done
      ? <><div><h1 class="h1">{petName(p)} ist da</h1><p class="soft">{sp.name}, zu Hause: {HAB[p.habitat].name}</p></div><button class="pill light wide" ref={btn} onClick={end}>Hallo, {petName(p)}</button></>
      : <div style={{ textAlign: 'center' }}><p class="h2">{word}</p><p class="soft sm">Tippe an, um zu helfen</p></div>}</div></div>
  </div>
}
