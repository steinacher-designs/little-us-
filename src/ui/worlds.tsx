/** Mehrere Welten: wechseln, neu anlegen, mit Code dazukommen, verlassen */
import { useEffect, useState } from 'preact/hooks'
import { S, joinWorld, leaveWorld, loadWorlds, newWorld, switchWorld } from '../sync/store'
import type { WorldInfo } from '../sync/remote'
import { activeMembers } from '../engine/sim'
import { Sheet } from './kit'
import { I } from './icons'
const and = (n: string[]) => n.join(', ').replace(/, ([^,]*)$/, ' und $1')
export const worldName = (w: WorldInfo) => { const o = w.id === S.worldId && S.world.members[S.me] ? activeMembers(S.world).filter(m => m.id !== S.me).map(m => m.name) : w.names; return o.length ? `Mit ${and(o)}` : 'Nur du' }
export const explain = (e: unknown) => { const m = (e as Error).message ?? String(e); return /WELT_VOLL/.test(m) ? 'Diese Welt ist schon voll. Es passen sechs Personen hinein.' : /ZU_VIELE_WELTEN/.test(m) ? 'Mehr als acht Welten gehen nicht.' : /ZU_VIELE_CODES/.test(m) ? 'Es sind schon zehn Codes offen. Nimm einen davon oder warte, bis sie ablaufen.' : /ZU_VIELE/.test(m) ? 'Zu viele Versuche. Bitte in einer Stunde noch einmal.' : /fetch|network|load failed/i.test(m) ? 'Gerade keine Verbindung.' : m }
export function WorldSheet({ close }: { close: () => void }) {
  const [code, setC] = useState(''), [b, setB] = useState(false), [err, setE] = useState(''), run = async (f: () => Promise<void>) => { setB(true); setE(''); try { await f(); close() } catch (e) { setE(explain(e)) } setB(false) }
  useEffect(() => { void loadWorlds().catch(() => {}) }, [])
  return <Sheet title="Deine Welten" close={close}><p class="soft sm">Jede Welt hat eigene Tiere und eigene Leute. Deine Schritte zählen in allen.</p>
    <div class="list">{S.worlds.map(w => <button aria-current={w.id === S.worldId ? 'true' : undefined} disabled={b} onClick={() => w.id === S.worldId ? close() : void run(() => switchWorld(w.id))}><I n="world" /><span class="grow">{worldName(w)}</span>{w.id === S.worldId ? <span class="soft sm">offen</span> : <I n="next" s={16} />}</button>)}</div>
    <button class="pill light wide" disabled={b} onClick={() => void run(newWorld)}>Neue Welt anlegen</button>
    <label class="fl">Einladungscode<input class="f" value={code} onInput={e => setC(e.currentTarget.value)} autocapitalize="characters" autocomplete="off" placeholder="ABCDE-FGHJK" /></label><button class="pill line wide" disabled={b || code.replace(/\W/g, '').length < 10} onClick={() => void run(() => joinWorld(code))}>Mit Code dazukommen</button>
    <p class="soft xs">Wer mit dir in einer Welt ist, sieht deine Schritte und Trainings.</p>{err && <p class="sm" role="alert">{err}</p>}</Sheet>
}
export function LeaveSheet({ close }: { close: () => void }) {
  const [t, s] = useState(''), [b, setB] = useState(false), [err, setE] = useState(''), alone = activeMembers(S.world).length < 2
  return <Sheet title="Welt verlassen" close={close}><p>{alone ? 'Außer dir ist niemand in dieser Welt. Wenn du sie verlässt, werden sie und alle ihre Tiere endgültig gelöscht.' : 'Die Tiere bleiben bei den anderen und behalten alles, was du erlaufen hast. Deine Nachrichten und Erinnerungen in dieser Welt werden gelöscht.'} Dein Konto und deine anderen Welten bleiben.</p><label class="fl">Zum Bestätigen „verlassen“ eintippen<input class="f" value={t} autocapitalize="off" onInput={e => s(e.currentTarget.value)} /></label><button class="pill terra wide" disabled={t.trim().toLowerCase() !== 'verlassen' || b} onClick={async () => { setB(true); setE(''); try { await leaveWorld(); close() } catch (e) { setE(explain(e)); setB(false) } }}>Welt verlassen</button>{err && <p class="sm" role="alert">{err}</p>}</Sheet>
}
