import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks'
import type { ComponentChildren } from 'preact'
import { createPortal } from 'preact/compat'
import { S, subscribe, photoUrl } from '../sync/store'
import { adult, lookOf, puppet } from '../art/look'
import type { Look } from '../art/animals/kit'
import { itemSprite } from '../art/items'
import type { Pet } from '../engine/types'
import { SP } from '../config/species'
import { I } from './icons'
export const useStore = () => { const [, f] = useState(0); useLayoutEffect(() => subscribe(() => f(n => n + 1)), []); return S }
export const nf = (n: number) => Math.round(n).toLocaleString('de-DE')
export const short = (n: number) => n >= 1e9 ? (n / 1e9).toLocaleString('de-DE', { maximumFractionDigits: 1 }) + ' Mrd.' : n >= 1e6 ? (n / 1e6).toLocaleString('de-DE', { maximumFractionDigits: n >= 1e7 ? 1 : 2 }) + ' Mio.' : n >= 1e5 ? Math.round(n / 1e3).toLocaleString('de-DE') + ' Tsd.' : nf(n)
export const ago = (t: number, now: number) => { const m = Math.floor((now - t) / 6e4); return m < 2 ? 'gerade eben' : m < 60 ? `vor ${m} Min.` : m < 1440 ? `vor ${Math.floor(m / 60)} Std.` : m < 2880 ? 'gestern' : `vor ${Math.floor(m / 1440)} Tagen` }
export const dur = (m: number) => m < 60 ? `${Math.round(m)} Min.` : `${Math.floor(m / 60)} Std.${Math.round(m % 60) ? ` ${Math.round(m % 60)} Min.` : ''}`
export const km = (m: number) => (m / 1000).toLocaleString('de-DE', { maximumFractionDigits: m < 1e5 ? 1 : 0 }) + ' km'
export const date = (t: number, o: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'long' }) => new Date(t).toLocaleDateString('de-DE', o)
export const who = (id: string) => id === S.me ? 'dir' : S.world.members[id]?.name ?? 'jemandem'
export const petName = (p: Pet) => p.name || `Junges ${SP[p.species].name}`
export const BG = ['#8ea3ad', '#a3b096', '#cbbda2', '#83917c', '#b9bda3', '#9db0b8', '#b3a690']
export const bgOf = (id: string) => BG[[...id].reduce((a, c) => a + c.charCodeAt(0), 0) % BG.length]

// Bilder werden nacheinander gemalt, damit lange Listen flüssig bleiben
const queue: (() => void)[] = []; let running = false
const pump = () => { const f = queue.shift(); if (!f) { running = false; return } f(); setTimeout(pump, 0) }
const later = (f: () => void) => { queue.push(f); if (!running) { running = true; setTimeout(pump, 0) } return () => { const i = queue.indexOf(f); if (i >= 0) queue.splice(i, 1) } }

export function PetPic({ look, wear = null, bg, bust, ratio = 1, round, shadow, label, w = 160 }: { look: Look; wear?: string | null; bg?: string; bust?: boolean; ratio?: number; round?: boolean; shadow?: boolean; label?: string; w?: number }) {
  const ref = useRef<HTMLCanvasElement>(null), key = JSON.stringify([look, wear, bg, bust, shadow])
  useEffect(() => {
    let dead = false; const el = ref.current!, draw = () => {
      if (dead) return; const W = w * 2, H = W * ratio; el.width = W; el.height = H; const c = el.getContext('2d')!; if (bg) { c.fillStyle = bg; c.fillRect(0, 0, W, H) }
      const a = adult(look.species), p = puppet(look, wear, bust ? 1.3 : 1), R = p.rig
      if (bust) { const hw = Math.max(R.crown.w * 1.5, 46), s = Math.min(W * .36 / hw, 2.6), sc = s / p.scale; p.draw(c, W / 2 - R.head[0] * s, H * .55 - R.head[1] * s, sc, { t: 1.6 - p.seed, anim: 'idle' }) }
      else { const grown = .55 + .45 * look.g, s = Math.min(H * .8 / R.h, W * .46 / R.w) * grown; if (!shadow) { c.fillStyle = 'rgba(29,36,28,.2)'; c.beginPath(); c.ellipse(W / 2, H * .9, R.w * s * .8, 7, 0, 0, 7); c.fill() } p.draw(c, W / 2, H * .9, s / p.scale, { t: 1.6 - p.seed, anim: 'idle' }) }
      void a; if (shadow) { c.globalCompositeOperation = 'source-atop'; c.fillStyle = 'rgba(48,59,45,.72)'; if (!bg) c.fillRect(0, 0, W, H) }
    }
    const io = new IntersectionObserver(e => { if (e.some(x => x.isIntersecting)) { io.disconnect(); stop = later(draw) } }, { rootMargin: '300px' }); let stop = () => {}; io.observe(el); return () => { dead = true; io.disconnect(); stop() }
  }, [key])
  return <canvas ref={ref} class={'pic' + (round ? ' r' : '')} style={{ aspectRatio: String(1 / ratio), background: bg }} role="img" aria-label={label ?? SP[look.species].name} />
}
export const PetFace = ({ p }: { p: Pet }) => <PetPic look={lookOf(S.world, p, S.activity, S.total, S.now)} wear={p.wear} bg={bgOf(p.id)} bust round w={64} label={petName(p)} />
export function ItemPic({ id, h = 64 }: { id: string; h?: number }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => later(() => { const s = itemSprite(id), el = ref.current; if (!s || !el) return; const W = el.width = h * 2.6, H = el.height = h * 2, k = Math.min((W - 8) / s.w, (H - 8) / s.h), c = el.getContext('2d')!; c.drawImage(s.img, (W - s.w * k) / 2, (H - s.h * k) / 2, s.w * k, s.h * k) }), [id])
  return <canvas ref={ref} style={{ height: h, width: h * 1.3, maxWidth: '100%', objectFit: 'contain' }} aria-hidden="true" />
}
export function Photo({ path, alt }: { path: string; alt: string }) { const [u, set] = useState<string | null>(null), [err, bad] = useState(false); useEffect(() => { photoUrl(path).then(set, () => bad(true)) }, [path]); return u ? <img src={u} alt={alt} /> : <p class="sm">{err ? 'Foto ist gerade nicht erreichbar.' : 'Foto wird geladen …'}</p> }
export const Switch = ({ on, set, label, sub }: { on: boolean; set: (v: boolean) => void; label: string; sub?: string }) => <button role="switch" aria-checked={on} onClick={() => set(!on)}><span class="grow">{label}{sub && <span class="soft xs" style={{ display: 'block' }}>{sub}</span>}</span><span class={'sw' + (on ? ' on' : '')} /></button>
export const Ticks = ({ v, n = 34 }: { v: number; n?: number }) => { const q = Math.max(0, Math.min(1, v)), k = Math.min(n - 1, Math.floor(q * n)); return <div class="ticks" role="img" aria-label={`${Math.round(q * 100)} Prozent`}>{Array.from({ length: n }, (_, i) => <i class={i < k ? 'on' : i === k ? 'now' : ''} />)}</div> }
export const Bars = ({ v, n = 4 }: { v: number; n?: number }) => <span class="bars" aria-hidden="true">{Array.from({ length: n }, (_, i) => <i class={i < Math.round(v * n) ? '' : 'off'} />)}</span>
/** Ebene über der ganzen App, damit Fenster nie mit einer Seite mitscrollen */
export const Over = ({ children }: { children: ComponentChildren }) => { let el = document.getElementById('over'); if (!el) { el = document.createElement('div'); el.id = 'over'; document.body.append(el) } return createPortal(<div class="shell">{children}</div>, el) }
export function Sheet({ close, children, title, clear }: { close: () => void; children: ComponentChildren; title?: string; clear?: boolean }) {
  const ref = useRef<HTMLDivElement>(null), y0 = useRef<number | null>(null)
  useEffect(() => { const k = (e: KeyboardEvent) => { if (e.key === 'Escape') close() }; addEventListener('keydown', k); ref.current?.focus(); return () => removeEventListener('keydown', k) }, [])
  return <Over>
    <div class="scrim" style={{ zIndex: 30 }} onClick={close} />
    <div class={'sheet glass' + (clear ? ' clear' : '')} role="dialog" aria-modal="true" aria-label={title} tabIndex={-1} ref={ref} style={{ outline: 'none' }}
      onTouchStart={e => { y0.current = ref.current!.scrollTop <= 0 ? e.touches[0].clientY : null }} onTouchEnd={e => { if (y0.current != null && e.changedTouches[0].clientY - y0.current > 110 && ref.current!.scrollTop <= 0) close() }}>
      <div class="grab" />{title && <div class="row sp"><h2 class="h1" style={{ fontSize: 22 }}>{title}</h2><button class="round" aria-label="Schließen" onClick={close}><I n="close" /></button></div>}{children}
    </div></Over>
}
export async function copy(t: string) { try { await navigator.clipboard.writeText(t); return true } catch { const a = document.createElement('textarea'); a.value = t; a.style.cssText = 'position:fixed;opacity:0'; document.body.append(a); a.select(); const ok = document.execCommand('copy'); a.remove(); return ok } }
export function Copy({ text, label }: { text: string; label?: string }) { const [d, s] = useState(false); return <div class="copy"><code>{label ?? text}</code><button onClick={async () => { if (await copy(text)) { s(true); setTimeout(() => s(false), 1500) } }}>{d ? 'Kopiert' : 'Kopieren'}</button></div> }
