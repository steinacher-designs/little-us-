/** Euer Baum: Initialen, Geschichte und eine kleine Zeitreise durch seine Wachstumsphasen */
import { useEffect, useMemo, useRef, useState } from 'preact/hooks'
import { S } from '../sync/store'
import { barkSprite, treeSprite } from '../art/tree'
import { TREE } from '../config/story'
import { moments, timeline, tree, treeSize, togetherAt, yearsSince } from '../engine/story'
import { dayStart } from '../engine/rng'
import { seasonOf } from '../art/scene'
import { sceneFor } from './album'
import { Sheet, Slider, date, nf } from './kit'

export function TreeSheet({ close }: { close: () => void }) {
  const T = tree(S.world, S.activity, S.now), [v, setV] = useState(100), ref = useRef<HTMLCanvasElement>(null), bark = useRef<HTMLCanvasElement>(null)
  /** Tag, an dem der Baum eine bestimmte Größe erreicht hatte, aus der echten Zeitleiste */
  const days = useMemo(() => { let t = 0; const o: { at: number; since: number }[] = []; for (const d of timeline(S.world, S.activity, S.now)) { t += d.steps; if (t >= TREE.at) o.push({ at: dayStart(d.d) + 15 * 36e5, since: t - TREE.at }) } return o }, [])
  const t0 = togetherAt(S.world) ?? T?.at ?? 0, D = T ? days.length ? v >= 100 ? { at: S.now, since: T.since } : days[Math.round(v / 100 * (days.length - 1))] : { at: v >= 100 ? S.now : T.at + (S.now - T.at) * v / 100, since: T.since * v / 100 } : null, last = moments(S.world, S.activity, S.now).find(m => m.id.startsWith('jahr'))
  let ph = 0; if (D) while (ph + 1 < TREE.phases.length && D.since >= TREE.phases[ph + 1].at) ph++
  useEffect(() => {
    if (!T || !D) return; const el = ref.current!, W = 354, H = 300, season = S.env.season && v >= 100 ? S.env.season : seasonOf(new Date(D.at)), sc = sceneFor(TREE.habitat, { hour: 15.5, season, weather: 'klar', lvl: 3 }, W, 470), k = sc.k, cam = (1100 - sc.vis) / 2 + 210, c = el.getContext('2d')!; if (el.width !== W * 2) { el.width = W * 2; el.height = H * 2 } c.setTransform(2, 0, 0, 2, 0, -2 * 108); sc.back(c, 3, cam)
    const q = treeSprite({ size: treeSize(D.since), season, snow: sc.snow, ini: T.initials, rings: yearsSince(t0, D.at) }, 2), X = 760 - cam, z = 1.42; c.save(); c.globalAlpha = season === 'sommer' ? .2 : .12; c.fillStyle = '#26301f'; c.beginPath(); c.ellipse(X * k, 716 * k, 150 * q.y0 / -300 * k, 16 * k, 0, 0, 7); c.fill(); c.restore(); c.drawImage(q.img!, (X + q.x0 * z) * k, (712 + q.y0 * z) * k, (q.x1 - q.x0) * z * k, (q.y1 - q.y0) * z * k); sc.front(c, 3, cam)
  }, [v, T?.since])
  useEffect(() => { if (!T) return; const b = barkSprite(T.initials, T.rings), el = bark.current!; el.width = b.width; el.height = b.height; el.getContext('2d')!.drawImage(b, 0, 0) }, [T?.rings])
  if (!T || !D) return null
  const full = { day: 'numeric', month: 'long', year: 'numeric' } as const, row = (a: string, b: string) => <div style={{ minHeight: 42 }}><span class="soft grow">{a}</span><span class="right num">{b}</span></div>
  return <Sheet title="Euer Baum" close={close}>
    <div><canvas ref={ref} class="pic" style={{ aspectRatio: '354 / 300' }} role="img" aria-label={`Euer Baum am ${date(D.at, full)}`} />
      <div class="row sp" style={{ marginTop: 12 }}><span>{TREE.phases[ph].name}</span><span class="soft sm num">{v >= 100 ? 'heute' : date(D.at, full)}</span></div>
      <Slider min={0} max={100} step={1} value={v} set={setV} label="Zeitreise durch das Wachstum" /></div>
    <canvas ref={bark} class="pic" style={{ aspectRatio: '2 / 1' }} role="img" aria-label={`In die Rinde geritzt: ${T.initials.join(' und ')}, darunter ein kleines Herz${T.rings ? `. ${T.rings} Jahresringe` : ''}`} />
    <div class="list">{row('Entstanden am', date(T.at, full))}{T.days > 0 && row('Ihr spielt gemeinsam seit', `${nf(T.days)} ${T.days === 1 ? 'Tag' : 'Tagen'}`)}{row('Zusammen zurückgelegt', `rund ${nf(T.km)} km`)}{T.rings > 0 && row('Jahresringe', String(T.rings))}</div>
    {last && <p class="sm">{last.title}: {last.text}</p>}
    <p class="soft xs">Die Strecke ist aus euren Schritten geschätzt (72 cm je Schritt) und mit den Kilometern anderer Sportarten ergänzt.</p>
  </Sheet>
}
