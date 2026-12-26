/** Installieren auf iPhone und Android */
import { useEffect, useState } from 'preact/hooks'
import { isNative } from '../sync/zaehler'
import { Sheet } from './kit'
export const isIOS = () => /iPhone|iPad|iPod/.test(navigator.userAgent)
export const isAndroid = () => /Android/.test(navigator.userAgent)
export const standalone = () => isNative || matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true
type Prompt = Event & { prompt(): Promise<unknown> }
let ask: Prompt | null = null; const subs = new Set<() => void>()
export const listenInstall = () => { addEventListener('beforeinstallprompt', e => { e.preventDefault(); ask = e as Prompt; subs.forEach(f => f()) }); addEventListener('appinstalled', () => { ask = null; subs.forEach(f => f()) }) }
export const APK = './little-us.apk'
export function InstallSheet({ close }: { close: () => void }) {
  const [, f] = useState(0); useEffect(() => { const g = () => f(n => n + 1); subs.add(g); return () => { subs.delete(g) } }, [])
  if (isAndroid()) return <Sheet title="Auf Android installieren" close={close}><h2 class="h2">Als App, mit Schritten</h2><ol class="steps"><li><p>Lade die App-Datei.</p><a class="pill light wide" style={{ textDecoration: 'none' }} href={APK} download="little-us.apk">App laden</a></li><li><p>Öffne die Datei. Android fragt, ob dein Browser Apps installieren darf. Erlaube es und tippe auf <b>Installieren</b>.</p><p class="soft sm">Auf Samsung kann <b>Automatische Sperre</b> (Auto Blocker) das verhindern. Du findest sie in den Einstellungen unter Sicherheit und Datenschutz. Schalte sie danach wieder ein.</p></li><li><p>Öffne little us., melde dich an und verbinde deine Schritte im <b>Profil</b> unter <b>Bewegung</b>.</p></li></ol>
    <h2 class="h2">Oder nur als Symbol</h2><p class="soft sm">Ohne Datei, dafür ohne automatische Schritte.</p>{ask ? <button class="pill line wide" onClick={() => void ask?.prompt()}>Zum Startbildschirm hinzufügen</button> : <p class="sm">Öffne im Browser das Menü und wähle <b>Zum Startbildschirm hinzufügen</b> oder <b>App installieren</b>.</p>}</Sheet>
  return <Sheet title="Auf dem iPhone installieren" close={close}><ol class="steps"><li><p>Öffne diese Seite in <b>Safari</b>.</p></li><li><p>Tippe auf <b>Teilen</b> (Quadrat mit Pfeil nach oben). Je nach iOS liegt es hinter den drei Punkten.</p></li><li><p>Wähle <b>Zum Home-Bildschirm</b>. Lass „Als Web-App öffnen“ eingeschaltet und tippe auf <b>Hinzufügen</b>.</p></li><li><p>Öffne little us. ab jetzt über das neue Symbol und melde dich dort an. Die installierte App hat einen eigenen Speicher, getrennt von Safari.</p></li></ol></Sheet>
}
