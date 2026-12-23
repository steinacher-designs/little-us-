/** Beispielwelt für die Testwelt: rund 14 Monate simuliertes Zusammenleben, Tag für Tag mit den echten Spielregeln erzeugt. */
import { apply, emptyWorld } from '../engine/reducer'
import { makeFounder, makeLitter } from '../engine/genetics'
import { scoreDay, type Activity } from '../engine/activity'
import { due, worldTotal } from '../engine/sim'
import { addDays, dayKey, dayStart, rng } from '../engine/rng'
import { GAME } from '../config/game'
import type { GameEvent, StepDay, Workout } from '../engine/types'
export function sampleWorld(names: [string, string]) {
  const N = 430, r = rng('beispiel'), w = emptyWorld(), act: Activity = { a: {}, b: {} }, events: GameEvent[] = [], days: StepDay[] = [], workouts: Workout[] = [], d0 = addDays(dayKey(Date.now()), -N); let seq = 0
  const ev = (type: string, data: unknown, at: number, by = 'a', id = `bsp-${seq}`) => { const e = { id, type, data, at, by, seq: ++seq } as GameEvent; events.push(e); apply(w, e) }
  const t0 = dayStart(d0) + 9 * 36e5; ev('join', { name: names[0], goal: 7000, tint: '' }, t0); ev('join', { name: names[1], goal: 8000, tint: '' }, t0 + 6e4, 'b')
  const dog = { ...makeFounder('mika', 'hund', 'Mika', 'w', 'mika7', 1), genes: { ...makeFounder('mika', 'hund', 'Mika', 'w', 'mika7', 1).genes, pattern: 'maske' as const, mark: .7 } }; ev('adopt', { pet: dog, habitat: 'wiese', total: 0 }, t0 + 12e4)
  const prof = [0, 0, 0, 0, 0, 0, 2, 7, 9, 4, 3, 5, 9, 6, 3, 4, 7, 12, 11, 7, 5, 3, 2, 1], plan: [number, string, unknown, string?][] = [
    [20, 'habitat', { id: 'wald', total: 0 }], [36, 'habitat', { id: 'hof', total: 0 }, 'b'], [44, 'adopt', { pet: makeFounder('hedwig', 'huhn', 'Hedwig', 'w', 'hed', 0), habitat: 'hof', total: 0 }], [70, 'habitat', { id: 'wohnung', total: 0 }], [90, 'adopt', { pet: makeFounder('pilz', 'igel', 'Pilz', 'm', 'pilz', 0), habitat: 'wiese', total: 0 }, 'b'], [120, 'memory', { title: 'Erster Schnee am Fluss', text: 'Mika wollte jede einzelne Flocke fangen. Danach Kakao.' }, 'b'], [150, 'adopt', { pet: makeFounder('fennel', 'fuchs', 'Fennel', 'm', 'fen2', 0), habitat: 'wald', total: 0 }], [180, 'habitat', { id: 'japan', total: 0 }], [210, 'memory', { title: 'Der lange Weg zum See', text: 'Zu Fuß hin, mit dem letzten Bus zurück.' }], [300, 'habitat', { id: 'berge', total: 0 }, 'b'],
    ...([['birke', 'wiese', 170, 590], ['huette', 'wiese', 850, 620], ['mohn', 'wiese', 380, 640], ['laterne', 'wiese', 720, 610], ['steine', 'wiese', 960, 700], ['pilze', 'wald', 420, 660], ['bank', 'wald', 640, 630], ['sonnenblume', 'hof', 820, 640]] as [string, string, number, number][]).flatMap(([item, habitat, x, y], i): [number, string, unknown, string?][] => [[200 + i, 'buy', { item, n: 1 }], [200 + i, 'place', { id: 'p' + i, item, habitat, x, y, flip: false }, i % 2 ? 'b' : 'a']]),
    [225, 'habitat', { id: 'dorf', total: 0 }], [260, 'habitat', { id: 'gewaechshaus', total: 0 }, 'b'], [325, 'habitat', { id: 'kueste', total: 0 }], [390, 'habitat', { id: 'garten', total: 0 }, 'b'], [240, 'buy', { item: 'tuch', n: 1 }], [240, 'wear', { pet: 'mika', item: 'tuch' }], [N - 40, 'buy', { item: 'apfel', n: 4 }], [N - 40, 'buy', { item: 'napf', n: 5 }], [N - 40, 'buy', { item: 'knochen', n: 3 }], [N - 30, 'buy', { item: 'schatzkiste', n: 1 }], [N - 30, 'buy', { item: 'tanne', n: 1 }],
  ]
  let bred = 0
  for (let i = 0; i <= N; i++) {
    const d = addDays(d0, i), noon = dayStart(d) + 13 * 36e5, end = i === N ? Math.min(Date.now(), dayStart(d) + 23 * 36e5) : dayStart(d) + 21.5 * 36e5, frac = i === N ? Math.max(.25, new Date().getHours() / 24) : 1
    for (const u of ['a', 'b']) {
      const we = [0, 6].includes(new Date(noon).getDay()), st = Math.round((u === 'a' ? 6900 : 7600) * r.range(.55, 1.5) * (we ? 1.25 : 1) * frac), hours = prof.map(p => Math.round(st * p / 100 * r.range(.6, 1.4))), sum = hours.reduce((x, y) => x + y, 0), row = { user: u, day: d, steps: sum, hours }; days.push(row)
      const ws: Workout[] = [], add = (sport: string, h: number, mins: number, x: Partial<Workout> = {}) => { const start = dayStart(d) + h * 36e5; if (start + mins * 6e4 > Date.now()) return; ws.push({ id: `bw${i}${u}${sport}`, user: u, sport, start, end: start + mins * 6e4, mins, day: d, source: 'Simulation', steps: 0, ...x }) }
      if (u === 'a') { if (r.chance(.3)) add('rad', 17, 40 + r.int(70), { dist: 12000 + r.int(24000) }); if (r.chance(.22)) add('kraft', 7, 45 + r.int(20)); if (r.chance(.12)) add('yoga', 20, 30) } else { if (r.chance(.28)) add('laufen', 7, 32 + r.int(25), { dist: 5000 + r.int(5000), steps: Math.min(sum, 5200) }); if (r.chance(.24)) add('kraft', 18, 50 + r.int(20)); if (r.chance(.1)) add('schwimmen', 19, 45, { dist: 1200 + r.int(900) }) }
      if (i === N - 1 && u === 'a' && !ws.length) add('rad', 17, 65, { dist: 22400 }); workouts.push(...ws); act[u][d] = scoreDay(d, row, ws)
    }
    const total = worldTotal(w, act); for (const [k, ty, data, by] of plan) if (k === i) ev(ty, 'total' in (data as object) ? { ...data as object, total } : data, noon, by)
    if (i > N - 14 || i % 3 === 0) { const x = r.pick(['a', 'b']); for (const id of w.order.slice(0, 5)) { ev('act', { pet: id, kind: 'feed' }, end - 72e5, x); if (r.chance(.6)) ev('act', { pet: id, kind: 'play', play: r.pick(['ball', 'suchen', 'tanzen']) }, end - 54e5, x === 'a' ? 'b' : 'a'); if (r.chance(.6)) ev('act', { pet: id, kind: 'care' }, end - 36e5, x) } }
    if (!bred && total >= GAME.offspring.earlyAt) { bred = 1; ev('expect', { pet: 'mika', mate: { pet: { ...makeFounder('bruno', 'hund', 'Bruno', 'm', 'bruno3', 2), name: 'Bruno' } }, total }, noon, 'a', 'wurf-mika3') }
    for (let q = 0; q < 3; q++) for (const e of due(w, act, end, 'a')) { ev(e.type, e.data, e.at, e.by, e.id); if (e.type === 'birth') (e.data as { kids: { id: string }[] }).kids.forEach((k, n) => n < 3 && ev('rename', { pet: k.id, name: ['Nuri', 'Flocke', 'Ole'][n] }, e.at + 1, 'b')) }
    if (i === N - 2) ev('chat', { text: 'Hast du gesehen, wie Ole geschlafen hat?' }, end, 'b'); if (i === N - 1) { ev('chat', { text: 'Ja! Zusammengerollt neben Mika.' }, noon, 'a'); ev('gift', { item: 'strohhut', text: 'Für unseren nächsten Ausflug' }, noon + 36e5, 'b'); ev('note', { text: 'Mika war heute schon draußen. Bin um sieben da.' }, noon + 72e5, 'b') }
  }
  void makeLitter; return JSON.stringify({ app: 'little-us', v: 1, space: 'test', at: Date.now(), events, days, workouts, offset: 0 })
}
