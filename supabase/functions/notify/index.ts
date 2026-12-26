// Web-Push an die anderen Personen einer Welt (kostenlos, ohne Apple-Mitgliedschaft; iPhone ab iOS 16.4, nur installierte PWA).
// Geheimnisse: VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT (mailto:…), CRON_SECRET (nur für den Abendgruß)
import { createClient } from 'npm:@supabase/supabase-js@2'
import webpush from 'npm:web-push@3.6.7'

const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-cron-secret' }
const env = (k: string) => Deno.env.get(k) ?? ''
const admin = createClient(env('SUPABASE_URL'), env('SUPABASE_SERVICE_ROLE_KEY'))
// Texte sind bewusst freundlich und nennen keine Inhalte (Sperrbildschirm) und nie Versäumnisse.
const TEXT: Record<string, string[]> = {
  partner: ['In eurer Welt wartet etwas auf dich.'],
  birth: ['Es gibt Nachwuchs. Komm schauen.'],
  daily: ['Eure Tiere machen es sich gemütlich. Schönen Abend euch.', 'In eurer Welt wird es langsam ruhig. Schlaf gut.', 'Heute war ein guter Tag für einen Zettel an deinen Lieblingsmenschen.'],
}
const reply = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } })

async function send(kind: string, users: string[] | null) {
  let q = admin.from('push_subs').select('endpoint,keys').eq(`prefs->>${kind}`, 'true'); if (users) q = q.in('user_id', users)
  const { data, error } = await q; if (error) throw error
  const body = TEXT[kind][Math.floor(Math.random() * TEXT[kind].length)]; let sent = 0
  await Promise.all((data ?? []).map(async s => {
    try { await webpush.sendNotification({ endpoint: s.endpoint, keys: s.keys }, JSON.stringify({ title: 'little us.', body, tag: kind }), { TTL: 86400 }); sent++ }
    catch (e) { const c = (e as { statusCode?: number }).statusCode; if (c === 404 || c === 410) await admin.from('push_subs').delete().eq('endpoint', s.endpoint) }
  }))
  return sent
}
Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  try {
    webpush.setVapidDetails(env('VAPID_SUBJECT'), env('VAPID_PUBLIC_KEY'), env('VAPID_PRIVATE_KEY'))
    const { kind, world } = await req.json().catch(() => ({ kind: '', world: null }))
    if (kind === 'daily') { const s = env('CRON_SECRET'); if (!s || req.headers.get('x-cron-secret') !== s) return reply(403, { error: 'verboten' }); return reply(200, { sent: await send('daily', null) }) }
    if (kind !== 'partner' && kind !== 'birth') return reply(400, { error: 'unbekannt' })
    const { data: { user } } = await admin.auth.getUser((req.headers.get('Authorization') ?? '').replace('Bearer ', '')); if (!user) return reply(401, { error: 'nicht angemeldet' })
    let mine = admin.from('world_members').select('world_id').eq('user_id', user.id); if (typeof world === 'string') mine = mine.eq('world_id', world)   // nur Welten, in denen man selbst ist
    const { data: me } = await mine.order('joined_at').limit(1).maybeSingle(); if (!me) return reply(200, { sent: 0 })
    const { data: ms } = await admin.from('world_members').select('user_id').eq('world_id', me.world_id).neq('user_id', user.id)
    return reply(200, { sent: await send(kind, (ms ?? []).map(m => m.user_id)) })
  } catch (e) { console.error(e); return reply(500, { error: 'Fehler beim Senden' }) }
})
