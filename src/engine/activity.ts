/** Rohdaten (Schritte je Tag, Trainings) → Life Points je Tag. Reine Funktion: beide Geräte kommen zum selben Ergebnis. */
import { LP, SPORT, normalizeSport } from '../config/activities'
import type { StepDay, Workout } from './types'
import { clamp, dayKey } from './rng'

export interface Scored extends Workout { lp: number; bonus: number; duplicate: boolean; minutes: number }
export interface DayRow { day: string; steps: number; hours?: number[]; workouts: Scored[]; lp: number }
export type Activity = Record<string, Record<string, DayRow>>
export const minutesOf = (w: { start: number; end: number; mins?: number }) => Math.max(0, w.mins ?? (w.end - w.start) / 6e4)

/** Schritte, die während des Trainings gezählt wurden: exakt aus HealthKit, sonst anteilig aus dem Stundenprofil. */
export function stepsDuring(w: Workout, row?: StepDay): number | null {
  if (w.steps != null) return w.steps
  if (!row?.hours) return null
  let t = 0
  for (let h = 0; h < 24; h++) { const d = new Date(w.start); const a = new Date(d.getFullYear(), d.getMonth(), d.getDate(), h).getTime(), o = Math.min(w.end, a + 36e5) - Math.max(w.start, a); if (o > 0) t += (row.hours[h] ?? 0) * o / 36e5 }
  return Math.min(row.steps, t)
}
export function worth(w: Workout): number { const s = SPORT[w.sport] ?? SPORT.andere, m = Math.min(LP.maxMinutes, minutesOf(w)), f = m / Math.max(1, minutesOf(w)); return Math.max(m * s.perMin, (w.dist ?? 0) / 1000 * (s.perKm ?? 0) * f) }

/**
 * Doppelzählung vermeiden:
 *  1. Dieselbe Einheit aus mehreren Apps (Watch + Garmin + Strava + manuell) wird an der Zeitüberdeckung erkannt; nur die beste zählt.
 *  2. Schritte während eines Trainings sind schon als Schritte gutgeschrieben. Das Training bringt nur, was darüber hinausgeht.
 */
export function scoreDay(day: string, row: StepDay | undefined, ws: Workout[]): DayRow {
  const steps = Math.max(0, row?.steps ?? 0), taken: [number, number][] = [], daily = ws.filter(w => w.id.startsWith('rad-')); ws = ws.filter(w => !w.id.startsWith('rad-'))
  const list = ws.map(w => ({ w, v: worth(w) })).sort((a, b) => b.v - a.v || (a.w.manual ? 1 : 0) - (b.w.manual ? 1 : 0) || (a.w.id < b.w.id ? -1 : 1))
  const out: Scored[] = []
  for (const { w, v } of list) {
    const len = Math.max(1, w.end - w.start); let cov = 0; for (const [a, b] of taken) cov += Math.max(0, Math.min(b, w.end) - Math.max(a, w.start))
    const free = 1 - clamp(cov / len), dup = 1 - free >= LP.duplicateOverlap
    const s = SPORT[w.sport] ?? SPORT.andere, during = stepsDuring(w, row)
    // ohne Information über Schritte zählen schrittbasierte Sportarten nur, wenn es an dem Tag gar keine Schrittdaten gibt
    const already = during ?? (s.stepBased && row ? v : 0)
    const bonus = dup ? 0 : Math.round(Math.max(0, v - already * LP.perStep) * free)
    if (!dup) taken.push([w.start, w.end])
    out.push({ ...w, lp: dup ? 0 : Math.round(v * free), bonus, duplicate: dup, minutes: minutesOf(w) })
  }
  // Tages-Radfahrdistanz: nur Kilometer, die nicht schon in einem Radtraining stecken. Radtraining ohne Distanz → keine Ergänzung.
  for (const d of daily) { const bikes = out.filter(w => (w.sport === 'rad' || w.sport === 'mtb') && !w.duplicate), rest = bikes.some(b => !b.dist) ? 0 : Math.max(0, (d.dist ?? 0) - bikes.reduce((t, b) => t + b.dist!, 0)); if (rest >= 300) { const lp = Math.round(rest / 1000 * SPORT.rad.perKm!); out.push({ ...d, dist: rest, lp, bonus: lp, duplicate: false, minutes: 0 }) } }
  out.sort((a, b) => a.start - b.start)
  return { day, steps, hours: row?.hours, workouts: out, lp: Math.round(steps * LP.perStep) + out.reduce((t, w) => t + w.bonus, 0) }
}
export function buildActivity(days: StepDay[], workouts: Workout[], retag: Record<string, string> = {}): Activity {
  const A: Activity = {}, rows = new Map<string, StepDay>(), by = new Map<string, Workout[]>()
  for (const d of days) rows.set(d.user + '|' + d.day, d)
  for (const w0 of workouts) { const w = { ...w0, sport: retag[w0.id] ?? normalizeSport(w0.sport) }, k = w.user + '|' + (w.day ?? dayKey(w.start)); by.get(k)?.push(w) ?? by.set(k, [w]) }
  for (const k of new Set([...rows.keys(), ...by.keys()])) { const [u, d] = k.split('|'); (A[u] ??= {})[d] = scoreDay(d, rows.get(k), by.get(k) ?? []) }
  return A
}
export const row = (a: Activity, u: string, day: string) => a[u]?.[day]
export function lastWorkout(a: Activity, users: string[], now: number): Scored | null {
  let best: Scored | null = null
  for (const u of users) for (const d of [dayKey(now), dayKey(now - 864e5)]) for (const w of a[u]?.[d]?.workouts ?? []) if (!w.duplicate && w.end <= now && now - w.end < LP.petMoodHours * 36e5 && (!best || w.end > best.end)) best = w
  return best
}
