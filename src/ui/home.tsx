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
import { ItemPic, PetFace, Sheet, Ticks, ago, nf, petName, short, who } from './kit'
import { I } from './icons'
import type { Go } from './app'

const CARE: Record<string, string> = { feed: 'Gefüttert', play: 'Gespielt', care: 'Gepflegt', rest: 'Schlafen gelegt', pet: 'Gestreichelt' }
export function Home({ go, pet }: { go: Go; pet: string }) {
  const [sheet, open] = useState<null | 'feed' | 'play' | 'note'>(null), [, redraw] = useReducer((n: number) => n + 1, 0)
  useEffect(() => { stage.onTool = () => redraw(0); return () => { stage.onTool = () => {}; stage.cancel() } }, [])
  const acts = useRef<HTMLDivElement>(null), wide = S.settings.panel ?? innerHeight > 760, y0 = useRef(0), fold = (v: boolean) => saveSettings({ panel: v })
  useLayoutEffect(() => { const f = () => { const r = acts.current?.getBoundingClientRect(), n = document.querySelector('.nav')?.getBoundingClientRect(); stage.heroPx = stage.tool ? (n?.top ?? innerHeight - 80) - 46 : (r?.top ?? innerHeight * .6) - 6; const a = stage.hero(); if (a && !a.busy) a.ty = a.y = stage.heroY }; f(); addEventListener('resize', f); return () => removeEventListener('resize', f) }, [pet, wide, !!stage.tool])
  const w = S.world, p = w.pets[pet]; if (!p) return null
  const g = growth(p, S.total), h = health(w, p, S.activity, S.now), e = energy(w, p, h, S.now), nx = nextMilestone(S.total), today = dayTotal(w, S.activity, dayKey(S.now)), o = expectingOf(w, p.id), ges = o ? gestation(w, p.id, S.total) : 0
  const last = (Object.entries(p.last) as [string, { by: string; at: number }][]).filter(([k]) => k !== 'pet').sort((a, b) => b[1].at - a[1].at).slice(0, 2), notes = w.notes.filter(n => !n.read && n.by !== S.me), t = stage.tool, lw = lastWorkout(S.activity, activeMembers(w).map(m => m.id), S.now), baby = g.stage === 0
  return <>
    <div class="home-head" style={{ display: stage.tool ? 'none' : undefined }}>
      <button style={{ pointerEvents: 'auto', textAlign: 'left' }} onClick={() => go('animals', p.id)}><h1 class="big serif">{petName(p)}</h1></button>
      <p style={{ marginTop: 5 }}>{GAME.stages[g.stage].name}, {ageText(p.bornAt, S.now)}</p>
      <p class="sm" style={{ marginTop: 2 }}>{h.name}{e < .35 ? ', braucht gerade Ruhe' : ''}</p>
      {!t && lw && g.stage > 0 && <p class="sm" style={{ marginTop: 8, maxWidth: 240 }}>{SPORT[lw.sport].name} von {who(lw.user)}: {petName(p)} {SPORT[lw.sport].verb}.</p>}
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
          <button style={{ textAlign: 'left' }} onClick={() => go('activity')}><span class="soft xs">Heute gemeinsam</span><p class="fig serif num">{nf(today)}</p><span class="soft xs">Life Points</span></button>
          <div><span class="soft xs">Meilenstein</span><p class="fig serif num">{nx ? short(nx.at) : 'alle'}</p><span class="soft xs">{nx ? `noch ${short(nx.at - S.total)}` : 'erreicht'}</span></div>
          <div><span class="soft xs">Zuletzt</span>{last.length ? <><p class="fig serif">{CARE[last[0][0]]}</p><span class="soft xs">von {who(last[0][1].by)}, {ago(last[0][1].at, S.now)}</span></> : <p class="sm">Noch nichts</p>}</div>
        </div>
      </div>}</div>
    </div>}
    {sheet === 'feed' && <Feed pet={pet} close={() => open(null)} />}
    {sheet === 'play' && <PlaySheet pet={pet} close={() => open(null)} />}
    {sheet === 'note' && <NoteSheet close={() => open(null)} />}
  </>
}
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
  const [t, s] = useState(''), other = activeMembers(S.world).find(m => m.id !== S.me)
  return <Sheet title="Zettel hinterlassen" close={close}><p class="soft sm">Hängt in der Landschaft, bis {other?.name ?? 'dein Lieblingsmensch'} ihn abnimmt.</p><textarea class="f" rows={3} maxLength={200} value={t} onInput={e => s(e.currentTarget.value)} placeholder="Bin gleich zurück" aria-label="Text" /><button class="pill light wide" disabled={!t.trim()} onClick={() => { if (dispatch('note', { text: t.trim() })) { toast('Zettel hängt.'); close() } }}>Aufhängen</button></Sheet>
}
void IT
