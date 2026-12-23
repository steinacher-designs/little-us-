export function hash(s: string): number { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) } return h >>> 0 }
/** mulberry32: deterministisch, damit beide Geräte identischen Nachwuchs und identische Pinselstriche erhalten. */
export function rng(seed: number | string) {
  let a = typeof seed === 'string' ? hash(seed) : seed >>> 0
  const f = () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
  return Object.assign(f, {
    range: (a: number, b: number) => a + (b - a) * f(),
    int: (n: number) => Math.floor(f() * n),
    pick: <T,>(xs: readonly T[]) => xs[Math.floor(f() * xs.length)],
    chance: (p: number) => f() < p,
  })
}
export type Rng = ReturnType<typeof rng>
export const uid = () => crypto.randomUUID?.() ?? Date.now().toString(36) + Math.random().toString(36).slice(2, 12)
export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v))
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t
export const smooth = (t: number) => { t = clamp(t); return t * t * (3 - 2 * t) }
export const dayKey = (t: number | Date) => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` }
export const dayStart = (k: string) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d).getTime() }
export const addDays = (k: string, n: number) => { const [y, m, d] = k.split('-').map(Number); return dayKey(new Date(y, m - 1, d + n, 12)) }
/** Montag der Woche */
export const weekKey = (k: string) => { const [y, m, d] = k.split('-').map(Number); const w = (new Date(y, m - 1, d).getDay() + 6) % 7; return addDays(k, -w) }
