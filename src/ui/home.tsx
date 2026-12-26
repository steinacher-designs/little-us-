import { useEffect, useLayoutEffect, useReducer, useRef, useState } from 'preact/hooks'
import { S, dispatch, saveSettings, spend, toast } from '../sync/store'
import { stage } from './stage'
import { SP } from '../config/species'
import { IT, ITEMS } from '../config/items'
import { SPORT } from '../config/activities'
import { lastWorkout } from '../engine/activity'
import { activeMembers, ageText, dayTotal, energy, expectingOf, gestation, growth, health, nextMilestone } from '../engine/sim'
import { PLAY_NAMES } from '../engine/genetics'
import { GAME } from '../config/game'
import { dayKey } from '../engine/rng'
import type { Play } from '../engine/types'
import { allFinds, findOf, friendOf, habitOf, moments, onThisDay, timeline } from '../engine/story'
import { FINDS, type FindId } from '../config/story'
import { TreeSheet } from './tree'
import { addDays } from '../engine/rng'
import { ItemPic, PetFace, Sheet, Ticks, ago, nf, petName, short, who } from './kit'
import { I } from './icons'
import type { Go } from './app'

const CARE: Record<string, string> = { feed: 'Gefüttert', play: 'Gespielt', care: 'Gepflegt', rest: 'Schlafen gelegt', pet: 'Gestreichelt' }
// Was heute schon angenommen oder gezeigt wurde, merkt sich nur dieses Gerät
const mark = (k: string) => { try { return localStorage.getItem('lu-' + k + (S.worldId ?? '')) } catch { return null } }, setMark = (k: string, v: string) => { try { localStorage.setItem('lu-' + k + (S.worldId ?? ''), v) } catch { /* privat */ } }
/** Hält das Tier heute etwas im Maul? Ein Fundstück, oder eine Blume, wenn die andere Person schon da war. */
function gift(id: string): { item: FindId; find: boolean } | null {
  const w = S.world, day = dayKey(S.now), p = w.pets[id], f = findOf(w, S.activity, day, S.now); if (!p || p.bornAt > S.now - 2592e5) return null
  if (f?.pet === id && mark('fund') !== S.me + day) return { item: f.item, find: true }
  const acts = Object.values(p.last).filter(x => x && dayKey(x.at) === day), others = activeMembers(w).filter(m => m.id !== S.me).map(m => m.id); if (acts.some(x => others.includes(x!.by)) && !acts.some(x => x!.by === S.me) && mark('blume') !== S.me + day + id) { const m = new Date(S.now).getMonth(); return { item: m > 10 || m < 2 ? 'beere' : m > 7 ? 'blatt' : 'blume', find: false } }
  return null
}
/** ein leiser Satz über das Tier, nie ein Vorwurf */
function whisper(id: string, g: ReturnType<typeof gift>): string {
  const w = S.world, p = w.pets[id], n = petName(p), N = activeMembers(w).length, day = dayKey(S.now), T = timeline(w, S.activity, S.now), y = T.find(d => d.d === addDays(day, -1)), t = T[T.length - 1], f = findOf(w, S.activity, day, S.now)
  if (g) return g.find ? `${n} hat ${FINDS[g.item].name} gefunden.` : `${n} wartet mit ${{ blume: 'einer Blume', beere: 'einem Beerenzweig', blatt: 'einem bunten Blatt' }[g.item as 'blume']} auf dich.`
  const j = onThisDay(moments(w, S.activity, S.now), S.now); if (j) return `Heute vor ${j.y === 1 ? 'einem Jahr' : `${j.y} Jahren`}: ${j.m.title}.`
  if (t?.both) return `${n} freut sich. ${N < 2 ? 'Du warst heute schon unterwegs' : `Ihr wart heute ${N === 2 ? 'beide' : 'zusammen'} unterwegs`}.`; if (f && f.pet !== id && mark('fund') !== S.me + day) return `${petName(w.pets[f.pet])} hat etwas gefunden.`; if (y?.both && new Date(S.now).getHours() < 13) return `${n} weiß noch: Gestern ${N < 2 ? 'warst du viel' : `wart ihr ${N === 2 ? 'beide' : 'zusammen'}`} unterwegs.`
  const fr = friendOf(w, p), k = Math.floor(S.now / 432e5) % 3; return k === 0 && fr ? `${n} ist am liebsten bei ${petName(fr)}.` : k === 1 ? `${n} ${habitOf(p)}.` : ''
}
export function Home({ go, pet }: { go: Go; pet: string }) {
  const [sheet, open] = useState<null | 'feed' | 'play' | 'note' | 'tree'>(null), [, redraw] = useReducer((n: number) => n + 1, 0)
  useEffect(() => { stage.onTool = () => redraw(0); stage.onTree = () => open('tree'); stage.onPile = pileToast; return () => { stage.onTool = stage.onTree = () => {}; stage.onPile = () => {}; stage.cancel() } }, [])
  const held = S.world.pets[pet] ? gift(pet) : null
  useEffect(() => {
    stage.carry = held ? { pet, item: held.item } : null
    stage.onCarry = () => { if (!held) return; setMark(held.find ? 'fund' : 'blume', S.me + dayKey(S.now) + (held.find ? '' : pet)); stage.carry = null; const a = stage.hero(); if (a) stage.spark(a.x, a.y - 120, 9); toast(held.find ? `${FINDS[held.item].label} liegt jetzt in eurem Album.` : `Für dich, von ${petName(S.world.pets[pet])}.`); redraw(0) }
    return () => { stage.carry = null; stage.onCarry = () => {} }
  }, [pet, held?.item, held?.find])
  // Wart ihr beide unterwegs, freut sich das Tier einmal am Tag sichtbar
  useEffect(() => { const d = dayKey(S.now), T = timeline(S.world, S.activity, S.now), day = T[T.length - 1]?.both ? d : T[T.length - 2]?.both ? 'g' + d : ''; if (!day || mark('freude') === S.me + day) return; const t = setTimeout(() => { const a = stage.hero(); if (!a || a.look.stage === 0 || stage.tool) return; setMark('freude', S.me + day); stage.act(a.id, 'joy', 2.2, false); stage.spark(a.x, a.y - 120, 10) }, 1400); return () => clearTimeout(t) }, [pet])
  const acts = useRef<HTMLDivElement>(null), wide = S.settings.panel ?? innerHeight > 760, y0 = useRef(0), fold = (v: boolean) => saveSettings({ panel: v })
  useLayoutEffect(() => { const f = () => { const r = acts.current?.getBoundingClientRect(), n = document.querySelector('.nav')?.getBoundingClientRect(); stage.heroPx = stage.tool ? (n?.top ?? innerHeight - 80) - 46 : (r?.top ?? innerHeight * .6) - 6; const a = stage.hero(); if (a && !a.busy) a.ty = a.y = stage.heroY }; f(); addEventListener('resize', f); return () => removeEventListener('resize', f) }, [pet, wide, !!stage.tool])
  const w = S.world, p = w.pets[pet]; if (!p) return null
  const g = growth(p, S.total), h = health(w, p, S.activity, S.now), e = energy(w, p, h, S.now), nx = nextMilestone(S.total), today = dayTotal(w, S.activity, dayKey(S.now)), o = expectingOf(w, p.id), ges = o ? gestation(w, p.id, S.total) : 0
  const last = (Object.entries(p.last) as [string, { by: string; at: number }][]).filter(([k]) => k !== 'pet').sort((a, b) => b[1].at - a[1].at).slice(0, 2), notes = w.notes.filter(n => !n.read && n.by !== S.me), t = stage.tool, lw = lastWorkout(S.activity, activeMembers(w).map(m => m.id), S.now), baby = g.stage === 0, say = whisper(pet, held)
  return <>
    <div class="home-head" style={{ display: stage.tool ? 'none' : undefined }}>
      <button style={{ pointerEvents: 'auto', textAlign: 'left' }} onClick={() => go('animals', p.id)}><h1 class="big serif">{petName(p)}</h1></button>
      <p style={{ marginTop: 5 }}>{GAME.stages[g.stage].name}, {ageText(p.bornAt, S.now)}</p>
      <p class="sm" style={{ marginTop: 2 }}>{h.name}{e < .35 ? ', braucht gerade Ruhe' : ''}</p>
      {!t && g.stage > 0 && (held || !lw ? (say ? <p class="sm whisper" key={say}>{say}</p> : null) : <p class="sm whisper">{SPORT[lw.sport].name} von {who(lw.user)}: {petName(p)} {SPORT[lw.sport].verb}.</p>)}
      {notes[0] && !t && <div class="note" style={{ pointerEvents: 'auto', marginTop: 14 }}><span class="xs">Zettel von {w.members[notes[0].by]?.name}</span><p>{notes[0].text}</p><button class="link sm" onClick={() => dispatch('noteRead', { id: notes[0].id })}>Abnehmen</button></div>}
    </div>
    {!t && w.order.length > 1 && <div class="faces side">{w.order.map(id => <button class={'face' + (id === pet ? ' on' : '')} aria-label={petName(w.pets[id])} aria-pressed={id === pet} onClick={() => saveSettings({ pet: id })}><PetFace p={w.pets[id]} /></button>)}</div>}
    {t ? <div class="hint glass up">
      <div class="row sp"><p class="h2">{t.kind === 'brush' ? `Streiche über ${petName(p)}, bis alles glatt ist` : t.hint}</p><button class="round" aria-label="Abbrechen" onClick={() => stage.cancel()}><I n="close" /></button></div>
      <Ticks v={t.kind === 'brush' ? t.done : t.round / t.target} />
    </div> : <div class="home-foot"><div class="block">
      <div class="acts" ref={acts}>
        <button class="glass" onClick={() => open('feed')}><I n="bowl" />Füttern</button>
        <button class="glass" disabled={baby} onClick={() => open('play')}><I n="ball" />Spielen</button>
        <button class="glass" onClick={() => stage.startBrush()}><I n="brush" />Pflegen</button>
        <button class="glass" onClick={() => stage.rest()}><I n="moon" />Ruhen</button>
        <button class="glass" onClick={() => open('note')}><I n="note" />Zettel</button>
      </div>
      {!wide && <button class="fold glass" aria-label="Infos zeigen" aria-expanded="false" onClick={() => fold(true)}><I n="up" s={18} /></button>}
      {wide && <div class="glass panel stack" onTouchStart={e => { y0.current = e.touches[0].clientY }} onTouchEnd={e => { if (e.changedTouches[0].clientY - y0.current > 36) fold(false) }}>
        <button class="foldin" aria-label="Infos einklappen" aria-expanded="true" onClick={() => fold(false)}><I n="down" s={18} /></button>
        {!p.name && p.origin === 'geburt' ? <button class="pill light wide" onClick={() => go('animals', p.id)}>Jungtier benennen</button> : null}
        <div><div class="row sp sm" style={{ marginBottom: 7 }}><span>{o ? (SP[p.species].birth === 'traechtig' ? 'Nachwuchs unterwegs' : 'Das Gelege wird warm gehalten') : g.next ? `Wächst zu: ${GAME.stages[g.to].name}` : 'Lernt weiter dazu'}</span><span class="num soft">{Math.floor((o ? ges : g.frac) * 100)} %</span></div><Ticks v={o ? ges : g.frac} /></div>
        <div class="three">
          <button style={{ textAlign: 'left' }} onClick={() => go('activity')}><span class="soft xs">{activeMembers(w).length > 1 ? 'Heute gemeinsam' : 'Heute'}</span><p class="fig serif num">{today >= 1e7 ? short(today) : nf(today)}</p><span class="soft xs">Life Points</span></button>
          <div><span class="soft xs">Meilenstein</span><p class="fig serif num">{nx ? short(nx.at) : 'alle'}</p><span class="soft xs">{nx ? `noch ${short(nx.at - S.total)}` : 'erreicht'}</span></div>
          <div><span class="soft xs">Zuletzt</span>{last.length ? <><p class="fig serif">{CARE[last[0][0]]}</p><span class="soft xs">von {who(last[0][1].by)}, {ago(last[0][1].at, S.now)}</span></> : <p class="sm">Noch nichts</p>}</div>
        </div>
      </div>}</div>
    </div>}
    {sheet === 'feed' && <Feed pet={pet} close={() => open(null)} />}
    {sheet === 'play' && <PlaySheet pet={pet} close={() => open(null)} />}
    {sheet === 'tree' && <TreeSheet close={() => open(null)} />}
    {sheet === 'note' && <NoteSheet close={() => open(null)} />}
  </>
}
export const pileToast = (name: string, n: number) => toast(`Das Steinmännchen von ${name}: ${nf(n)} ${n === 1 ? 'Stein' : 'Steine'}, einer je 100.000 Life Points.`)
function Feed({ pet, close }: { pet: string; close: () => void }) {
  const p = S.world.pets[pet], foods = ITEMS.filter(i => i.cat === 'Futter' && SP[p.species].diet.includes(i.id)), known = (p.last.feed && p.recent.some(r => r.k === 'feed')) || false
  return <Sheet title={`Was mag ${petName(p)}?`} close={close}>
    <p class="soft sm">Antippen zum Füttern. Fehlt etwas im Vorrat, wird es für Life Points geholt.</p>
    <div class="grid3">{foods.map(f => { const n = S.world.inventory[f.id] ?? 0; return <button class="tile mid" onClick={() => { if (!n && !spend(f.price, 'buy', { item: f.id, n: 1 })) return; close(); stage.feed(f.id) }}><ItemPic id={f.id} />{f.name}<span class="soft xs num">{n ? `${n} da` : `${nf(f.price)} LP`}</span>{known && p.last.feed?.item === f.id && f.id === p.favFood && <span class="xs">Lieblingsfutter</span>}</button> })}</div>
  </Sheet>
}
function PlaySheet({ pet, close }: { pet: string; close: () => void }) {
  const p = S.world.pets[pet], owned = (id: string) => (S.world.inventory[id] ?? 0) > 0 || Object.values(S.world.placements).some(x => x.item === id), toys = ITEMS.filter(i => i.cat === 'Spielzeug' && i.id !== 'garn')
  return <Sheet title="Zusammen spielen" close={close}><p class="soft sm">Spielzeug kaufst du einmal, danach gehört es euch.</p><div class="grid3">{toys.map(t => { const has = owned(t.id) || (t.id === 'ball' && owned('garn')); return <button class="tile mid" disabled={!has && S.total < t.unlock} onClick={() => { if (!has && !spend(t.price, 'buy', { item: t.id, n: 1 })) return; close(); stage.startPlay(t.play as Play) }}><ItemPic id={t.id} />{PLAY_NAMES[t.play as Play]}<span class="soft xs">{has ? (p.plays > 4 && t.play === p.favPlay ? 'Am liebsten' : 'Bereit') : S.total < t.unlock ? `ab ${short(t.unlock)}` : `${nf(t.price)} LP`}</span></button> })}</div></Sheet>
}
function NoteSheet({ close }: { close: () => void }) {
  const [t, s] = useState(''), rest = activeMembers(S.world).filter(m => m.id !== S.me)
  return <Sheet title="Zettel hinterlassen" close={close}><p class="soft sm">Hängt in der Landschaft, bis {rest.length === 1 ? rest[0].name : rest.length ? 'ihn jemand von euch' : 'jemand dazukommt und'} {rest.length === 1 || !rest.length ? 'ihn abnimmt' : 'abnimmt'}.</p><textarea class="f" rows={3} maxLength={200} value={t} onInput={e => s(e.currentTarget.value)} placeholder="Bin gleich zurück" aria-label="Text" /><button class="pill light wide" disabled={!t.trim()} onClick={() => { if (dispatch('note', { text: t.trim() })) { toast('Zettel hängt.'); close() } }}>Aufhängen</button></Sheet>
}
void IT; void allFinds
