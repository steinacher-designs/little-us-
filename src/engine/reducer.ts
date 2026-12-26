import { GAME } from '../config/game'
import { HAB } from '../config/habitats'
import { IT } from '../config/items'
import { SP } from '../config/species'
import type { GameEvent, EventData, EventType, NewPet, Pet, World } from './types'

export const emptyWorld = (): World => ({
  members: {}, pets: {}, order: [], inventory: { karotte: 3, apfel: 3, heu: 3, ball: 1 }, placements: {}, habitats: {}, expecting: {},
  spent: 0, earned: GAME.startLP, milestones: {}, chat: [], notes: [], journal: [], retags: {}, legacyLP: 0, createdAt: 0, seen: {}, rejected: [],
})
const toPet = (p: NewPet, at: number, total: number, habitat: string, x: Partial<Pet>): Pet => ({
  ...p, bornAt: at, bornTotal: total, baseSteps: 0, parents: null, habitat, stageFloor: 0, bond: {}, plays: 0, wear: null, last: {}, recent: [], stages: { 0: at }, litters: 0, origin: 'adoption', ...x,
})
type H = { [K in EventType]: (w: World, d: EventData[K], e: GameEvent) => string | void }

/**
 * Konfliktregeln (Ereignisse werden in Serverreihenfolge angewandt, auf beiden Geräten gleich):
 *  – gleiche ID → wird genau einmal gezählt
 *  – zwei Personen verbrauchen denselben Gegenstand → die zweite Aktion wird abgelehnt und rückgemeldet
 *  – beide verschieben dasselbe Objekt → die spätere Position gilt
 *  – Objekt entfernt, während es verschoben wird → Verschieben entfällt
 *  – Gebiet doppelt freigeschaltet → wird nur einmal bezahlt
 */
const handlers: H = {
  join(w, d, e) {
    const old = w.members[e.by]
    if ((!old || old.left) && Object.values(w.members).filter(m => !m.left).length >= GAME.maxMembers) return 'Diese Welt ist schon voll.'
    if (old?.left) w.legacyLP -= old.leftLP ?? 0                   // wieder dabei: die eigenen Tage zählen wieder selbst, nicht doppelt
    w.members[e.by] = { id: e.by, name: d.name, goal: d.goal, tint: d.tint, joinedAt: old?.joinedAt ?? e.at, pauses: old?.pauses ?? [] }
    if (!w.createdAt) w.createdAt = e.at
  },
  member(w, d, e) { const m = w.members[e.by]; if (!m) return 'Unbekannte Person'; Object.assign(m, Object.fromEntries(Object.entries(d).filter(([, v]) => v !== undefined))) },
  leave(w, d, e) { const m = w.members[e.by]; if (!m || m.left) return 'Schon verlassen'; m.left = true; m.name = 'Ehemals dabei'; m.leftLP = Math.max(0, d.lp); w.legacyLP += m.leftLP; w.chat = w.chat.filter(c => c.by !== e.by); w.notes = w.notes.filter(c => c.by !== e.by); w.journal = w.journal.filter(j => j.by !== e.by || !['foto', 'nachricht', 'erinnerung'].includes(j.kind)) },
  pause(w, d, e) {
    if (!d.day) return
    const m = w.members[e.by]; if (!m) return 'Unbekannte Person'
    const open = m.pauses.find(p => !p.to)
    if (d.on) { if (open) open.reason = d.reason; else m.pauses.push({ from: d.day, to: null, reason: d.reason }) } else if (open) open.to = d.day
  },
  adopt(w, d, e) {
    if (w.pets[d.pet.id]) return 'Schon da'
    if (!SP[d.pet.species]?.habitats.includes(d.habitat)) return 'Dieser Lebensraum passt nicht.'
    const first = !w.order.length
    if (!first) w.spent += SP[d.pet.species].price
    if (first && !w.habitats[d.habitat]) w.habitats[d.habitat] = e.at
    if (!w.habitats[d.habitat]) return 'Lebensraum noch nicht freigeschaltet'
    w.pets[d.pet.id] = toPet(d.pet, e.at, d.total, d.habitat, {}); w.order.push(d.pet.id)
    w.journal.push({ id: e.id, at: e.at, kind: 'zuzug', title: `${d.pet.name} zieht ein`, text: `${SP[d.pet.species].name}, noch ganz klein.`, pet: d.pet.id, by: e.by })
  },
  rename(w, d) { const p = w.pets[d.pet]; if (!p) return 'Tier nicht gefunden'; p.name = d.name.slice(0, 24) },
  act(w, d, e) {
    const p = w.pets[d.pet]; if (!p) return 'Tier nicht gefunden'
    if (d.kind === 'feed' && d.item) { if (!(w.inventory[d.item] > 0)) return `${IT[d.item]?.name ?? 'Futter'} war schon verfüttert.`; w.inventory[d.item]-- }
    let gain: number = GAME.bond[d.kind]
    if (d.kind === 'feed' && d.item === p.favFood) gain += 2
    if (d.kind === 'play') { p.plays++; if (d.play === p.favPlay) gain += 2 }
    if (p.trait === 'anhänglich') gain += 1
    const k = `${p.id}|${e.by}|${Math.floor(e.at / 864e5)}`, used = (w.seen as Record<string, number>)['cap:' + k] ?? 0
    const g = Math.min(gain, GAME.bond.dailyCap - used)
    if (g > 0) { p.bond[e.by] = (p.bond[e.by] ?? 0) + g; (w.seen as Record<string, number>)['cap:' + k] = used + g }
    if (!p.last[d.kind] || p.last[d.kind]!.at <= e.at) p.last[d.kind] = { by: e.by, at: e.at, item: d.item }
    p.recent.push({ k: d.kind, at: e.at }); if (p.recent.length > 60) p.recent.shift()
  },
  wear(w, d) {
    const p = w.pets[d.pet]; if (!p) return 'Tier nicht gefunden'
    if (d.item === p.wear) return
    if (d.item) { if (!(w.inventory[d.item] > 0)) return 'Das trägt schon jemand anderes.'; w.inventory[d.item]-- }
    if (p.wear) w.inventory[p.wear] = (w.inventory[p.wear] ?? 0) + 1
    p.wear = d.item
  },
  movePet(w, d) { const p = w.pets[d.pet]; if (!p) return 'Tier nicht gefunden'; if (!w.habitats[d.habitat] || !SP[p.species].habitats.includes(d.habitat)) return 'Dieser Lebensraum passt nicht.'; p.habitat = d.habitat },
  buy(w, d) { const it = IT[d.item]; if (!it || !(d.n > 0)) return 'Unbekannter Gegenstand'; w.spent += it.price * d.n; w.inventory[d.item] = (w.inventory[d.item] ?? 0) + d.n },
  place(w, d, e) { if (w.placements[d.id]) return 'Schon platziert'; if (!(w.inventory[d.item] > 0)) return `${IT[d.item]?.name ?? 'Gegenstand'} ist schon vergeben.`; w.inventory[d.item]--; w.placements[d.id] = { ...d, by: e.by, at: e.at } },
  move(w, d) { const p = w.placements[d.id]; if (!p) return 'Wurde inzwischen eingepackt.'; p.x = d.x; p.y = d.y; p.flip = d.flip },
  unplace(w, d) { const p = w.placements[d.id]; if (!p) return 'Wurde schon eingepackt.'; w.inventory[p.item] = (w.inventory[p.item] ?? 0) + 1; delete w.placements[d.id] },
  habitat(w, d, e) { if (!HAB[d.id]) return 'Unbekannt'; if (w.habitats[d.id]) return 'War schon freigeschaltet.'; w.habitats[d.id] = e.at; w.spent += HAB[d.id].price; w.journal.push({ id: e.id, at: e.at, kind: 'landschaft', title: `${HAB[d.id].name} entdeckt`, text: HAB[d.id].blurb, by: e.by }) },
  expect(w, d, e) {
    const a = w.pets[d.pet]; if (!a) return 'Tier nicht gefunden'
    if (Object.values(w.expecting).some(o => !o.born && (o.petId === a.id || o.mateId === a.id))) return 'Es ist schon Nachwuchs unterwegs.'
    let b: Pet | undefined
    if ('id' in d.mate) b = w.pets[d.mate.id]
    else {
      const np = d.mate.pet; if (np.species !== a.species) return 'Nur innerhalb derselben Tierart.'
      b = w.pets[np.id] = toPet(np, e.at, d.total, a.habitat, { baseSteps: GAME.stages[GAME.offspring.minStage].at, stageFloor: GAME.offspring.minStage, origin: 'zuzug' }); w.order.push(np.id)
      w.journal.push({ id: e.id + ':m', at: e.at, kind: 'zuzug', title: `${np.name} zieht dazu`, text: `${np.name} und ${a.name} haben sich gefunden.`, pet: np.id })
    }
    if (!b || b.species !== a.species || b.id === a.id) return 'Nur innerhalb derselben Tierart.'
    const mum = a.sex === 'w' ? a : b, dad = mum === a ? b : a
    const [lo, hi] = SP[a.species].litter, count = lo + (e.id.charCodeAt(0) + e.id.charCodeAt(e.id.length - 1)) % (hi - lo + 1)
    w.expecting[e.id] = { id: e.id, petId: mum.id, mateId: dad.id, startTotal: d.total, startAt: e.at, count, born: false }
    a.litters++; b.litters++
  },
  birth(w, d, e) {
    const o = w.expecting[d.of]; if (!o || o.born) return 'Schon geboren'
    o.born = true
    const mum = w.pets[o.petId]
    for (const k of d.kids) { if (w.pets[k.id]) continue; w.pets[k.id] = toPet(k, e.at, d.total, mum.habitat, { parents: [o.petId, o.mateId], origin: 'geburt' }); w.order.push(k.id) }
    const sp = SP[mum.species], n = d.kids.length
    w.journal.push({ id: e.id, at: e.at, kind: 'geburt', title: n === 1 ? `Nachwuchs bei ${mum.name}` : `${n} Junge bei ${mum.name}`, text: sp.birth === 'traechtig' ? `Ganz frisch auf der Welt: ${n} × ${sp.young}.` : `Frisch geschlüpft: ${n} × ${sp.young}.`, pet: d.kids[0]?.id })
  },
  stage(w, d, e) {
    const p = w.pets[d.pet]; if (!p) return 'Tier nicht gefunden'; if (d.stage <= p.stageFloor) return 'Schon erreicht'
    p.stageFloor = d.stage; p.stages[d.stage] = e.at
    w.journal.push({ id: e.id, at: e.at, kind: 'wachstum', title: `${p.name || SP[p.species].young} ist jetzt ${GAME.stages[d.stage].name}`, pet: p.id })
  },
  milestone(w, d, e) {
    if (w.milestones[d.key]) return 'Schon verbucht'
    w.milestones[d.key] = { at: e.at, title: d.title, lp: d.lp }; w.earned += d.lp
    if (d.walk) w.journal.push({ id: e.id, at: e.at, kind: 'spaziergang', title: 'Gemeinsam unterwegs', text: d.title })
    else if (d.key === 'baum') w.journal.push({ id: e.id, at: e.at, kind: 'meilenstein', title: 'Euer Baum ist da', text: 'Eine Million gemeinsame Schritte. Er steht in der Blumenwiese.' })
    else if (d.key.startsWith('welt:') || d.key.startsWith('woche:')) w.journal.push({ id: e.id, at: e.at, kind: 'meilenstein', title: d.title })
  },
  retag(w, d) { w.retags[d.workout] = d.sport },
  chat(w, d, e) {
    w.chat.push({ id: e.id, by: e.by, at: e.at, text: d.text, photo: d.photo })
    if (d.photo) w.journal.push({ id: e.id, at: e.at, kind: 'foto', title: d.text || 'Ein Foto', photo: d.photo, by: e.by })
  },
  unchat(w, d, e) { const m = w.chat.find(c => c.id === d.id); if (!m || m.by !== e.by) return 'Nicht möglich'; w.chat = w.chat.filter(c => c !== m); w.journal = w.journal.filter(j => j.id !== d.id) },
  gift(w, d, e) { const it = IT[d.item]; if (!it) return 'Unbekannt'; w.spent += it.price; w.chat.push({ id: e.id, by: e.by, at: e.at, text: d.text, gift: { item: d.item, opened: false } }) },
  open(w, d, e) {
    const m = w.chat.find(c => c.id === d.id); if (!m?.gift || m.gift.opened) return 'Schon ausgepackt'; if (m.by === e.by) return 'Das ist dein eigenes Geschenk.'
    m.gift.opened = true; w.inventory[m.gift.item] = (w.inventory[m.gift.item] ?? 0) + 1
  },
  note(w, d, e) { w.notes.push({ id: e.id, by: e.by, at: e.at, text: d.text.slice(0, 200), read: false }); w.journal.push({ id: e.id, at: e.at, kind: 'nachricht', title: 'Zettel hinterlassen', text: d.text.slice(0, 200), by: e.by }) },
  noteRead(w, d) { const n = w.notes.find(x => x.id === d.id); if (!n) return 'Weg'; n.read = true },
  memory(w, d, e) { w.journal.push({ id: e.id, at: e.at, kind: 'erinnerung', title: d.title, text: d.text, photo: d.photo, by: e.by }) },
  unmemory(w, d, e) { const j = w.journal.find(x => x.id === d.id); if (!j || j.by !== e.by) return 'Nicht möglich'; w.journal = w.journal.filter(x => x !== j) },
}
export function apply(w: World, e: GameEvent): World {
  if (w.seen[e.id]) return w
  w.seen[e.id] = 1
  if ((e.data as { redacted?: boolean }).redacted) return w   // Inhalt nach Kontolöschung entfernt
  const h = handlers[e.type] as ((w: World, d: unknown, e: GameEvent) => string | void) | undefined
  if (!h) return w                                 // Ereignis einer neueren App-Version: überspringen
  const why = h(w, e.data, e)
  if (why) { w.rejected.push({ id: e.id, reason: why }); if (w.rejected.length > 50) w.rejected.shift() }
  return w
}
export const fold = (events: GameEvent[], w = emptyWorld()) => events.reduce(apply, w)
