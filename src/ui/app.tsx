import { useEffect, useRef, useState } from 'preact/hooks'
import { S, lastProfile, closeWorld, dispatch, openTest, playAs, restore, setEnv, simulate, skipDays, toast } from '../sync/store'
import { sampleWorld } from '../sync/sample'
import { stage } from './stage'
import { useStore, nf, short, dur, PetPic, Sheet, Slider, Over, bgOf } from './kit'
import { I } from './icons'
import { Home } from './home'
import { ActivityPage } from './activity'
import { World } from './world'
import { AdoptSheet, Animals, sample } from './animals'
import { Chat, Family, Journal } from './social'
import { CloudSheet, HealthGuide, Profile } from './profile'
import { InstallSheet, isAndroid, isIOS, standalone } from './install'
import { WorldSheet, worldName } from './worlds'
import { applyUpdate } from '../sync/update'
import { onWalk, walk } from '../sync/zaehler'
import { SPECIES } from '../config/species'
import { SPORT, SPORTS } from '../config/activities'
import { GAME } from '../config/game'
import { activeMembers } from '../engine/sim'
import { lookNew, heroScale, puppet } from '../art/look'
import { Scene } from '../art/scene'
export type View = 'home' | 'activity' | 'world' | 'animals' | 'family' | 'journal' | 'chat' | 'profile' | 'health'
export type Go = (v: View, arg?: string) => void
const MENU: [View, string, string][] = [['home', 'Zuhause', 'home'], ['activity', 'Aktivität', 'activity'], ['world', 'Welt', 'world'], ['animals', 'Tiere', 'paw'], ['family', 'Familie', 'tree'], ['journal', 'Tagebuch', 'book'], ['chat', 'Chat', 'chat'], ['profile', 'Profil', 'user']]

export function App() {
  useStore(); const cv = useRef<HTMLCanvasElement>(null), [view, setV] = useState<View>('home'), [arg, setA] = useState<string | undefined>(), [menu, setMenu] = useState(false), [test, setTest] = useState(false), [worlds, setWorlds] = useState(false), key = useRef(0), [, bump] = useState(0), tick = useRef(() => bump(n => n + 1)).current
  const go: Go = (v, a) => { key.current++; setV(v); setA(a); setMenu(false) }
  const me = S.world.members[S.me], pets = S.world.order, pet = S.settings.pet && S.world.pets[S.settings.pet] ? S.settings.pet : pets[0], playing = S.ready && S.mode !== 'none' && !!me && !me.left && pets.length > 0
  useEffect(() => { if (playing && cv.current) return stage.mount(cv.current) }, [playing])
  useEffect(() => { if (!playing) return; stage.off = false; stage.slow = !['home', 'world'].includes(view); if (view === 'home') stage.setMode({ kind: 'home' }, pet); else if (view !== 'world') stage.setMode({ kind: 'still', habitat: S.world.pets[pet].habitat }, null) }, [playing, view, pet])
  useEffect(() => { if (playing) stage.sync() }); useEffect(() => { if (S.mode === 'none') { setV('home'); setA(undefined); setTest(false) } }, [S.mode])
  useEffect(() => { setV('home'); setA(undefined); setMenu(false) }, [S.worldId])   // andere Welt: zuerst zu ihren Tieren
  if (!S.ready) return <Loader />
  if (S.mode === 'none') return <Welcome />
  if (!me || me.left || !pets.length) return <Start />
  let seen = 0; try { seen = +(localStorage.getItem('lu-chat' + (S.worldId ?? '')) ?? localStorage.getItem('lu-chat') ?? 0) } catch { /* privat */ } const unread = view === 'chat' ? 0 : S.world.chat.filter(c => c.by !== S.me && c.at > seen).length, visiting = view === 'world'
  return <><canvas class="stage" ref={cv} aria-label="Landschaft mit euren Tieren. Tiere lassen sich antippen und streicheln." />{!['home', 'world'].includes(view) && <div class="veil" />}
    <div class={'shell' + (['home', 'world'].includes(view) && stage.bright && !(view === 'world' && !stage.visiting) ? stage.pale ? ' bright pale' : ' bright' : '')}>
      {view === 'home' && pet && <Home go={go} pet={pet} key={'h' + pet} />}{visiting && <World go={go} arg={arg} tick={tick} key={'w' + key.current} />}{view === 'activity' && <ActivityPage go={go} />}{view === 'animals' && <Animals go={go} arg={arg} key={'a' + (arg ?? '')} />}{view === 'family' && <Family go={go} />}{view === 'journal' && <Journal go={go} />}{view === 'chat' && <Chat />}{view === 'profile' && <Profile go={go} />}{view === 'health' && <HealthGuide go={go} />}
      {!['home', 'world'].includes(view) && <div class="fade-top" />}
      <div class="top"><button class="round glass" aria-label="Menü" aria-expanded={menu} onClick={() => setMenu(true)}><I n="menu" />{unread > 0 && <span class="dot" />}</button><span class="brand">little us.</span><button class="pill glass num" aria-label={`Guthaben ${nf(S.balance)} Life Points`} onClick={() => go('activity')}>{short(S.balance)}<span class="soft">LP</span></button></div>
      {S.mode === 'test' && <button class="testtag glass" onClick={() => setTest(true)}>Testwelt</button>}
      <nav class="nav glass">{MENU.slice(0, 4).map(([v, l, i]) => <button class={view === v ? 'on' : ''} aria-current={view === v ? 'page' : undefined} onClick={() => go(v)}><I n={i} />{l}</button>)}<button class={view === 'chat' ? 'on' : ''} aria-current={view === 'chat' ? 'page' : undefined} onClick={() => go('chat')}><I n="chat" />Chat{unread > 0 && <span class="dot" />}</button></nav>
      {menu && <><div class="scrim" onClick={() => setMenu(false)} /><div class="menu" role="dialog" aria-label="Menü"><div class="row sp" style={{ marginBottom: 18 }}><span class="brand" style={{  }}>little us.</span><button class="round" aria-label="Menü schließen" onClick={() => setMenu(false)}><I n="close" /></button></div>{MENU.map(([v, l, i]) => <button class={'m' + (view === v ? ' on' : '')} onClick={() => go(v)}><I n={i} />{l}{v === 'chat' && unread > 0 && <span class="badge">{unread}</span>}{v === 'animals' && <span class="badge">{pets.length}</span>}</button>)}{S.worlds.length > 1 && <button class="m" onClick={() => { setMenu(false); setWorlds(true) }}><I n="sync" />Welt wechseln</button>}<p class="xs" style={{ marginTop: 'auto', padding: '14px' }}>{S.worlds.length > 1 && <>{worldName(S.worlds.find(w => w.id === S.worldId) ?? S.worlds[0])}<br /></>}{S.mode === 'test' ? 'Testwelt auf diesem Gerät. Aktivität ist simuliert.' : !S.online ? 'Offline. Alles wird später synchronisiert.' : S.live ? 'Live verbunden' : 'Verbindet …'}</p></div></>}
      {test && <TestPanel close={() => setTest(false)} />}{worlds && <WorldSheet close={() => setWorlds(false)} />}<WalkTag go={go} on={view !== 'health'} /><Toasts />
    </div></>
}
export const Loader = ({ text }: { text?: string }) => <div class="loader" role="status"><p class="serif">little us.</p><i /><span>{text ?? 'Einen Moment'}</span></div>
/** Läuft das Mitzählen, bleibt es überall sichtbar */
function WalkTag({ go, on }: { go: Go; on: boolean }) { const [, f] = useState(0); useEffect(() => onWalk(() => f(n => n + 1)), []); return walk.on && on ? <button class="testtag glass num" style={{ top: S.mode === 'test' ? 'calc(var(--st) + 100px)' : undefined }} onClick={() => go('health')}>{nf(walk.steps)} Schritte</button> : null }
const Toasts = () => <Over><div class="toasts" role="status">{S.update && <button class="toast" onClick={applyUpdate}>Neue Version bereit. Tippen zum Laden.</button>}{S.toasts.map(t => <div class="toast" key={t.id}>{t.text}</div>)}</div></Over>

/** Titelbild: gemalte Szene mit drei Tieren, unabhängig vom Spielstand */
function Poster() {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const el = ref.current!, dpr = Math.min(2, devicePixelRatio || 1); let raf = 0, last = 0, sc: Scene | null = null, H = 0, oy = 0; const still = matchMedia('(prefers-reduced-motion: reduce)').matches
    const cast: [string, number, number, number, 1 | -1, string | null][] = [['fuchs', 398, 640, .74, 1, null], ['hund', 545, 668, .98, 1, 'tuch'], ['katze', 690, 645, .72, -1, null], ['igel', 640, 742, .62, -1, null], ['ente', 455, 752, .58, 1, null]]
    const size = () => { const r = el.getBoundingClientRect(); if (!r.width) return; el.width = r.width * dpr; el.height = r.height * dpr; const k = Math.max(r.height / 900, r.width / 1100); H = 900 * k; oy = (r.height - H) * .62; sc = new Scene('wiese', { hour: 18.2, season: 'sommer', weather: 'klar' }, r.width, H, dpr) }
    const ro = new ResizeObserver(size); ro.observe(el); size()
    const loop = (ms: number) => { raf = requestAnimationFrame(loop); if (!sc || ms - last < (still ? 1000 : 28)) return; last = ms; const c = el.getContext('2d')!, k = sc.k, t = still ? 2 : ms / 1000, cam = (1100 - sc.vis) / 2; c.setTransform(dpr, 0, 0, dpr, 0, 0); c.translate(0, oy); sc.back(c, t, cam); for (const [id, x, y, z, dir, wear] of cast) { const f = sample(id); if (id === 'hund') { f.genes.coat = 1; f.genes.mark = .8 } if (id === 'katze') { f.genes.pattern = 'streifen' } const l = lookNew(f), s = heroScale(l) * z, p = puppet(l, wear, s * k * dpr); c.save(); c.globalAlpha = .2; c.fillStyle = '#1d2119'; c.beginPath(); c.ellipse((x - cam) * k, y * k, p.rig.w * s * .8 * k, 8 * s * k, 0, 0, 7); c.fill(); c.restore(); p.draw(c, (x - cam) * k, y * k, s * k, { t: t + x, anim: Math.sin(t * .4 + x) > .93 ? 'love' : 'idle', dir }) } sc.front(c, t, cam) }
    raf = requestAnimationFrame(loop); return () => { cancelAnimationFrame(raf); ro.disconnect() }
  }, [])
  return <canvas class="stage" ref={ref} role="img" aria-label="Eine Blumenwiese mit Hund, Fuchs, Katze, Igel und Ente" />
}
function Welcome() {
  const [s, open] = useState<null | 'cloud' | 'test' | 'install'>(null), [a, setA] = useState(''), [b, setB] = useState(''), [busy, setBusy] = useState(false), names = (): [string, string] => [a.trim() || 'Lea', b.trim() || 'Jonas']
  const start = async (full: boolean) => { setBusy(true); open(null); await new Promise(r => setTimeout(r, 30)); const n = names(); await openTest(); if (full) await restore(sampleWorld(n)).catch(e => toast((e as Error).message)); else { dispatch('join', { name: n[0], goal: GAME.defaultGoal, tint: '' }); if (b.trim()) { playAs('b'); dispatch('join', { name: n[1], goal: GAME.defaultGoal, tint: '' }); playAs('a') } } }
  return <><Poster /><div class="shell"><div class="home-head" style={{ top: 'calc(var(--st) + 44px)', textAlign: 'center' }}><h1 class="serif wordmark">little us.</h1><p style={{ marginTop: 10 }}>Ein Tier, das mit euren Schritten wächst.</p></div>
    <div class="on-foot glass"><button class="pill light wide" onClick={() => open('cloud')}>Starten</button><button class="pill line wide" onClick={() => open('test')}>Testwelt ausprobieren</button>{!standalone() && (isIOS() || isAndroid()) && <button class="link sm" style={{ textAlign: 'center' }} onClick={() => open('install')}>{isAndroid() ? 'Auf Android installieren' : 'Auf dem iPhone installieren'}</button>}</div>
    {busy && <Loader text="Eure Beispielwelt wird gemalt" />}{s === 'cloud' && <CloudSheet close={() => open(null)} />}{s === 'install' && <InstallSheet close={() => open(null)} />}
    {s === 'test' && <Sheet title="Testwelt" close={() => open(null)}><p>Hier simulierst du Bewegung und spielst alle Personen selbst. Nichts davon gelangt je in eine echte Welt.</p><div class="grid2"><label class="fl">Du<input class="f" maxLength={24} value={a} onInput={e => setA(e.currentTarget.value)} placeholder="Lea" /></label><label class="fl">Zweite Person<input class="f" maxLength={24} value={b} onInput={e => setB(e.currentTarget.value)} placeholder="Jonas" /></label></div><button class="pill light wide" disabled={busy} onClick={() => void start(true)}>{busy ? 'Wird gemalt …' : 'Beispielwelt mit 14 Monaten Geschichte'}</button><button class="pill line wide" disabled={busy} onClick={() => void start(false)}>{b.trim() ? 'Bei null beginnen' : 'Allein bei null beginnen'}</button></Sheet>}<Toasts /></div></>
}
function Start() {
  const me = S.world.members[S.me]?.left ? undefined : S.world.members[S.me], n = activeMembers(S.world).length, other = S.worlds.length > 1 && <button class="link sm" onClick={() => setWorlds(true)}>Andere Welt öffnen</button>, [name, setN] = useState(lastProfile()?.name ?? ''), [goal, setG] = useState<number>(lastProfile()?.goal ?? GAME.defaultGoal), [worlds, setWorlds] = useState(false), [pick, setPick] = useState<string | null>(null), wait = S.mode === 'cloud' && !S.lastSync
  return <><Poster /><div class="veil" /><div class="shell">{wait ? <div class="on-foot glass"><p>{S.online && !S.syncError ? 'Eure Welt wird geladen …' : 'Gerade keine Verbindung. Sobald du online bist, geht es weiter.'}</p>{S.syncError && <p class="soft sm">{S.syncError}</p>}<button class="link sm" onClick={() => void closeWorld()}>Zurück</button></div>
    : !me ? <div class="on-foot glass"><h1 class="h1">Wer bist du?</h1><label class="fl">Name<input class="f" maxLength={24} value={name} onInput={e => setN(e.currentTarget.value)} autocomplete="given-name" /></label><label class="fl"><span class="row sp"><span>Dein Tagesziel</span><span class="num" style={{ color: 'var(--text)' }}>{nf(goal)} Life Points</span></span><Slider min={GAME.goalRange[0]} max={GAME.goalRange[1]} step={500} value={goal} set={setG} label="Tagesziel" /></label><p class="soft sm">1 Schritt ist 1 Life Point. Radfahren, Krafttraining und alles andere zählt nach Dauer. Du kannst das Ziel jederzeit ändern.</p><button class="pill light wide" disabled={!name.trim()} onClick={() => dispatch('join', { name: name.trim(), goal, tint: '' })}>Weiter</button>{other}</div>
      : <div class="page" style={{ paddingTop: 'calc(var(--st) + 26px)' }}><h1 class="h1">{n > 1 ? 'Wer zieht bei euch ein?' : 'Wer zieht bei dir ein?'}</h1><p style={{ padding: '0 8px 6px' }}>{n > 1 ? 'Das erste Tier gehört euch zusammen. Alle weiteren Arten lernt ihr mit der Zeit kennen.' : 'Das erste Tier ist ein Geschenk. Alle weiteren Arten lernst du mit der Zeit kennen.'} {other}</p><div class="grid2">{SPECIES.map(s => <button class="card glass" onClick={() => setPick(s.id)}><PetPic look={lookNew(sample(s.id))} bg={bgOf(s.id)} label={s.name} /><span class="cap"><span class="h2">{s.name}</span><span class="soft xs">{s.blurb}</span></span></button>)}</div></div>}
    {pick && <AdoptSheet species={pick} first close={() => setPick(null)} done={() => setPick(null)} />}{worlds && <WorldSheet close={() => setWorlds(false)} />}<Toasts /></div></>
}
function TestPanel({ close }: { close: () => void }) {
  const [both, setB] = useState(true), [sport, setS] = useState('rad'), ms = activeMembers(S.world), u = both ? ms.map(m => m.id) : [S.me], opt = <T extends string>(l: string, cur: T | undefined, xs: [T | undefined, string][], f: (v: T | undefined) => void) => <div class="stack" style={{ gap: 6 }}><span class="soft sm">{l}</span><div class="glass seg scrollx">{xs.map(([v, n]) => <button class={cur === v ? 'on' : ''} onClick={() => f(v)}>{n}</button>)}</div></div>
  return <Sheet title="Testwelt" close={close}><p class="soft sm">Simulierte Aktivität. Sie bleibt auf diesem Gerät und kann nicht in eine echte Welt übernommen werden.</p>
    <div class="stack" style={{ gap: 6 }}><span class="soft sm">Du spielst gerade</span><div class="glass seg">{ms.map(m => <button class={m.id === S.me ? 'on' : ''} aria-pressed={m.id === S.me} onClick={() => playAs(m.id)}>{m.name}</button>)}</div></div>
    {ms.length > 1 && <div class="stack" style={{ gap: 6 }}><span class="soft sm">Bewegung für</span><div class="glass seg"><button class={both ? 'on' : ''} onClick={() => setB(true)}>{ms.length < 3 ? 'Beide' : 'Alle'}</button><button class={!both ? 'on' : ''} onClick={() => setB(false)}>Nur {S.world.members[S.me].name}</button></div></div>}
    <div class="grid4">{[1000, 10_000, 100_000, 1_000_000].map(n => <button class="pill line" style={{ padding: 0, justifyContent: 'center' }} onClick={() => { simulate(u, { steps: n }); toast(`${nf(n * u.length)} Schritte simuliert.`) }}>+{n >= 1e6 ? '1 Mio.' : n >= 1000 ? `${n / 1000} Tsd.` : n}</button>)}</div>
    <div class="row"><select class="f grow" value={sport} onChange={e => setS(e.currentTarget.value)} aria-label="Sportart">{SPORTS.map(s => <option value={s.id}>{s.name}</option>)}</select><button class="pill light" onClick={() => { simulate(u, { sport, mins: 45, dist: SPORT[sport].perKm ? Math.round(45 * SPORT[sport].perMin / SPORT[sport].perKm! * 1000) : undefined }); toast(`${SPORT[sport].name}, ${dur(45)}, simuliert.`) }}>45 Min.</button></div>
    <div class="grid2"><button class="pill line" style={{ justifyContent: 'center' }} onClick={() => { skipDays(7, 1); toast('Eine aktive Woche vergangen.') }}>Aktive Woche</button><button class="pill line" style={{ justifyContent: 'center' }} onClick={() => { skipDays(7, 0); toast('Eine Woche ohne Bewegung vergangen.') }}>Ruhige Woche</button></div>
    {opt('Tageszeit', S.env.hour == null ? undefined : String(S.env.hour), [[undefined, 'Jetzt'], ['7', 'Morgen'], ['12', 'Mittag'], ['19', 'Abend'], ['23', 'Nacht']], v => setEnv({ hour: v == null ? undefined : +v }))}
    {opt('Jahreszeit', S.env.season, [[undefined, 'Jetzt'], ['fruehling', 'Frühling'], ['sommer', 'Sommer'], ['herbst', 'Herbst'], ['winter', 'Winter']], v => setEnv({ season: v }))}
    {opt('Wetter', S.env.weather, [[undefined, 'Jetzt'], ['klar', 'Klar'], ['wolken', 'Wolken'], ['regen', 'Regen'], ['schnee', 'Schnee'], ['wind', 'Wind']], v => setEnv({ weather: v }))}
    <button class="link sm" onClick={() => void closeWorld()}>Zum Startbildschirm</button></Sheet>
}
