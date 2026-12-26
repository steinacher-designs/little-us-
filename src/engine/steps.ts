/** Schrittzähler aus Beschleunigungswerten. Reine Funktion der Messreihe, damit sie sich ohne Gerät testen lässt.
 *  Gezählt wird erst nach sechs gleichmäßigen Schritten; Schütteln, Tippen und Ruhe ergeben nichts. */
export class StepCounter {
  steps = 0
  private g = 9.81; private a = 0; private b = 0; private t = 0; private low = 0; private peak = 0; private up = false; private last = 0; private gap = 0; private run = 0; private level = 1.1
  add(ms: number, x: number, y: number, z: number): number {
    const m = Math.hypot(x, y, z); if (!Number.isFinite(m)) return this.steps
    const dt = this.t ? Math.min(.2, Math.max(.001, (ms - this.t) / 1000)) : .016; this.t = ms
    this.g += (m - this.g) * (1 - Math.exp(-dt / .8))                                  // Schwerkraft
    const k = 1 - Math.exp(-dt / .055); this.a += (m - this.g - this.a) * k; this.b += (this.a - this.b) * k; const v = this.b   // glätten
    if (!this.up) { if (v < this.low) this.low = v; if (v - this.low > this.level && v > 0) { this.up = true; this.peak = v } }
    else if (v > this.peak) this.peak = v
    else if (this.peak - v > this.level * .6) { this.up = false; const swing = this.peak - this.low; this.low = v; this.hit(ms, swing) }
    if (this.last && ms - this.last > 2200) { this.run = 0; this.gap = 0; this.level += (1.1 - this.level) * .05 }
    return this.steps
  }
  private hit(ms: number, swing: number) {
    const d = ms - this.last; if (d < 260) return
    this.last = ms; if (swing > 45) { this.run = 0; return }                                 // Stoß oder Schütteln
    this.level = Math.min(3, Math.max(.9, this.level * .85 + swing * .3 * .15))
    if (d > 1500) { this.run = 1; this.gap = 0; return }
    if (this.gap && Math.abs(d - this.gap) > this.gap * .42) { this.run = Math.max(1, this.run > 5 ? this.run - 2 : 1); this.gap = d; return }
    this.gap = this.gap ? this.gap * .7 + d * .3 : d; this.run++
    if (this.run === 6) this.steps += 6; else if (this.run > 6) this.steps++
  }
}
