/** Erinnerungsalbum: gemalte Momentaufnahmen aus eurer eigenen Geschichte, dazu selbst festgehaltene Erinnerungen und Fundstücke. */
import { useEffect, useMemo, useRef, useState } from 'preact/hooks'
import { S } from '../sync/store'
import { Scene, light, seasonOf, type Env } from '../art/scene'
import { heroScale, lookNew, puppet } from '../art/look'
import type { Anim } from '../art/puppet'
import { treeSprite } from '../art/tree'
import { findSprite } from '../art/details'
import { FINDS, TREE, type FindId } from '../config/story'
import { SP } from '../config/species'
import { allFinds, bloomOf, fogAt, guestOf, moments, onThisDay, timeline, tree, treeSize, weatherAt, yearsSince, togetherAt, type Moment } from '../engine/story'
import type { Pet } from '../engine/types'
import { date, later, petName, Photo } from './kit'

const SIZE = [0, .14, .3, .5, .74, 1, 1, 1], scenes = new Map<string, Scene>()
export function sceneFor(hab: string, e: Env, vw: number, vh: number, dpr = 2) { const k = [Scene.keyOf(hab, e, vw, vh), dpr].join(); let s = scenes.get(k); if (!s) { s = new Scene(hab, e, vw, vh, dpr); if (scenes.size > 3) scenes.delete(scenes.keys().next().value!); scenes.set(k, s) } s.env = e; return s }
const stageAt = (p: Pet, at: number) => { let s = p.origin === 'zuzug' ? 5 : 0; for (const k in p.stages) if (p.stages[k] <= at + 6e4 && +k > s) s = +k; return s }
/** gemeinsame Life Points bis zu einem Tag */
const totalAt = (at: number) => { let t = S.world.legacyLP; for (const d of timeline(S.world, S.activity, S.now)) { if (new Date(d.d + 'T00:00').getTime() > at) break; t += d.lp } return t }
export const stepsAt = (at: number) => { let t = 0; for (const d of timeline(S.world, S.activity, S.now)) { if (new Date(d.d + 'T00:00').getTime() > at) break; t += d.steps } return t }

export function Snap({ m }: { m: Moment }) {
  const ref = useRef<HTMLCanvasElement>(null), key = m.id + m.at + m.pets.join()
  useEffect(() => {
    let stop = () => {}, dead = false; const el = ref.current!, draw = () => {
      if (dead) return; const W = 340, H = 236, d = new Date(m.at), h0 = Math.min(20.5, Math.max(8, d.getHours() + d.getMinutes() / 60)), hour = m.scene !== 'kuscheln' && light(h0, seasonOf(d)).day < .6 ? 14.5 : h0, env: Env = { hour, season: seasonOf(d), weather: m.weather ?? weatherAt(m.at), lvl: bloomOf(totalAt(m.at)), fog: fogAt(m.at) * .7 }, sc = sceneFor(m.hab, env, W, 424), k = sc.k, cam = (1100 - sc.vis) / 2, y0 = -(m.scene === 'baum' ? 150 : 158), T = 4 + (m.at / 1e6) % 30, c = el.getContext('2d')!; el.width = W * 2; el.height = H * 2; c.scale(2, 2); c.translate(0, y0); sc.back(c, T, cam)
      const pets = (m.guest ? [guestOf(S.world, m.guest)] : m.pets.map(i => S.world.pets[i])).filter((p): p is Pet => !!p), L = pets.map(p => { const st = m.guest ? 5 : stageAt(p, m.at), look = lookNew(p, st, SIZE[st]); look.stage = st; const s = heroScale(look) * .86, pu = puppet(look, m.guest ? null : p.wear, s * k * 2); return { p, s, pu, w: pu.rig.w * pu.scale * s } })
      let bx = 550; if (m.scene === 'baum') { const f = tree(S.world, S.activity, S.now); if (f) { const q = treeSprite({ size: treeSize(Math.max(0, stepsAt(m.at) - TREE.at)), season: env.season, snow: sc.snow, ini: f.initials, rings: yearsSince(togetherAt(S.world) ?? f.at, m.at) }, 1.6), z = 1.12, X = 550 - (L.length ? 74 : 0); c.save(); c.globalAlpha = .14; c.fillStyle = '#26301f'; c.beginPath(); c.ellipse((X - cam) * k, 664 * k, 100 * k, 13 * k, 0, 0, 7); c.fill(); c.restore(); c.drawImage(q.img!, (X - cam + q.x0 * z) * k, (660 + q.y0 * z) * k, (q.x1 - q.x0) * z * k, (q.y1 - q.y0) * z * k); bx = X + 150 } }
      const gap = m.scene === 'kuscheln' ? .72 : m.scene === 'spiel' ? 1.5 : 1.08; let tot = L.reduce((t, l) => t + l.w * 2 * gap, 0); const fit = Math.min(1, (m.scene === 'baum' ? 330 : 620) / Math.max(1, tot)); tot *= fit; let x = bx - tot / 2; L.forEach((l, i) => {
        x += l.w * gap * fit; const cud = m.scene === 'kuscheln', an: Anim = cud ? 'sleep' : m.scene === 'spiel' ? (i ? 'joy' : 'run') : m.scene === 'gast' ? 'peek' : i === 1 ? 'love' : 'idle', y = 686 + (i % 2) * 12, s = l.s * fit; c.save(); c.globalAlpha = .2; c.fillStyle = '#1d2119'; c.beginPath(); c.ellipse((x - cam) * k, (y + 1) * k, l.w * fit * .84 * k, 9 * fit * k, 0, 0, 7); c.fill(); c.restore(); l.pu.draw(c, (x - cam) * k, y * k, s * k, { t: 1.6 - l.pu.seed + i * .2, anim: an, dir: m.scene === 'spiel' || cud ? (i ? -1 : 1) : 1, p: .5, lean: cud ? (i ? -.05 : .05) : 0 }); x += l.w * gap * fit })
      sc.front(c, T, cam)
    }; const io = new IntersectionObserver(e => { if (e.some(x => x.isIntersecting)) { io.disconnect(); stop = later(draw) } }, { rootMargin: '240px' }); io.observe(el); return () => { dead = true; io.disconnect(); stop() }
  }, [key])
  return <canvas ref={ref} class="pic" style={{ aspectRatio: '340 / 236', background: 'rgba(241,239,231,.12)' }} role="img" aria-label={m.title} />
}
export function FindPic({ id, h = 40 }: { id: FindId; h?: number }) { const ref = useRef<HTMLCanvasElement>(null); useEffect(() => later(() => { const s = findSprite(id), el = ref.current; if (!el) return; const W = el.width = h * 3, H = el.height = h * 2, k = Math.min((W - 8) / s.w, (H - 8) / s.h, 2); el.getContext('2d')!.drawImage(s.img, (W - s.w * k) / 2, (H - s.h * k) / 2, s.w * k, s.h * k) }), [id]); return <canvas ref={ref} style={{ height: h, width: h * 1.5 }} aria-hidden="true" /> }

export function Album() {
  const L = useMemo(() => moments(S.world, S.activity, S.now), [S.world, S.activity]), finds = useMemo(() => allFinds(S.world, S.activity, S.now), [S.world, S.activity]), [n, setN] = useState(12), jub = onThisDay(L, S.now)
  const own = S.world.journal.filter(j => j.kind === 'erinnerung'), all = [...L.map(m => ({ at: m.at, m, j: null })), ...own.map(j => ({ at: j.at, m: null, j }))].sort((a, b) => b.at - a.at), kinds = [...new Set(finds.map(f => f.item))]
  const full = { day: 'numeric', month: 'long', year: 'numeric' } as const
  return <>
    {jub && <p class="soft" style={{ padding: '2px 8px 0' }}>Heute vor {jub.y === 1 ? 'einem Jahr' : `${jub.y} Jahren`}: {jub.m.title}</p>}
    {all.slice(0, n).map(({ m, j }) => m ? <article key={m.id} class="card glass snap"><Snap m={m} /><div class="cap"><p class="h2">{m.title}</p><p class="sm">{m.text}</p><p class="soft xs" style={{ marginTop: 4 }}>{date(m.at, full)}</p></div></article>
      : <article key={j!.id} class="card glass snap">{j!.photo && <Photo path={j!.photo} alt={j!.title} />}<div class="cap"><p class="h2">{j!.title}</p>{j!.text && <p class="sm">{j!.text}</p>}<p class="soft xs" style={{ marginTop: 4 }}>{date(j!.at, full)}{j!.by ? `, von ${j!.by === S.me ? 'dir' : S.world.members[j!.by]?.name}` : ''}</p></div></article>)}
    {all.length > n && <button class="pill glass wide" onClick={() => setN(n + 12)}>Weiter zurück</button>}
    {finds.length > 0 && all.length <= n && <article class="card glass snap"><div class="cap" style={{ paddingTop: 16 }}><p class="h2">Mitgebracht</p><p class="sm">Kleine Dinge, die eure Tiere gefunden haben, wenn ihr beide unterwegs wart.</p><div class="finds">{kinds.map(k => { const f = finds.filter(x => x.item === k), last = f[f.length - 1]; return <div key={k}><FindPic id={k} /><span class="xs">{FINDS[k].label}</span><span class="soft xs">{f.length > 1 ? `${f.length}-mal` : date(new Date(last.day + 'T12:00').getTime(), { day: 'numeric', month: 'short' })}, {petName(S.world.pets[last.pet])}</span></div> })}</div></div></article>}
    {!all.length && <p class="soft" style={{ padding: 20 }}>Hier sammeln sich eure gemeinsamen Momente.</p>}</>
}
void SP
