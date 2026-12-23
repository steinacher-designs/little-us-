import { ell, mir, shade, type Draw, type Pt } from './kit'
const fl = (p: Pt[]): Pt[] => p.map(([x, y]) => [-x, y])

export const hund: Draw = k => {
  const { L, wide: W, base, belly, acc, dark } = k, H = L(48, 148), hs = L(.74, 1), hy = -H - L(26, 50), e = k.ear * L(.7, 1), sh = .5 + k.mark
  const t = k.part('tail', 40 * W, -34); t.blob([[34, -26], [58, -44], [L(66, 84), L(-60, -98)], [L(72, 96), L(-58, -92)], [74, -40], [48, -14]], base).fur([[58, -44], [L(66, 84), L(-60, -98)], [L(72, 96), L(-58, -92)], [74, -40]], base, { len: 13 * sh, down: .2 }, false)
  const b = k.part('body', 0, 0), bp = mir([[0, -H - 12], [30 * W, -H - 2], [44 * W, -H * .62], [58 * W, -30], [52 * W, -3], [0, 0]])
  b.fur(bp, base, { len: 13 * sh, down: 1 }).blob(bp, base, { rough: 2.4 }); k.pattern(b, 0, -H * .45, 56, H * .5)
  b.blob(mir([[0, -H + 14], [22 * W, -H + 24], [26 * W, -H * .4], [18 * W, -12], [0, -6]]), belly, { clip: true, rough: 3.4 }).fur(mir([[0, -H + 14], [22, -H + 24], [24, -H * .45]]), belly, { len: 9 * sh, down: 1 }); k.sketch(b, 0, -H * .45, 50, H * .45, 22)
  for (const s of [-1, 1]) k.leg(s < 0 ? 'legL' : 'legR', s * 27 * W, -L(20, 62), L(20, 22), base, { fw: L(26, 32), fh: 13 })
  const h = k.part('head', 0, hy + 34 * hs).o(0, hy, hs)
  const hp = mir([[0, -58], [28, -56], [46, -40], [49, -8], [50, 22], [42, 48], [24, 66], [0, 70]])
  h.fur(hp, base, { len: 17 * sh, down: 1.1, from: .08, to: .92 }).blob(hp, base, { rough: 2.2 }); k.pattern(h, 26, -22, 30, 30)
  h.fur([[-20, -56], [0, -60], [20, -56]], base, { len: 15 * sh, down: -.7 }, false)
  h.blob(mir([[0, -4], [18, 2], [30, 24], [26, 50], [0, 62]]), belly, { clip: true, rough: 3 }).fur(mir([[8, 58], [26, 48], [31, 28]]), belly, { len: 12 * sh, down: 1.2 }); k.sketch(h, 0, 0, 44, 52, 20); k.grey(h, 0, 34, 32, 30)
  h.blob(mir([[0, 7], [13, 7], [17, 14], [12, 24], [0, 31]]), dark, { rough: 1 }); h.line([[-7, 13], [-1, 12]], 2, shade(dark, .4)); k.mouth(h, 0, 42, 19)
  for (const s of [-1, 1]) { const E: Pt[] = [[30, -52], [52, -60], [64 * e, -34], [66 * e, -2], [54 * e, 10], [44, -14]]; const p = k.part(s < 0 ? 'earL' : 'earR', s * 38 * hs, hy - 48 * hs).o(0, hy, hs); const q = s < 0 ? fl(E) : E; p.fur(q, acc, { len: 10 * sh, down: 1 }).blob(q, k.k.genes.pattern === 'uni' ? k.lo : acc); p.ticks(s * 54, -20, 14, 30, 7, dark) }
  k.eye(-22 * hs, hy - 10 * hs, 5.4 * hs); k.eye(22 * hs, hy - 10 * hs, 5.4 * hs)
  return k.done({ head: [0, hy], neck: { x: 0, y: -H + 6, w: 42 * W }, crown: { x: 0, y: hy - 58 * hs, w: 44 * hs }, mouth: [0, hy + 46 * hs], h: H + 120 * hs, w: 70 })
}

export const katze: Draw = k => {
  const { L, wide: W, base, belly, acc, dark } = k, H = L(38, 122), hs = L(.72, .92), hy = -H - L(22, 34), e = k.ear * L(.75, 1)
  const t = k.part('tail', 34 * W, -10); t.line([[28, -10], [66, -8], [L(66, 88), L(-24, -52)], [L(58, 76), L(-50, -104)], [L(66, 90), L(-60, -128)]], L(11, 15), base); if (k.k.genes.pattern === 'streifen') for (let i = 0; i < 4; i++) t.line([[L(58, 72) + i * 3, L(-26, -58) - i * L(6, 17)], [L(72, 94) - i * 2, L(-26, -56) - i * L(6, 17)]], 6, acc, { clip: true })
  const b = k.part('body', 0, 0), bp = mir([[0, -H - 8], [20 * W, -H], [28 * W, -H * .7], [44 * W, -H * .34], [50 * W, -12], [40 * W, 0], [0, 0]])
  b.blob(bp, base, { rough: 1.6 }).fur(bp, base, { len: 6, down: .9, gap: 6 }); k.pattern(b, 0, -H * .4, 48, H * .5); b.blob(mir([[0, -H], [13, -H + 8], [15, -H * .55], [0, -H * .32]]), belly, { clip: true, rough: 2.6 }); k.sketch(b, 0, -H * .4, 42, H * .4)
  for (const s of [-1, 1]) k.leg(s < 0 ? 'legL' : 'legR', s * 13 * W, -L(16, 58), L(15, 17), base, { fw: 24, fh: 11 })
  for (const s of [-1, 1]) { const p = k.part(s < 0 ? 'earL' : 'earR', s * 32 * hs, hy - 30 * hs).o(0, hy, hs), E: Pt[] = [[s * 14, -36], [s * 30, -56 * e], [s * 43, -78 * e], [s * 50, -50], [s * 52, -20]]; p.blob(E, base); p.blob([[s * 27, -40], [s * 40, -63 * e], [s * 44, -36]], shade(acc, .15), { clip: true }).ticks(s * 38, -46, 9, 14, 5, belly, { w: 2 }) }
  const h = k.part('head', 0, hy + 30 * hs).o(0, hy, hs), hp = mir([[0, -40], [26, -41], [48, -28], [58, 2], [50, 28], [28, 43], [0, 47]])
  h.blob(hp, base).fur(mir([[56, 4], [50, 28], [28, 43]]), base, { len: 9, down: .7 }); k.pattern(h, 0, -10, 54, 38)
  for (const x of [-10, 0, 10]) h.line([[x, -38], [x * .8, -22]], 4, acc, { clip: true, a: k.k.genes.pattern === 'uni' ? .35 : 1 })
  h.blob(mir([[0, 6], [16, 12], [22, 26], [12, 42], [0, 46]]), belly, { clip: true, rough: 2.5 }); k.sketch(h, 0, 0, 46, 36, 12); k.grey(h, 0, 24, 26, 18)
  h.blob(mir([[0, 10], [8, 9], [6, 16], [0, 19]]), shade('#b5705f', -.05), { rough: .7 }); k.mouth(h, 0, 27, 11)
  const wl = 24 + 26 * k.mark; for (const s of [-1, 1]) for (const i of [0, 1, 2]) h.line([[s * 24, 20 + i * 5], [s * (24 + wl * .6), 16 + i * 8], [s * (24 + wl), 17 + i * 11]], 1.2, i % 2 ? dark : belly)
  k.eye(-23 * hs, hy - 2 * hs, 5.6 * hs); k.eye(23 * hs, hy - 2 * hs, 5.6 * hs)
  return k.done({ head: [0, hy], neck: { x: 0, y: -H + 4, w: 27 * W }, crown: { x: 0, y: hy - 40 * hs, w: 34 * hs }, mouth: [0, hy + 30 * hs], h: H + 98 * hs, w: 66 })
}

export const meerschwein: Draw = k => {
  const { L, wide: W, base, belly, acc, dark } = k, s = L(.62, 1), w = 84 * s * W, H = L(62, 112)
  for (const d of [-1, 1]) k.leg(d < 0 ? 'legL' : 'legR', d * 42 * s, -16, 20 * s, shade(belly, -.2), { fw: 30 * s, fh: 10 })
  const p = k.part('body', 0, 0), bp = mir([[0, -H], [w * .5, -H * .98], [w * .86, -H * .76], [w, -H * .36], [w * .86, -8], [0, -4]])
  p.fur(bp, base, { len: 15, down: 1, gap: 3 }).blob(bp, base, { rough: 3 }); k.pattern(p, 0, -H * .5, w, H * .5)
  p.blob([[-w * .16, -H], [w * .14, -H], [w * .2, -H * .5], [w * .34, -8], [-w * .3, -8], [-w * .2, -H * .5]], belly, { clip: true, rough: 3 })
  p.blob([[w * .2, -H], [w * .9, -H * .8], [w * .8, -H * .3], [w * .3, -H * .45]], acc, { clip: true, rough: 4, a: k.k.genes.pattern === 'uni' ? 0 : 1 }); k.sketch(p, 0, -H * .5, w * .9, H * .45, 34); k.grey(p, 0, -H * .3, w * .4, H * .2)
  for (const d of [-1, 1]) { const e = k.part(d < 0 ? 'earL' : 'earR', d * w * .7, -H * .86); e.blob([[d * w * .6, -H * .92], [d * w * .86, -H * (.98 * k.ear)], [d * w * 1.05, -H * .74], [d * w * .84, -H * .64]], shade(acc, .12)); e.ticks(d * w * .84, -H * .8, 10, 9, 5, dark) }
  const h = k.part('head', 0, -H * .4), n = 3 + Math.round(k.mark * 6); for (let i = 0; i < n; i++) h.line([[0, -H * .98], [(i - n / 2 + .5) * 9, -H * 1.06 - 9 * k.mark], [(i - n / 2 + .5) * 16, -H * 1.02 - 6 * k.mark]], 3, i % 2 ? belly : base)
  const y = -H * .46; h.blob(mir([[0, y - 6], [9 * s, y - 5], [10 * s, y + 3], [0, y + 9]]), '#a8695c', { rough: .8 }); k.mouth(h, 0, y + 19 * s, 10 * s); h.blob([[-5 * s, y + 21 * s], [5 * s, y + 21 * s], [4 * s, y + 31 * s], [-4 * s, y + 31 * s]], '#f7f0de', { rough: .5 })
  k.eye(-w * .48, -H * .6, 6.4 * s); k.eye(w * .48, -H * .6, 6.4 * s)
  return k.done({ head: [0, -H * .5], neck: { x: 0, y: -20, w: w * .7 }, crown: { x: 0, y: -H * .98, w: 50 * s }, mouth: [0, y + 20], h: H + 14, w })
}

export const hamster: Draw = k => {
  const { L, wide: W, base, belly, acc, dark } = k, s = L(.66, 1), H = L(78, 138), w = 62 * s * W, ck = 1 + k.mark * .28
  for (const d of [-1, 1]) k.leg(d < 0 ? 'legL' : 'legR', d * 26 * s, -10, 16 * s, '#d9a793', { fw: 28 * s, fh: 9 })
  for (const d of [-1, 1]) { const e = k.part(d < 0 ? 'earL' : 'earR', d * 36 * s, -H * .9); e.blob(ell(d * 42 * s, -H * .97, 17 * s * k.ear, 18 * s * k.ear, 9), acc).blob(ell(d * 42 * s, -H * .95, 10 * s, 11 * s, 9), '#cf9484', { clip: true }) }
  const p = k.part('body', 0, 0), bp = mir([[0, -H], [w * .6, -H * .97], [w * .88, -H * .78], [w * ck, -H * .55], [w * .94, -H * .4], [w * 1.04, -H * .2], [w * .72, -3], [0, 0]])
  p.blob(bp, base, { rough: 2 }).fur(bp, base, { len: 8, down: .8 }); k.pattern(p, 0, -H * .72, w, H * .3)
  p.blob(mir([[0, -H * .68], [w * .3, -H * .66], [w * .86 * ck, -H * .52], [w * .56, -H * .36], [w * .7, -H * .16], [w * .4, -6], [0, -4]]), belly, { clip: true, rough: 2.6 }); p.line([[0, -H], [2, -H * .86]], 7, acc, { clip: true, dry: .5 }); k.sketch(p, 0, -H * .5, w * .8, H * .4, 18); k.grey(p, 0, -H * .5, w * .5, 16)
  const h = k.part('head', 0, -H * .5), y = -H * .62; h.blob(ell(0, y, 6.5 * s, 4.6 * s, 8), '#b9685c', { rough: .7 }); k.mouth(h, 0, y + 11 * s, 8 * s); for (const d of [-1, 1]) for (const i of [0, 1]) h.line([[d * 16 * s, y + 4 + i * 5], [d * 44 * s, y + i * 9]], 1, dark, { a: .6 })
  for (const d of [-1, 1]) { const a = k.part(d < 0 ? 'armL' : 'armR', d * 24 * s, -H * .36); a.blob([[d * 32 * s, -H * .4], [d * 16 * s, -H * .36], [d * 7 * s, -H * .27], [d * 12 * s, -H * .22], [d * 28 * s, -H * .29]], base).blob(ell(d * 10 * s, -H * .25, 7 * s, 5 * s, 7), '#d9a793', { rough: .8 }) }
  k.eye(-25 * s, -H * .73, 6 * s); k.eye(25 * s, -H * .73, 6 * s)
  return k.done({ head: [0, -H * .65], neck: { x: 0, y: -H * .4, w: w * .8 }, crown: { x: 0, y: -H, w: 42 * s }, mouth: [0, y + 14], h: H + 16, w: w * ck })
}

export const kaninchen: Draw = k => {
  const { L, wide: W, base, belly, acc, dark } = k, H = L(36, 96), hs = L(.7, .94), hy = -H - L(18, 34), el = L(26, 74) * (.82 + k.mark * .4)
  const t = k.part('tail', 44 * W, -20); t.fur(ell(50 * W, -20, 13, 13, 9), belly, { len: 7, down: 0 }).blob(ell(50 * W, -20, 13, 13, 9), belly)
  const b = k.part('body', 0, 0), bp = mir([[0, -H - 8], [24 * W, -H], [40 * W, -H * .55], [52 * W, -H * .24], [50 * W, -4], [0, 0]])
  b.blob(bp, base, { rough: 2 }).fur(bp, base, { len: 9, down: .9, gap: 5 }); k.pattern(b, 0, -H * .4, 50, H * .5); b.blob(mir([[0, -H], [17, -H + 8], [20, -H * .4], [0, -10]]), belly, { clip: true, rough: 3 }); k.sketch(b, 0, -H * .4, 42, H * .4, 16)
  for (const s of [-1, 1]) { const f = k.part(s < 0 ? 'legL' : 'legR', s * 34, -8); f.blob([[s * 14, -11], [s * 44, -15], [s * 56, -7], [s * 50, 1], [s * 14, 1]], shade(base, .12)).line([[s * 46, -9], [s * 46, -1]], 1.3, dark, { clip: true }) }
  for (const s of [-1, 1]) { const p = k.part(s < 0 ? 'earL' : 'earR', s * 16 * hs, hy - 34 * hs).o(0, hy - 30 * hs, hs), lop = k.k.genes.ear < -.45 && s > 0 ? 1 : 0, q: Pt[] = lop ? [[4, 0], [16, -28], [38, -34], [58, -8], [60, 20], [46, 22], [38, -4], [26, 4]] : [[s * 3, 2], [s * 5, -el * .6], [s * 13, -el], [s * 24, -el * .92], [s * 29, -el * .5], [s * 24, 4]]; p.blob(q, base, { rough: 1.8 }); if (!lop) p.blob([[s * 10, -6], [s * 13, -el * .8], [s * 20, -el * .8], [s * 21, -6]], '#cf9f8f', { clip: true }).ticks(s * 16, -el * .45, 6, el * .4, 7, shade('#cf9f8f', -.35)) }
  const h = k.part('head', 0, hy + 26 * hs).o(0, hy, hs), hp = mir([[0, -40], [24, -38], [40, -20], [46, 8], [38, 32], [20, 44], [0, 46]])
  h.blob(hp, base).fur(mir([[44, 0], [46, 8], [38, 32], [20, 44]]), base, { len: 8, down: .9 }); k.pattern(h, 0, -12, 42, 34); h.blob(mir([[0, 4], [16, 10], [24, 26], [14, 42], [0, 45]]), belly, { clip: true, rough: 2.4 }); k.sketch(h, 0, 0, 38, 36, 12); k.grey(h, 0, 26, 24, 16)
  h.blob(mir([[0, 12], [7, 10], [5, 17], [0, 20]]), '#b9776a', { rough: .6 }); k.mouth(h, 0, 27, 9); h.blob([[-4.5, 31], [4.5, 31], [4, 40], [-4, 40]], '#fbf5e6', { rough: .5 }).line([[0, 32], [0, 39]], 1, dark, { a: .6 })
  k.eye(-27 * hs, hy - 3 * hs, 5.8 * hs); k.eye(27 * hs, hy - 3 * hs, 5.8 * hs)
  return k.done({ head: [0, hy], neck: { x: 0, y: -H + 2, w: 30 * W }, crown: { x: 0, y: hy - 38 * hs, w: 30 * hs }, mouth: [0, hy + 32 * hs], h: H + 60 * hs + el, w: 60 })
}

export const schildkroete: Draw = k => {
  const { L, wide: W, base, belly, acc, dark } = k, s = L(.55, 1), hs = L(.62, 1)
  const t = k.part('tail', -78 * s, -20); t.blob([[-74 * s, -26 * s], [-100 * s, -12], [-72 * s, -8]], base)
  for (const [i, x] of [-52, 44].entries()) { const f = k.part(i ? 'legR' : 'legL', x * s, -26 * s); f.blob([[(x - 17) * s, -34 * s], [(x + 17) * s, -34 * s], [(x + 21) * s, -4], [(x + 15) * s, 0], [(x - 17) * s, 0], [(x - 20) * s, -5]], base).ticks(x * s, -14 * s, 14 * s, 12 * s, 9, acc, { len: 4 }); for (const d of [-9, 0, 9]) f.line([[(x + d) * s, -5], [(x + d) * s, 0]], 2.4, belly) }
  const hx = 88 * s, hy = -66 * s; const h = k.part('head', 62 * s, -34 * s)
  h.blob([[50 * s, -44 * s], [68 * s, -58 * s], [74 * s, -88 * s * hs - 8], [96 * s, -98 * s * hs - 8], [122 * s, -82 * s], [126 * s, -64 * s], [104 * s, -52 * s], [90 * s, -28 * s], [56 * s, -16 * s]], base).ticks(80 * s, -44 * s, 20 * s, 24 * s, 12, acc, { len: 6, ang: .4 }).ticks(98 * s, -76 * s, 20, 16, 8, belly, { len: 5 }); k.grey(h, 108 * s, -66 * s, 18, 12)
  h.line([[126 * s, -66 * s], [112 * s, -60 * s], [102 * s, -64 * s]], 2, dark)
  const b = k.part('body', 0, 0), sh: Pt[] = [[-92 * s * W, -28 * s], [-84 * s * W, -66 * s], [-50 * s, -104 * s], [-6 * s, -116 * s], [40 * s, -100 * s], [70 * s * W, -62 * s], [76 * s * W, -30 * s], [40 * s, -20 * s], [-50 * s, -19 * s]]
  b.blob(sh, acc, { rough: 2 }); const hexa = (x: number, y: number, q: number): Pt[] => [[x, y - q], [x + q * .95, y - q * .4], [x + q * .8, y + q * .7], [x, y + q * .95], [x - q * .8, y + q * .7], [x - q * .95, y - q * .4]]
  for (const [x, y, q] of [[-8, -84, 22], [-50, -70, 19], [34, -72, 19], [-28, -44, 17], [14, -44, 17], [-70, -42, 13], [54, -44, 13]]) { b.blob(hexa(x * s, y * s, q * s), shade(acc, .3), { clip: true, rough: 1.4 }); b.blob(hexa(x * s, y * s, q * s * (.3 + k.mark * .3)), base, { clip: true, rough: 1.2 }); b.ticks(x * s, y * s, q * s * .7, q * s * .7, 5, dark, { len: 6 }) }
  b.line([[-90 * s * W, -30 * s], [-40 * s, -21 * s], [30 * s, -21 * s], [75 * s * W, -31 * s]], 8 * s, belly, { clip: true, dry: .3 }); if (k.k.senior) b.ticks(-10, -100 * s, 50, 16, 20, '#7f8f60', { w: 2.2, len: 5 })
  k.eye(103 * s, hy - 18 * s * hs, 4.8 * L(.8, 1))
  return k.done({ head: [98 * s, hy - 10], neck: { x: 76 * s, y: -46 * s, w: 18 * s }, crown: { x: 96 * s, y: -98 * s * hs - 6, w: 24 * s }, mouth: [116 * s, -62 * s], h: 122 * s, w: 110 * s })
}

export const chinchilla: Draw = k => {
  const { L, wide: W, base, belly, acc, dark } = k, s = L(.62, 1), H = L(70, 126), w = 58 * s * W, f = 22 + k.mark * 16
  const t = k.part('tail', 40 * s, -24), tp: Pt[] = [[34 * s, -14], [74 * s, -20], [L(74, 104), L(-54, -84)], [L(66, 92), L(-72, -122)], [L(56, 74), L(-64, -100)], [L(56, 70), L(-40, -50)], [36 * s, -34]]; t.fur(tp, acc, { len: f * s, down: -.1, gap: 3 }).blob(tp, acc).ticks(78 * s, -66 * s, 16, 40, 12, belly, { ang: 1.2 })
  for (const d of [-1, 1]) k.leg(d < 0 ? 'legL' : 'legR', d * 25 * s, -9, 16 * s, '#c9a294', { fw: 36 * s, fh: 9 })
  for (const d of [-1, 1]) { const e = k.part(d < 0 ? 'earL' : 'earR', d * 30 * s, -H * .92); const q: Pt[] = [[d * 16 * s, -H * .94], [d * 22 * s, -H - 26 * s * k.ear], [d * 46 * s, -H - 38 * s * k.ear], [d * 64 * s, -H - 12 * s], [d * 48 * s, -H * .82]]; e.blob(q, shade(acc, .1)).blob(q.map(([x, y]) => [x * .72 + d * 11 * s, y * .84 - H * .15] as Pt), '#cfa79b', { clip: true }) }
  const p = k.part('body', 0, 0), bp = mir([[0, -H], [w * .5, -H * .98], [w * .84, -H * .76], [w * .88, -H * .5], [w * 1.08, -H * .24], [w * .8, -3], [0, 0]])
  p.fur(bp, base, { len: 13, down: .5, gap: 2.6, w: 1.3 }).blob(bp, base, { rough: 2.6 }); k.pattern(p, 0, -H * .6, w, H * .4); p.blob(mir([[0, -H * .44], [w * .44, -H * .4], [w * .62, -H * .18], [w * .4, -5], [0, -3]]), belly, { clip: true, rough: 4 }).fur(mir([[0, -H * .44], [w * .44, -H * .4], [w * .62, -H * .18]]), belly, { len: 9, down: 1 }); k.sketch(p, 0, -H * .5, w * .8, H * .42, 26); k.grey(p, 0, -H * .56, w * .5, 14)
  const h = k.part('head', 0, -H * .5), y = -H * .6; h.blob(ell(0, y, 6 * s, 4 * s, 8), '#9b6d68', { rough: .6 }); k.mouth(h, 0, y + 10 * s, 7 * s); for (const d of [-1, 1]) for (const i of [0, 1, 2]) h.line([[d * 14 * s, y + 2 + i * 4], [d * 44 * s, y - 6 + i * 11], [d * 70 * s, y - 8 + i * 19]], 1.1, i === 1 ? belly : dark, { a: .75 })
  for (const d of [-1, 1]) { const a = k.part(d < 0 ? 'armL' : 'armR', d * 20 * s, -H * .36); a.line([[d * 28 * s, -H * .38], [d * 14 * s, -H * .3], [d * 6 * s, -H * .27]], 9 * s, base).blob(ell(d * 6 * s, -H * .27, 5.5 * s, 4.5 * s, 7), '#c9a294', { rough: .7 }) }
  k.eye(-26 * s, -H * .69, 7.2 * s); k.eye(26 * s, -H * .69, 7.2 * s)
  return k.done({ head: [0, -H * .65], neck: { x: 0, y: -H * .42, w: w * .78 }, crown: { x: 0, y: -H * .99, w: 34 * s }, mouth: [0, y + 13], h: H + 40 * s, w: 84 * s })
}

export const frettchen: Draw = k => {
  const { L, wide: W, base, belly, acc, dark } = k, H = L(48, 178), hs = L(.62, .82), hy = -H - 14
  const t = k.part('tail', 22, -8), tp: Pt[] = [[18, -16], [56, -20], [L(70, 104), L(-16, -26)], [L(72, 108), -10], [58, -2], [18, 0]]; t.fur(tp, acc, { len: 10, down: .3 }).blob(tp, acc)
  for (const s of [-1, 1]) k.leg(s < 0 ? 'legL' : 'legR', s * 20 * W, -12, 18, acc, { fw: 32, fh: 10 })
  const b = k.part('body', 0, 0), bp = mir([[0, -H - 10], [19 * W, -H], [21 * W, -H * .62], [29 * W, -H * .3], [32 * W, -14], [22 * W, -2], [0, 0]])
  b.fur(bp, base, { len: 9, down: 1 }).blob(bp, base, { rough: 2 }); k.pattern(b, 0, -H * .5, 28, H * .45); b.blob(mir([[0, -H], [10, -H + 6], [11, -H * .5], [16, -H * .2], [0, -8]]), belly, { clip: true, rough: 3 }); k.sketch(b, 0, -H * .5, 24, H * .45, 22)
  for (const s of [-1, 1]) { const a = k.part(s < 0 ? 'armL' : 'armR', s * 18, -H * .72); a.line([[s * 18, -H * .74], [s * 24, -H * .6], [s * 12, -H * .5]], 12, acc).blob(ell(s * 11, -H * .49, 8, 6, 7), acc) }
  for (const s of [-1, 1]) { const e = k.part(s < 0 ? 'earL' : 'earR', s * 34 * hs, hy - 24 * hs).o(0, hy, hs); e.blob(ell(s * 38, -28, 14 * k.ear, 15 * k.ear, 9), base).blob(ell(s * 38, -27, 8, 9, 8), belly, { clip: true }) }
  const h = k.part('head', 0, hy + 22 * hs).o(0, hy, hs), hp = mir([[0, -36], [26, -34], [44, -18], [46, 2], [34, 22], [18, 38], [0, 43]])
  h.blob(hp, belly).fur(mir([[45, 0], [34, 22], [18, 38]]), belly, { len: 7, down: .8 }); h.blob(mir([[0, -10], [12, -16], [32, -16], [42, 0], [30, 10], [12, 4], [0, 6]]), acc, { clip: true, rough: 2.4, a: .35 + .65 * k.mark }); h.blob(mir([[0, -37], [20, -35], [10, -22], [0, -18]]), base, { clip: true, rough: 3 }); k.sketch(h, 0, 0, 38, 34, 8); k.grey(h, 0, 20, 22, 14)
  h.blob(mir([[0, 14], [8, 13], [7, 21], [0, 25]]), '#8d544b', { rough: .7 }); k.mouth(h, 0, 32, 9); k.eye(-21 * hs, hy - 3 * hs, 5.4 * hs); k.eye(21 * hs, hy - 3 * hs, 5.4 * hs)
  return k.done({ head: [0, hy], neck: { x: 0, y: -H + 14, w: 22 * W }, crown: { x: 0, y: hy - 35 * hs, w: 32 * hs }, mouth: [0, hy + 34 * hs], h: H + 52, w: 60 })
}

export const farbmaus: Draw = k => {
  const { L, wide: W, base, belly, acc, dark } = k, H = L(44, 84), hs = L(.72, .9), hy = -H - L(8, 14), er = L(16, 34) * k.ear * (.85 + k.mark * .3)
  const t = k.part('tail', 26, -6); t.line([[22, -8], [60, 0], [L(70, 96), L(-14, -26)], [L(60, 88), L(-34, -62)], [L(70, 110), L(-42, -78)]], 5, acc)
  for (const d of [-1, 1]) k.leg(d < 0 ? 'legL' : 'legR', d * 17, -7, 10, acc, { fw: 24, fh: 7 })
  const b = k.part('body', 0, 0), bp = mir([[0, -H], [16 * W, -H * .9], [30 * W, -H * .5], [36 * W, -H * .2], [24 * W, -2], [0, 0]]); b.blob(bp, base).fur(bp, base, { len: 5, down: .8, gap: 6 }); k.pattern(b, 0, -H * .5, 34, H * .5); b.blob(mir([[0, -H * .8], [12, -H * .7], [20, -H * .24], [0, -4]]), belly, { clip: true, rough: 2.4 }); k.sketch(b, 0, -H * .45, 28, H * .35, 10)
  for (const s of [-1, 1]) { const a = k.part(s < 0 ? 'armL' : 'armR', s * 14, -H * .6); a.line([[s * 18, -H * .62], [s * 12, -H * .46], [s * 5, -H * .42]], 6, base).blob(ell(s * 4, -H * .42, 4.5, 4, 7), acc, { rough: .6 }) }
  for (const s of [-1, 1]) { const e = k.part(s < 0 ? 'earL' : 'earR', s * 24 * hs, hy - 16 * hs); const x = s * (24 * hs + er * .55), y = hy - 18 * hs - er * .5; e.blob(ell(x, y, er, er * 1.05, 11), base).blob(ell(x, y + 2, er * .72, er * .75, 10), acc, { clip: true }).ticks(x, y, er * .6, er * .6, 6, shade(acc, -.3)) }
  const h = k.part('head', 0, hy + 20 * hs).o(0, hy, hs), hp = mir([[0, -32], [22, -29], [34, -10], [31, 12], [16, 32], [0, 40]]); h.blob(hp, base); k.pattern(h, 0, -10, 32, 26); h.blob(mir([[0, 12], [12, 16], [10, 32], [0, 38]]), belly, { clip: true, rough: 2 }); k.sketch(h, 0, -4, 28, 24, 8); k.grey(h, 0, 20, 16, 12)
  h.blob(ell(0, 32, 6, 5, 8), '#c07468', { rough: .6 }); h.line([[-7, 43], [0, 40], [7, 43]], 1.7, dark); for (const s of [-1, 1]) for (const i of [0, 1]) h.line([[s * 9, 31 + i * 3], [s * 34, 24 + i * 11]], 1, dark, { a: .7 })
  k.eye(-17 * hs, hy + 1, 5.6 * hs); k.eye(17 * hs, hy + 1, 5.6 * hs)
  return k.done({ head: [0, hy], neck: { x: 0, y: -H + 14, w: 17 * W }, crown: { x: 0, y: hy - 31 * hs, w: 26 * hs }, mouth: [0, hy + 38 * hs], h: H + 40 + er * 1.6, w: 60 })
}

export const ratte: Draw = k => {
  const { L, wide: W, base, belly, acc, dark } = k, s = L(.6, 1)
  // Halbprofil: lange Schnauze, hockend
  const t = k.part('tail', -50 * s, -12); t.line([[-50 * s, -12], [-86 * s, -2], [-112 * s, -20 * s], [-116 * s, -58 * s], [-98 * s, -74 * s]], 7 * s, acc); t.ticks(-100 * s, -30 * s, 30, 40, 14, shade(acc, -.25), { len: 5, ang: 0 })
  const b = k.part('body', -10 * s, 0), bp: Pt[] = [[24 * s, -100 * s], [-12 * s, -98 * s * (.5 + W / 2)], [-48 * s * W, -66 * s], [-60 * s * W, -28 * s], [-44 * s, -3], [20 * s, 0], [42 * s, -28 * s], [48 * s, -66 * s]]
  b.fur(bp, belly, { len: 7, down: .8 }).blob(bp, belly, { rough: 2 }); b.blob([[40 * s, -104 * s], [-14 * s, -104 * s], [-30 * s, -88 * s], [-22 * s - 40 * s * (1 - k.mark), -40 * s], [10 * s, -58 * s], [44 * s, -64 * s]], base, { clip: true, rough: 3.4 }); k.pattern(b, -20 * s, -50 * s, 40 * s, 46 * s, base); k.sketch(b, -8 * s, -50 * s, 40 * s, 40 * s, 14)
  for (const [i, x] of [-26, 22].entries()) { const f = k.part(i ? 'legR' : 'legL', x * s, -8); f.blob([[(x - 14) * s, -10], [(x + 12) * s, -11], [(x + 24) * s, -4], [(x + 20) * s, 1], [(x - 14) * s, 1]], acc, { rough: .9 }) }
  for (const [i, x] of [30, 44].entries()) { const a = k.part(i ? 'armR' : 'armL', x * s, -52 * s); a.line([[(x - 4) * s, -58 * s], [(x + 8) * s, -44 * s], [(x + 14) * s, -46 * s]], 8 * s, i ? belly : base).blob(ell((x + 15) * s, -46 * s, 5 * s, 4.4 * s, 7), acc, { rough: .6 }) }
  const e1 = k.part('earL', 12 * s, -122 * s); e1.blob(ell(8 * s, -132 * s, 17 * s * k.ear, 18 * s * k.ear, 10), shade(base, .1)).blob(ell(9 * s, -130 * s, 11 * s, 12 * s, 9), acc, { clip: true })
  const h = k.part('head', 20 * s, -92 * s); h.blob([[6 * s, -122 * s], [30 * s, -134 * s], [54 * s, -124 * s], [80 * s, -102 * s], [92 * s, -90 * s], [84 * s, -82 * s], [54 * s, -82 * s], [24 * s, -78 * s], [2 * s, -92 * s]], base, { rough: 1.6 }); h.blob([[92 * s, -92 * s], [70 * s, -88 * s], [50 * s, -78 * s], [90 * s, -76 * s]], belly, { clip: true, a: .8, rough: 2 }); k.sketch(h, 36 * s, -108 * s, 28 * s, 18 * s, 9); k.grey(h, 74 * s, -92 * s, 18, 12)
  h.blob(ell(91 * s, -92 * s, 6 * s, 5 * s, 8), '#b9695e', { rough: .6 }).line([[84 * s, -82 * s], [72 * s, -84 * s], [62 * s, -80 * s]], 1.9, dark); for (const i of [0, 1, 2]) h.line([[76 * s, -92 * s], [(66 - i * 5) * s, (-76 + i * 9) * s]], 1, i === 1 ? belly : dark, { a: .8 })
  const e2 = k.part('earR', 30 * s, -124 * s); e2.blob(ell(32 * s, -138 * s, 16 * s * k.ear, 18 * s * k.ear, 10), base).blob(ell(33 * s, -136 * s, 10 * s, 12 * s, 9), acc, { clip: true })
  k.eye(56 * s, -107 * s, 5.4 * L(.7, 1))
  return k.done({ head: [44 * s, -106 * s], neck: { x: 26 * s, y: -84 * s, w: 25 * s }, crown: { x: 30 * s, y: -133 * s, w: 26 * s }, mouth: [84 * s, -82 * s], h: 158 * s, w: 96 * s })
}

export const wellensittich: Draw = k => {
  const { L, wide: W, base, belly, acc, dark } = k, s = L(.55, .94), H = L(76, 168), w = 38 * s * W, blue = '#4c6a92'
  const t = k.part('tail', 0, -24); t.blob([[-9 * s, -34], [9 * s, -34], [6 * s, L(8, 34)], [0, L(12, 48)], [-6 * s, L(8, 34)]], acc).line([[0, -20], [0, L(8, 40)]], 2, belly, { clip: true })
  for (const d of [-1, 1]) { const f = k.part(d < 0 ? 'legL' : 'legR', d * 12 * s, -10); f.line([[d * 12 * s, -14], [d * 12 * s, -2]], 5, '#a98f86').line([[d * 6 * s, 0], [d * 12 * s, -3], [d * 20 * s, 0]], 4, '#a98f86') }
  const b = k.part('body', 0, 0), bp = mir([[0, -H * .72], [w * .8, -H * .68], [w * 1.05, -H * .44], [w * .86, -H * .16], [w * .36, -8], [0, -6]]); b.blob(bp, base, { rough: 1.6 }).fur(bp, base, { len: 5, down: .9, gap: 7 }).ticks(0, -H * .36, w * .8, H * .24, 20, shade(base, .4), { len: 6, w: 2, fan: .2 }).ticks(0, -H * .36, w * .8, H * .24, 14, shade(base, -.25), { len: 6, fan: .2 }); if (k.k.senior) b.ticks(0, -H * .5, w, 20, 14, '#eee8da')
  for (const d of [-1, 1]) { const a = k.part(d < 0 ? 'armL' : 'armR', d * w * .86, -H * .64); a.blob([[d * w * .7, -H * .7], [d * w * 1.18, -H * .56], [d * w * 1.2, -H * .28], [d * w * .78, -H * .06], [d * w * .82, -H * .34]], belly); for (let i = 0; i < 6; i++) a.line([[d * w * .74, -H * (.62 - i * .085)], [d * w * .98, -H * (.58 - i * .085)], [d * w * 1.2, -H * (.62 - i * .085)]], 2.4 + k.mark * 3, dark, { clip: true, dry: .4 }) }
  const hy = -H * .84, h = k.part('head', 0, -H * .7), hp = mir([[0, hy - 34 * s], [24 * s, hy - 28 * s], [36 * s, hy], [32 * s, hy + 26 * s], [0, hy + 34 * s]]); h.blob(hp, belly, { rough: 1.4 }); for (let i = 0; i < 4; i++) for (const d of [-1, 1]) h.line([[d * 4 * s, hy - (33 - i * 5) * s], [d * 20 * s, hy - (28 - i * 6) * s], [d * 36 * s, hy - (12 - i * 8) * s]], 1.6 + k.mark * 1.6, dark, { clip: true, a: L(.25, 1) })
  h.blob(mir([[0, hy - 2 * s], [22 * s, hy + 4 * s], [28 * s, hy + 26 * s], [0, hy + 36 * s]]), belly, { clip: true }); for (const d of [-1, 1]) { h.blob(ell(d * 23 * s, hy + 18 * s, 6 * s, 4.6 * s, 7), blue, { rough: .8 }); h.blob(ell(d * 11 * s, hy + 29 * s, 3 * s, 3.4 * s, 6), dark, { rough: .5 }) }
  h.blob(ell(0, hy + 1 * s, 9 * s, 4 * s, 8), k.k.sex === 'm' ? '#5f86a6' : '#b08a74', { rough: .6 }).blob(mir([[0, hy + 3 * s], [8 * s, hy + 4 * s], [6 * s, hy + 13 * s], [0, hy + 20 * s]]), '#cfa552', { rough: .7 })
  k.eye(-17 * s, hy - 6 * s, 4.8 * s); k.eye(17 * s, hy - 6 * s, 4.8 * s)
  return k.done({ head: [0, hy], neck: { x: 0, y: -H * .64, w: w * .84 }, crown: { x: 0, y: hy - 33 * s, w: 26 * s }, mouth: [0, hy + 15 * s], h: H * .84 + 38 * s, w: w * 1.3 })
}

export const papagei: Draw = k => {
  const { L, wide: W, base, belly, acc, dark } = k, s = L(.5, 1), H = L(76, 210), w = 44 * s * W, hy = -H * .82
  const t = k.part('tail', 0, -34); for (const [x, c, l] of [[-10, acc, .8], [10, belly, .86], [0, base, 1]] as const) t.blob([[(x - 8) * s, -40 * s], [(x + 8) * s, -40 * s], [(x * 1.5 + 5) * s, L(4, 54) * l], [x * 1.5 * s, L(10, 68) * l], [(x * 1.5 - 5) * s, L(4, 54) * l]], c)
  for (const d of [-1, 1]) { const f = k.part(d < 0 ? 'legL' : 'legR', d * 14 * s, -14); f.line([[d * 14 * s, -18], [d * 14 * s, -4]], 8 * s, '#5b5752').line([[d * 5 * s, 0], [d * 14 * s, -4], [d * 25 * s, 0]], 6 * s, '#5b5752') }
  const b = k.part('body', 0, 0), bp = mir([[0, -H * .74], [w * .74, -H * .7], [w, -H * .46], [w * .8, -H * .18], [w * .3, -10], [0, -8]]); b.blob(bp, base, { rough: 2 }).ticks(0, -H * .4, w * .8, H * .3, 26, shade(base, .3), { len: 8, w: 2.4, fan: .15 }).ticks(0, -H * .4, w * .8, H * .3, 18, shade(base, -.35), { len: 8, fan: .15 }); if (k.k.genes.pattern === 'sattel') b.blob(mir([[0, -H * .62], [w * .5, -H * .6], [w * .4, -H * .36], [0, -H * .3]]), belly, { clip: true, rough: 3 }); if (k.k.senior) b.ticks(0, -H * .55, w, 26, 16, '#eee8da')
  for (const d of [-1, 1]) { const a = k.part(d < 0 ? 'armL' : 'armR', d * w * .8, -H * .66); a.blob([[d * w * .62, -H * .71], [d * w * 1.2, -H * .58], [d * w * 1.26, -H * .28], [d * w * .74, -H * .02], [d * w * .8, -H * .34]], base); a.blob([[d * w * .7, -H * .5], [d * w * 1.3, -H * .48], [d * w * 1.3, -H * .36], [d * w * .7, -H * .36]], belly, { clip: true, rough: 2.6 }).blob([[d * w * .6, -H * .36], [d * w * 1.4, -H * .36], [d * w * 1.2, 0], [d * w * .6, 0]], acc, { clip: true, rough: 2.6 }); a.ticks(d * w, -H * .3, 14 * s, H * .24, 10, dark, { len: 13, fan: .1 }) }
  const c = k.part('earR', 0, hy - 30 * s), n = 4 + Math.round(k.mark * 3); for (let i = 0; i < n; i++) { const a = (i / (n - 1) - .5) * 1.5; c.line([[a * 12 * s, hy - 32 * s], [a * 26 * s, hy - (40 + 22 * k.mark) * s * L(.7, 1)], [a * 38 * s, hy - (46 + 26 * k.mark) * s * L(.7, 1)]], 6 * s, i % 2 ? acc : base) }
  const h = k.part('head', 0, -H * .7), hp = mir([[0, hy - 38 * s], [26 * s, hy - 32 * s], [40 * s, hy - 4 * s], [36 * s, hy + 26 * s], [0, hy + 38 * s]]); h.blob(hp, base, { rough: 1.6 }).fur(mir([[38 * s, hy + 8 * s], [34 * s, hy + 26 * s]]), base, { len: 7, down: 1 }); for (const d of [-1, 1]) h.blob([[d * 9 * s, hy - 16 * s], [d * 28 * s, hy - 18 * s], [d * 34 * s, hy + 2 * s], [d * 24 * s, hy + 18 * s], [d * 11 * s, hy + 12 * s]], '#f1e6d3', { clip: true }).ticks(d * 24 * s, hy + 5 * s, 9 * s, 9 * s, 6, base, { len: 7, ang: 0 })
  h.blob(mir([[0, hy - 12 * s], [11 * s, hy - 6 * s], [13 * s, hy + 8 * s], [7 * s, hy + 24 * s], [0, hy + 34 * s]]), dark, { rough: 1 }).line([[-5 * s, hy - 4 * s], [-6 * s, hy + 10 * s]], 2.6, shade(dark, .45)); h.line([[-8 * s, hy + 26 * s], [0, hy + 24 * s], [8 * s, hy + 26 * s]], 1.6, shade(dark, .4))
  k.eye(-21 * s, hy - 7 * s, 4.8 * s); k.eye(21 * s, hy - 7 * s, 4.8 * s)
  return k.done({ head: [0, hy], neck: { x: 0, y: -H * .65, w: w * .8 }, crown: { x: 0, y: hy - 36 * s, w: 30 * s }, mouth: [0, hy + 26 * s], h: H * .82 + 72 * s, w: w * 1.35 })
}
