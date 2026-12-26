import { options, render } from 'preact'
import './ui/style.css'
import { App } from './ui/app'
import { Arrival } from './ui/arrival'
import { listenInstall, standalone } from './ui/install'
listenInstall()
import { boot } from './sync/store'
import { watchUpdates } from './sync/update'
import './sync/zaehler'
// Preact 11 ergänzt bei Zahlen in style kein „px“ mehr
const plain = /^(opacity|zIndex|flex|flexGrow|flexShrink|fontWeight|lineHeight|order|aspectRatio)$/, prev = options.vnode
options.vnode = v => { const st = (v.props as { style?: Record<string, unknown> } | null)?.style; if (typeof v.type === 'string' && st && typeof st === 'object') { const o: Record<string, unknown> = {}; for (const k in st) o[k] = typeof st[k] === 'number' && st[k] !== 0 && !plain.test(k) ? st[k] + 'px' : st[k]; (v.props as unknown as { style: unknown }).style = o } prev?.(v) }
// Installiert auf dem iPhone meldet iOS die Höhe ohne Statusleiste, obwohl die App dahinter beginnt. Dann gilt die volle Bildschirmhöhe.
const fit = () => { const r = document.documentElement, p = document.createElement('i'); p.style.cssText = 'position:absolute;visibility:hidden;height:env(safe-area-inset-top,0px)'; r.append(p); const st = p.offsetHeight; p.remove(); const miss = screen.height - innerHeight; if (standalone() && innerHeight > innerWidth && st > 0 && miss > 0 && miss <= st + 2) r.style.setProperty('--h', screen.height + 'px'); else if (innerWidth > innerHeight || miss <= 0) r.style.removeProperty('--h') }
fit(); addEventListener('resize', fit); addEventListener('pageshow', fit); setTimeout(fit, 400)
addEventListener('focusout', () => setTimeout(() => { if (scrollY || scrollX) scrollTo(0, 0) }, 60))
document.addEventListener('touchstart', () => {}, { passive: true })                  // iOS zeigt :active nur mit einem Zuhörer
render(<><App /><Arrival /></>, document.getElementById('app')!)
void boot()
if (import.meta.env.PROD && import.meta.env.MODE !== 'demo') watchUpdates()
