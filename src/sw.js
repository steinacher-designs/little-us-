// Service Worker: App-Hülle offline verfügbar halten und Web-Push anzeigen. Version und Dateiliste setzt der Build (vite.config.ts).
const V = '__VERSION__', FILES = __FILES__
self.addEventListener('install', e => { e.waitUntil(caches.open(V).then(c => c.addAll(FILES)).then(() => self.skipWaiting())) })
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('lu-') && x !== V).map(x => caches.delete(x)))).then(() => self.clients.claim())) })
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url)
  if (e.request.method !== 'GET' || u.origin !== location.origin) return            // Supabase und Wetter nie zwischenspeichern
  if (e.request.mode === 'navigate') { e.respondWith(fetch(e.request).then(r => { if (r.ok) { const c = r.clone(); e.waitUntil(caches.open(V).then(x => x.put('./', c))) } return r }).catch(() => caches.match('./', { ignoreVary: true }))); return }
  e.respondWith(caches.match(e.request, { ignoreVary: true }).then(r => r || fetch(e.request)))
})
self.addEventListener('push', e => { let d = {}; try { d = e.data.json() } catch { /* leer */ } e.waitUntil(self.registration.showNotification(d.title || 'little us.', { body: d.body || 'Es gibt etwas Neues in eurer Welt.', icon: 'icons/icon-192.png', tag: d.tag || 'lu' })) })
self.addEventListener('notificationclick', e => { e.notification.close(); e.waitUntil(self.clients.matchAll({ type: 'window' }).then(c => c[0] ? c[0].focus() : self.clients.openWindow('./'))) })
