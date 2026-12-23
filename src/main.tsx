import { options, render } from 'preact'
import './ui/style.css'
import { App } from './ui/app'
import { Arrival } from './ui/arrival'
import { boot } from './sync/store'
// Preact 11 ergänzt bei Zahlen in style kein „px“ mehr
const plain = /^(opacity|zIndex|flex|flexGrow|flexShrink|fontWeight|lineHeight|order|aspectRatio)$/, prev = options.vnode
options.vnode = v => { const st = (v.props as { style?: Record<string, unknown> } | null)?.style; if (typeof v.type === 'string' && st && typeof st === 'object') { const o: Record<string, unknown> = {}; for (const k in st) o[k] = typeof st[k] === 'number' && st[k] !== 0 && !plain.test(k) ? st[k] + 'px' : st[k]; (v.props as unknown as { style: unknown }).style = o } prev?.(v) }
render(<><App /><Arrival /></>, document.getElementById('app')!)
void boot()
if (import.meta.env.PROD && import.meta.env.MODE !== 'demo' && 'serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js', { scope: './' }).catch(() => {})
