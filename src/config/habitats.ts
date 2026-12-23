import { GAME } from './game'
export interface Habitat { id: string; name: string; unlock: number; price: number; indoor?: boolean; underwater?: boolean; noSnow?: boolean; blurb: string; map: [number, number] }
/** map: Lage auf der Übersichtskarte (0..100) */
const LIST: Habitat[] = [
  { id: 'wiese', name: 'Blumenwiese', unlock: 0, price: 0, blurb: 'Hohes Gras, weite Sicht.', map: [40, 66] },
  { id: 'wald', name: 'Wald', unlock: 30_000, price: 150, blurb: 'Dicht, still, voller Verstecke.', map: [24, 54] },
  { id: 'wohnung', name: 'Gemütliche Wohnung', unlock: 50_000, price: 150, indoor: true, blurb: 'Großes Fenster, warmer Teppich.', map: [54, 57] },
  { id: 'hof', name: 'Bauernhof', unlock: 150_000, price: 300, blurb: 'Rote Scheune, viel Platz.', map: [62, 69] },
  { id: 'garten', name: 'Mediterraner Garten', unlock: 300_000, price: 450, noSnow: true, blurb: 'Zypressen und warme Mauern.', map: [73, 60] },
  { id: 'gewaechshaus', name: 'Gewächshaus', unlock: 500_000, price: 600, indoor: true, blurb: 'Feuchte Luft unter Glas.', map: [40, 47] },
  { id: 'dorf', name: 'Kleines Dorf', unlock: 800_000, price: 800, blurb: 'Schiefe Dächer, ein Brunnen.', map: [57, 44] },
  { id: 'kueste', name: 'Küstenlandschaft', unlock: 1_000_000, price: 1000, blurb: 'Dünen, Leuchtturm, Salzwind.', map: [82, 77] },
  { id: 'berge', name: 'Berglandschaft', unlock: 1_300_000, price: 1200, blurb: 'Dünne Luft und klare Seen.', map: [33, 29] },
  { id: 'japan', name: 'Japanischer Garten', unlock: 1_800_000, price: 1500, blurb: 'Eine Brücke, ein Teich, Ruhe.', map: [73, 39] },
  { id: 'schnee', name: 'Schneelandschaft', unlock: 2_000_000, price: 1500, blurb: 'Weiß in allen Tönen.', map: [54, 17] },
  { id: 'wueste', name: 'Wüstenlandschaft', unlock: 2_600_000, price: 1800, noSnow: true, blurb: 'Rote Felsen, lange Schatten.', map: [84, 52] },
  { id: 'bambus', name: 'Bambuswald', unlock: 3_000_000, price: 2000, blurb: 'Grünes Licht, leises Klappern.', map: [81, 27] },
  { id: 'tropen', name: 'Tropischer Regenwald', unlock: 3_500_000, price: 2200, noSnow: true, blurb: 'Riesige Blätter, warmer Regen.', map: [18, 76] },
  { id: 'wasser', name: 'Unterwasserwelt', unlock: 5_000_000, price: 3000, underwater: true, noSnow: true, blurb: 'Seegras und schräges Licht.', map: [54, 87] },
]
export const HABITATS = LIST.map(h => ({ ...h, price: h.price * GAME.priceScale }))
export const HAB: Record<string, Habitat> = Object.fromEntries(HABITATS.map(h => [h.id, h]))
