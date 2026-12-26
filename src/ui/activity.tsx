import { useEffect, useRef, useState } from 'preact/hooks'
import { S, addSteps, addWorkout, dispatch, removeWorkout } from '../sync/store'
import { LP, SPORT, SPORTS } from '../config/activities'
import type { DayRow, Scored } from '../engine/activity'
import { activeMembers, lpOf, nextMilestone } from '../engine/sim'
import { addDays, dayKey, dayStart, weekKey } from '../engine/rng'
import { Bars, Sheet, Ticks, date, dur, km, nf, short, Slider } from './kit'
import { I, SportIcon } from './icons'
import type { Go } from './app'
const COL = ['#f1efe7', '#9dbccb', '#d8c69c', '#93ad86', '#b9abc9', '#7da39c']
type Bar = { label: string; full: string; v: number[] }

function Chart({ bars, names, unit, goal }: { bars: Bar[]; names: string[]; unit: string; goal?: number }) {
  const box = useRef<HTMLDivElement>(null), [W, setW] = useState(320), [sel, pick] = useState<number | null>(null), H = 168, B = 22
  useEffect(() => { const ro = new ResizeObserver(e => setW(e[0].contentRect.width)); ro.observe(box.current!); return () => ro.disconnect() }, [])
  useEffect(() => pick(null), [bars.length, unit])
  const sum = (b: Bar) => b.v.reduce((a, c) => a + c, 0), raw = Math.max(goal ?? 0, 1, ...bars.map(sum)), mag = 10 ** Math.floor(Math.log10(raw)), max = [1, 1.5, 2, 3, 4, 5, 7.5, 10].map(k => k * mag).find(x => x >= raw)!, y = (v: number) => (H - B) * (1 - v / max) + 8, G = short(max).length * 6 + 10, step = (W - G) / bars.length, bw = Math.min(20, step * .6), cur = sel != null ? bars[sel] : null, every = Math.ceil(bars.length / 7)
  const at = (e: PointerEvent) => { const r = box.current!.getBoundingClientRect(); pick(Math.max(0, Math.min(bars.length - 1, Math.floor((e.clientX - r.left) / step)))) }
  return <div class="stack">
    <div class="row sp"><div class="legend">{names.map((n, i) => <span><i style={{ background: COL[i] }} />{n}</span>)}{goal ? <span><i style={{ height: 0, width: 16, borderTop: '1px dashed #c3cfb4', verticalAlign: 'middle' }} />Ziel</span> : null}</div></div>
    <p class="sm num" style={{ minHeight: 20 }} aria-live="polite">{cur ? `${cur.full}: ${cur.v.map((v, i) => `${names[i]} ${nf(v)}`).join(', ')}` : <span class="soft">{unit}. Balken antippen für Einzelwerte.</span>}</p>
    <div ref={box}><svg class="chart" height={H + 8} viewBox={`0 0 ${W} ${H + 8}`} role="img" aria-label={bars.filter(b => sum(b)).map(b => `${b.full}: ${nf(sum(b))}`).join('; ')} onPointerDown={at} onPointerMove={e => e.buttons && at(e)}>
      {[.5, 1].map(q => <g><line x1="0" x2={W - G} y1={y(max * q)} y2={y(max * q)} stroke="rgba(241,239,231,.15)" /><text x={W} y={y(max * q) + 4} text-anchor="end" font-size="11" fill="rgba(241,239,231,.78)">{short(max * q)}</text></g>)}
      {bars.map((b, i) => { let acc = 0; return <g opacity={sel == null || sel === i ? 1 : .45}>{b.v.map((v, j) => { const a = y(acc + v), h = y(acc) - a; acc += v; return v > 0 && <rect x={i * step + (step - bw) / 2} y={a} width={bw} height={Math.max(1, h - (j < b.v.length - 1 && b.v[j + 1] ? 1.5 : 0))} rx={2} fill={COL[j]} /> })}{(bars.length <= 12 || i % every === 0) && <text x={i * step + step / 2} y={H + 4} text-anchor="middle" font-size="11" fill="rgba(241,239,231,.78)">{b.label}</text>}</g> })}
      {goal ? <g><line x1="0" x2={W - G} y1={y(goal)} y2={y(goal)} stroke="#c3cfb4" stroke-dasharray="2 4" /></g> : null}
    </svg></div></div>
}
function Dial({ name, v, goal, c }: { name: string; v: number; goal: number; c: string }) {
  const f = Math.min(1, v / goal), n = 72
  return <div class="dial glass panel"><svg viewBox="0 0 120 112" role="img" aria-label={`${name}: ${nf(v)} von ${nf(goal)}`}>{Array.from({ length: n }, (_, i) => { const a = (-225 + i / (n - 1) * 270) * Math.PI / 180, on = i / (n - 1) <= f && v > 0; return <line x1={60 + Math.cos(a) * (on ? 43 : 46)} y1={58 + Math.sin(a) * (on ? 43 : 46)} x2={60 + Math.cos(a) * 50} y2={58 + Math.sin(a) * 50} stroke={on ? (c) : 'rgba(241,239,231,.36)'} stroke-width={on ? 1.5 : .9} /> })}<text class="serif" x="60" y="63" text-anchor="middle" font-size={Math.min(22, 70 / ((v >= 1e6 ? short(v) : nf(v)).length * .56))} fill="#f1efe7">{v >= 1e6 ? short(v) : nf(v)}</text><text x="60" y="77" text-anchor="middle" font-size="9.500" fill="rgba(241,239,231,.78)">von {nf(goal)}</text></svg><p>{name}</p></div>
}
type Range = 'tag' | 'woche' | 'monat' | 'gesamt'
export function ActivityPage({ go }: { go: Go }) {
  const [r, setR] = useState<Range>('tag'), [back, setBack] = useState(0), [person, setP] = useState<string | null>(null), [add, setAdd] = useState(false), [detail, setD] = useState<Scored | null>(null)
  const w = S.world, ms = activeMembers(w).sort((a, b) => (a.id === S.me ? -1 : 0) - (b.id === S.me ? -1 : 0)), names = ms.map(m => m.id === S.me ? 'Du' : m.name), today = dayKey(S.now), A = S.activity
  const span = (d0: string, n: number) => Array.from({ length: n }, (_, i) => addDays(d0, i)); let days: string[], bars: Bar[], title: string, goal: number | undefined, unit = 'Life Points'
  const daily = (ds: string[], lab: (d: string) => string) => ds.map(d => ({ label: lab(d), full: date(dayStart(d) + 432e5, { weekday: 'short', day: 'numeric', month: 'short' }), v: ms.map(m => lpOf(A, m.id, d)) })), sg = ms.reduce((t, m) => t + m.goal, 0)
  if (r === 'tag') { const d = addDays(today, -back); days = [d]; title = back === 0 ? 'Heute' : back === 1 ? 'Gestern' : date(dayStart(d) + 432e5, { weekday: 'long', day: 'numeric', month: 'long' }); unit = 'Schritte je Stunde'; bars = Array.from({ length: 24 }, (_, h) => ({ label: String(h), full: `${h} bis ${h + 1} Uhr`, v: ms.map(m => A[m.id]?.[d]?.hours?.[h] ?? 0) })) }
  else if (r === 'woche') { const s = addDays(weekKey(today), -7 * back); days = span(s, 7); title = back === 0 ? 'Diese Woche' : `Woche ab ${date(dayStart(s) + 432e5)}`; goal = sg; bars = daily(days, d => date(dayStart(d) + 432e5, { weekday: 'short' })) }
  else if (r === 'monat') { const d = new Date(dayStart(today)), m = new Date(d.getFullYear(), d.getMonth() - back, 1, 12); days = span(dayKey(m), new Date(m.getFullYear(), m.getMonth() + 1, 0).getDate()); title = date(m.getTime(), { month: 'long', year: 'numeric' }); goal = sg; bars = daily(days, d => String(+d.slice(8))) }
  else { const all = [...new Set(ms.flatMap(m => Object.keys(A[m.id] ?? {})))].sort(); days = all; title = 'Seit Beginn'; const mo = [...new Set(all.map(d => d.slice(0, 7)))].slice(-12); bars = mo.map(k => ({ label: date(dayStart(k + '-15'), { month: 'narrow' }), full: date(dayStart(k + '-15'), { month: 'long', year: 'numeric' }), v: ms.map(m => Object.values(A[m.id] ?? {}).filter(x => x.day.startsWith(k)).reduce((t, x) => t + x.lp, 0)) })) }
  const rows = (u?: string) => ms.filter(m => !u || m.id === u).flatMap(m => days.map(d => A[m.id]?.[d]).filter(Boolean) as DayRow[]), tot = (u?: string) => rows(u).reduce((t, x) => ({ lp: t.lp + x.lp, st: t.st + x.steps, min: t.min + x.workouts.reduce((a, q) => a + (q.duplicate ? 0 : q.minutes), 0), dist: t.dist + x.workouts.reduce((a, q) => a + (q.duplicate ? 0 : q.dist ?? 0), 0) }), { lp: 0, st: 0, min: 0, dist: 0 }), T = tot(person ?? undefined)
  const ws = rows(person ?? undefined).flatMap(x => x.workouts), by = new Map<string, { min: number; dist: number; lp: number; n: number; who: Set<string> }>(); for (const x of ws) if (!x.duplicate) { const g = by.get(x.sport) ?? { min: 0, dist: 0, lp: 0, n: 0, who: new Set<string>() }; g.min += x.minutes; g.dist += x.dist ?? 0; g.lp += x.bonus; g.n++; g.who.add(x.user); by.set(x.sport, g) }
  const sports = [...by].sort((a, b) => b[1].min - a[1].min || b[1].dist - a[1].dist), top = Math.max(1, ...sports.map(s => s[1].min)), nx = nextMilestone(S.total), hasH = r !== 'tag' || bars.some(b => b.v.some(v => v)), list = [...ws].sort((a, b) => b.start - a.start).slice(0, 40)
  return <div class="page">
    <div class="glass seg" role="tablist">{(['tag', 'woche', 'monat', 'gesamt'] as Range[]).map(k => <button role="tab" aria-selected={r === k} class={r === k ? 'on' : ''} onClick={() => { setR(k); setBack(0) }}>{{ tag: 'Tag', woche: 'Woche', monat: 'Monat', gesamt: 'Gesamt' }[k]}</button>)}</div>
    <div class="row sp" style={{ padding: '0 4px' }}>{r !== 'gesamt' ? <button class="round glass" aria-label="Früher" onClick={() => setBack(back + 1)}><I n="back" /></button> : <span style={{ height: 44 }} />}<h1 class="h1" style={{ fontSize: 21 }}>{title}</h1>{r !== 'gesamt' ? <button class="round glass" aria-label="Später" disabled={!back} onClick={() => setBack(back - 1)}><I n="next" /></button> : <span />}</div>
    {r === 'tag' && <div class="grid2 dials">{ms.map((m, i) => <Dial name={names[i]} v={lpOf(A, m.id, days[0])} goal={m.goal} c={COL[i]} />)}{ms.length < 2 && <button class="glass panel soft" onClick={() => go('profile')}>Zusammen spielen? Lade jemanden ein</button>}</div>}
    {ms.length > 1 && <div class="glass seg scrollx">{[null, ...ms.map(m => m.id)].map((id, i) => <button class={person === id ? 'on' : ''} aria-pressed={person === id} onClick={() => setP(id)}>{id ? names[i - 1] : 'Gemeinsam'}</button>)}</div>}
    <div class="glass panel grid2" style={{ rowGap: 14 }}>{[['Life Points', nf(T.lp)], ['Schritte', nf(T.st)], ['Trainingsdauer', dur(T.min)], ['Distanz im Training', km(T.dist)]].map(([a, b]) => <div><span class="soft xs">{a}</span><p class="serif fig num">{b}</p></div>)}</div>
    <div class="glass panel">{hasH ? <Chart bars={bars} names={names} unit={unit} goal={goal} /> : <p class="soft sm">Für diesen Tag gibt es kein Stundenprofil. Es erscheint, wenn der Kurzbefehl nach Stunde gruppiert.</p>}</div>
    <div class="glass panel"><div class="row sp"><h2 class="h2">Sportarten</h2><button class="pill light" onClick={() => setAdd(true)}><I n="plus" s={16} />Eintragen</button></div>
      <div class="list" style={{ marginTop: 6 }}>{sports.length ? sports.map(([id, g]) => <div><Bars v={g.min ? g.min / top : .25} /><SportIcon n={SPORT[id].icon} /><span class="grow">{SPORT[id].name}<span class="soft xs" style={{ display: 'block' }}>{!person && [...g.who].map(u => u === S.me ? 'Du' : w.members[u]?.name).join(' und ')}{!person && ', '}{g.n}-mal{g.dist ? `, ${km(g.dist)}` : ''}</span></span><span class="right num">{g.min ? dur(g.min) : km(g.dist)}<span class="soft xs" style={{ display: 'block' }}>+{nf(g.lp)} LP</span></span></div>) : <p class="soft sm">In diesem Zeitraum gibt es keine Trainings.</p>}</div></div>
    {list.length > 0 && <div class="glass panel"><h2 class="h2">Einheiten</h2><div class="list" style={{ marginTop: 6 }}>{list.map(x => <button onClick={() => setD(x)}><SportIcon n={SPORT[x.sport].icon} /><span class="grow">{SPORT[x.sport].name}<span class="soft xs" style={{ display: 'block' }}>{x.user === S.me ? 'Du' : w.members[x.user]?.name}, {date(x.start, x.minutes ? { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' } : { day: 'numeric', month: 'short' })}</span></span><span class="right num sm">{x.minutes ? dur(x.minutes) : km(x.dist ?? 0)}<span class="soft xs" style={{ display: 'block' }}>{x.duplicate ? 'doppelt, zählt nicht' : `+${nf(x.bonus)} LP`}</span></span></button>)}</div></div>}
    <div class="glass panel stack"><div class="row sp"><h2 class="h2">Gesamtfortschritt</h2><span class="num">{nf(S.total)} LP</span></div>{nx && <><Ticks v={nx.frac} /><p class="soft sm">Noch {nf(nx.at - S.total)} bis zum Meilenstein {short(nx.at).replace(/\.?$/, '.')}</p></>}</div>
    <p class="soft xs" style={{ padding: '2px 8px' }}>1 Schritt ist 1 Life Point. Trainings bringen nur zusätzlich, was nicht schon in den Schritten steckt.</p>
    {add && <AddSheet close={() => setAdd(false)} />}{detail && <Detail w={detail} close={() => setD(null)} />}
  </div>
}
function Detail({ w, close }: { w: Scored; close: () => void }) {
  const mine = w.user === S.me, [ask, setAsk] = useState(false)
  return <Sheet title={SPORT[w.sport].name} close={close}>
    <div class="list"><div><span class="grow soft">Beginn</span>{date(w.start, { weekday: 'short', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })}</div>{w.minutes > 0 && <div><span class="grow soft">Dauer</span>{dur(w.minutes)}</div>}{w.dist ? <div><span class="grow soft">Distanz</span>{km(w.dist)}</div> : null}<div><span class="grow soft">Quelle</span>{w.manual && w.source !== 'Simulation' ? 'Manuell eingetragen' : w.source || 'Apple Health'}</div><div><span class="grow soft">Zusätzliche Life Points</span>{nf(w.bonus)}</div></div>
    {w.duplicate && <p class="sm soft">Diese Einheit überschneidet sich mit einer anderen Aufzeichnung und zählt deshalb nur einmal.</p>}
    {mine && !w.id.startsWith('rad-') && <label class="fl">Falsch erkannt? Art ändern<select class="f" value={w.sport} onChange={e => { dispatch('retag', { workout: w.id, sport: e.currentTarget.value }); close() }}>{SPORTS.map(s => <option value={s.id}>{s.name}</option>)}</select></label>}
    {mine && (ask ? <div class="row"><button class="pill terra grow" style={{ justifyContent: 'center' }} onClick={() => { removeWorkout(w.id); close() }}>Endgültig löschen</button><button class="pill line" onClick={() => setAsk(false)}>Behalten</button></div> : <button class="link sm" onClick={() => setAsk(true)}>Einheit löschen</button>)}
  </Sheet>
}
export function AddSheet({ close }: { close: () => void }) {
  const [k, setK] = useState<'sport' | 'steps'>('sport'), [s, setS] = useState('rad'), [min, setM] = useState(45), [dist, setDist] = useState(''), d = new Date(S.now - 36e5), [day, setDay] = useState(dayKey(S.now)), [time, setT] = useState(`${String(d.getHours()).padStart(2, '0')}:00`), [st, setSt] = useState(''), sp = SPORT[s], [y, m, dd] = day.split('-').map(Number), [hh, mm] = time.split(':').map(Number), start = new Date(y, m - 1, dd, hh, mm).getTime(), fut = start > S.now
  return <Sheet title="Aktivität eintragen" close={close}>
    <div class="glass seg"><button class={k === 'sport' ? 'on' : ''} onClick={() => setK('sport')}>Training</button><button class={k === 'steps' ? 'on' : ''} onClick={() => setK('steps')}>Schritte</button></div>
    {k === 'sport' ? <>
      <label class="fl">Art<select class="f" value={s} onChange={e => setS(e.currentTarget.value)}>{SPORTS.map(x => <option value={x.id}>{x.name}</option>)}</select></label>
      <div class="grid2"><label class="fl">Tag<input class="f" type="date" max={dayKey(S.now)} value={day} onInput={e => e.currentTarget.value && setDay(e.currentTarget.value)} /></label><label class="fl">Beginn<input class="f" type="time" value={time} onInput={e => e.currentTarget.value && setT(e.currentTarget.value)} /></label></div>
      <label class="fl"><span class="row sp"><span>Dauer</span><span class="num" style={{ color: 'var(--text)' }}>{dur(min)}</span></span><Slider min={5} max={LP.maxMinutes} step={5} value={min} set={setM} label="Dauer" /></label>
      {sp.perKm && <label class="fl">Distanz in km, wenn bekannt<input class="f" inputMode="decimal" value={dist} onInput={e => setDist(e.currentTarget.value)} placeholder="z. B. 18,5" /></label>}
      {sp.stepBased && <p class="soft sm">Bei {sp.name} zählen deine Schritte bereits. Sind für den Tag Schritte da, kommt hier nichts doppelt dazu.</p>}
      <button class="pill light wide" disabled={fut} onClick={() => { const q = parseFloat(dist.replace(',', '.')); void addWorkout({ sport: s, start, mins: min, dist: sp.perKm && q > 0 ? Math.min(500, q) * 1000 : undefined }); close() }}>{fut ? 'Liegt in der Zukunft' : 'Speichern'}</button>
    </> : <>
      <label class="fl">Tag<input class="f" type="date" max={dayKey(S.now)} value={day} onInput={e => e.currentTarget.value && setDay(e.currentTarget.value)} /></label>
      <label class="fl">Schritte an diesem Tag, insgesamt<input class="f" inputMode="numeric" value={st} onInput={e => setSt(e.currentTarget.value.replace(/\D/g, ''))} placeholder="Wert aus der Health-App" /></label>
      <p class="soft sm">Kommen später Werte aus Apple Health, zählt der höhere. Addiert wird nie.</p>
      <button class="pill light wide" disabled={!(+st > 0) || day > dayKey(S.now)} onClick={() => { addSteps(day, Math.min(100000, +st)); close() }}>Speichern</button></>}
  </Sheet>
}
