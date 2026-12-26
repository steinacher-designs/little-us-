/** Neue Versionen: Der Service Worker lädt sie im Hintergrund, die App meldet sie und lädt auf Wunsch neu. */
import { announceUpdate } from './store'
declare const __VERSION__: string, __BUILT__: string
export const VERSION = __VERSION__, BUILT = __BUILT__
let reg: ServiceWorkerRegistration | null = null, checked = 0
export function watchUpdates() {
  if (!('serviceWorker' in navigator)) return
  let had = !!navigator.serviceWorker.controller
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (had) announceUpdate(); had = true })
  navigator.serviceWorker.register('./sw.js', { scope: './' }).then(r => { reg = r }, () => {})
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && Date.now() - checked > 6e5) { checked = Date.now(); void reg?.update().catch(() => {}) } })
}
export const canUpdate = () => 'serviceWorker' in navigator && !!reg
/** true = neue Version ist geladen und wartet auf den Neustart */
export async function checkUpdate(): Promise<boolean> {
  if (!reg) return false; checked = Date.now(); await reg.update(); const w = reg.installing ?? reg.waiting; if (!w) return false
  if (w.state === 'activated') return true
  return new Promise((ok, no) => { const t = setTimeout(() => no(new Error('Zeit abgelaufen')), 45_000); w.addEventListener('statechange', () => { if (w.state === 'activated') { clearTimeout(t); ok(true) } else if (w.state === 'redundant') { clearTimeout(t); no(new Error('Laden fehlgeschlagen')) } }) })
}
export const applyUpdate = () => location.reload()
