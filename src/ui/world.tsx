import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks'
import { S, dispatch, saveSettings, spend, toast } from '../sync/store'
import { stage } from './stage'
import { HAB, HABITATS } from '../config/habitats'
import { IT, ITEMS, PLACEABLE, type Cat } from '../config/items'
import { SP } from '../config/species'
import { uid } from '../engine/rng'
import { TreeSheet } from './tree'
import { pileToast } from './home'
import { WorldMap } from './worldmap'
import { ItemPic, PetFace, Sheet, nf, petName, short } from './kit'
import { I } from './icons'
import type { Go } from './app'

export function World({ go, arg, tick }: { go: Go; arg?: string; tick: () => void }) {
  const [hab, setHab] = useState<string | null>(null), [edit, setEdit] = useState(false), [shop, setShop] = useState<Cat | null>(arg?.startsWith('shop:') ? arg.slice(5) as Cat : null), [sel, setSel] = useState<string | null>(null), [tap, setTap] = useState<string | null>(null), [drag, setDrag] = useState(false), [small, setSmall] = useState(false), [tr, setTr] = useState(false), foot = useRef<HTMLDivElement>(null)
  useEffect(() => { stage.onSelect = setSel; stage.onPet = setTap; stage.onDrag = setDrag; stage.onTree = () => setTr(true); stage.onPile = pileToast; stage.onGuest = () => { const g = stage.guest; if (g) toast(`Zu Besuch: ${SP[g.species].name}. Bleibt bis heute Abend.`) }; return () => { stage.onTree = stage.onGuest = () => {}; stage.onPile = () => {}; stage.onSelect = () => {}; stage.onDrag = () => {}; stage.onPet = () => {} } }, [])
  useEffect(() => { stage.setMode(hab ? { kind: 'visit', habitat: hab, edit } : { kind: 'still', habitat: S.world.pets[S.settings.pet ?? '']?.habitat ?? 'wiese' }, null); stage.off = !hab; tick(); setSel(null); setTap(null); return () => { stage.off = false } }, [hab, edit])
  useLayoutEffect(() => { if (hab && !drag) { const r = foot.current?.getBoundingClientRect(); if (r) stage.heroPx = r.top - 10 } })
  const open = HABITATS.filter(h => S.world.habitats[h.id]), i = open.findIndex(h => h.id === hab), inv = ITEMS.filter(x => PLACEABLE.includes(x.cat) && (S.world.inventory[x.id] ?? 0) > 0), pl = sel ? S.world.placements[sel] : null, tp = tap ? S.world.pets[tap] : null
  if (hab) return <>
    <div class="home-head" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'start' }}><div><h1 class="h1">{HAB[hab].name}</h1><p class="sm">{edit ? 'Antippen, dann ziehen' : HAB[hab].blurb}</p></div><button class="pill glass" style={{ pointerEvents: 'auto' }} onClick={() => setEdit(!edit)}><I n={edit ? 'check' : 'edit'} s={16} />{edit ? 'Fertig' : 'Gestalten'}</button></div>
    <div class={'home-foot' + (drag ? ' away' : '')} ref={foot}>{edit ? <div class="glass panel stack">
      {pl ? <><p class="sm">{IT[pl.item].name}: mit dem Finger verschieben</p><div class="row g6 trio"><button class="pill line" onClick={() => dispatch('move', { id: sel!, x: pl.x, y: pl.y, flip: !pl.flip })}><I n="flip" s={16} />Drehen</button><button class="pill line" onClick={() => { dispatch('unplace', { id: sel! }); setSel(null); stage.sel = null }}><I n="bin" s={16} />Einpacken</button><button class="pill light" onClick={() => { setSel(null); stage.sel = null }}><I n="check" s={16} />Passt</button></div></>
        : <><div class="row sp"><button class="row g6" aria-expanded={!small} onClick={() => setSmall(!small)} style={{ minHeight: 44 }}><I n={small ? 'up' : 'down'} s={17} /><span class="h2">Vorrat</span></button><button class="pill light" onClick={() => setShop('Pflanzen')}><I n="shop" s={16} />Laden</button></div>{small ? null : inv.length ? <div class="faces">{inv.map(x => <button class="tile mid" style={{ width: 94, flex: 'none' }} onClick={() => { const id = uid(); if (dispatch('place', { id, item: x.id, habitat: hab, x: Math.round(stage.cam + stage.vis / 2 + (Math.random() - .5) * 80), y: Math.round(Math.min(800, Math.max(600, ((foot.current?.getBoundingClientRect().top ?? 500) - 40 - stage.oyT) / stage.k))), flip: false })) { stage.sel = id; setSel(id) } }}><ItemPic id={x.id} h={42} />{x.name}<span class="soft xs">{S.world.inventory[x.id]}</span></button>)}</div> : <p class="soft sm">Noch nichts zum Aufstellen. Im Laden gibt es Pflanzen, Möbel und Häuser.</p>}</>}
    </div> : tp ? <div class="glass panel row"><span class="face"><PetFace p={tp} /></span><span class="grow"><p class="h2">{petName(tp)}</p><span class="soft sm">{SP[tp.species].name}</span></span><button class="pill light" onClick={() => { saveSettings({ pet: tp.id }); go('home') }}>Besuchen</button></div>
      : <div class="glass panel row sp"><button class="round" aria-label="Vorheriges Gebiet" disabled={i <= 0} onClick={() => setHab(open[i - 1].id)}><I n="back" /></button><button class="pill line" onClick={() => setHab(null)}>Zur Karte</button><button class="round" aria-label="Nächstes Gebiet" disabled={i >= open.length - 1} onClick={() => setHab(open[i + 1].id)}><I n="next" /></button></div>}</div>
    {tr && <TreeSheet close={() => setTr(false)} />}{shop && <Shop cat={shop} close={() => setShop(null)} />}</>
  return <><WorldMap visit={h => { setEdit(false); setHab(h) }} unlock={id => spend(HAB[id].price, 'habitat', { id, total: S.total })} toPet={id => { saveSettings({ pet: id }); go('home') }} tree={() => setTr(true)} />{tr && <TreeSheet close={() => setTr(false)} />}
    <button class="shopbtn pill glass" onClick={() => setShop('Pflanzen')}><I n="shop" s={18} />Laden</button>
    {shop && <Shop cat={shop} close={() => setShop(null)} />}</>
}
export function UnlockSheet({ id, close, done }: { id: string; close: () => void; done: () => void }) {
  const h = HAB[id], ok = S.total >= h.unlock, who = Object.values(SP).filter(s => s.habitats.includes(id)).map(s => s.name)
  return <Sheet title={h.name} close={close}><p>{h.blurb}</p><p class="soft sm">Hier fühlen sich wohl: {who.slice(0, 9).join(', ')}{who.length > 9 ? ' und mehr' : ''}.</p>{ok ? <button class="pill light wide" onClick={() => { if (spend(h.price, 'habitat', { id, total: S.total })) done() }}>Für {nf(h.price)} Life Points entdecken</button> : <p class="sm">Erreichbar ab {short(h.unlock)} gemeinsam gesammelten Life Points. Es fehlen noch {short(h.unlock - S.total)}.</p>}</Sheet>
}
export function Shop({ cat: c0, close }: { cat: Cat; close: () => void }) {
  const [cat, set] = useState<Cat>(c0), cats: Cat[] = ['Pflanzen', 'Möbel', 'Gebäude', 'Spielzeug', 'Landschaft', 'Accessoires', 'Futter']
  return <Sheet title="Laden" close={close}><p class="soft sm num">Guthaben: {nf(S.balance)} Life Points</p><div class="glass seg scrollx">{cats.map(k => <button class={k === cat ? 'on' : ''} aria-pressed={k === cat} onClick={() => set(k)}>{k}</button>)}</div>
    <div class="grid3">{ITEMS.filter(i => i.cat === cat).map(i => { const ok = S.total >= i.unlock, n = S.world.inventory[i.id] ?? 0; return <button key={i.id} class="tile mid" disabled={!ok} onClick={() => spend(i.price, 'buy', { item: i.id, n: 1 })} aria-label={`${i.name} kaufen für ${i.price} Life Points`}><ItemPic id={i.id} />{i.name}<span class="soft xs num">{ok ? `${nf(i.price)} LP` : `ab ${short(i.unlock)}`}</span>{n > 0 && <span class="xs">{n} im Vorrat</span>}</button> })}</div></Sheet>
}
