/** Zentrale Werte für Baum, Bauwerke, Erinnerungen und Überraschungen. Alles wird aus vorhandenen Daten abgeleitet. */
export const TREE = {
  at: 1_000_000,                       // gemeinsame Schritte, ab denen der Baum entsteht
  habitat: 'wiese', x: 352, y: 556,    // Standort in der Blumenwiese
  /** gemeinsame Schritte NACH der Entstehung → Größe und Name der Phase */
  phases: [
    { at: 0, size: .34, name: 'Ein kleiner Baum' }, { at: 300_000, size: .44, name: 'Die ersten Äste' }, { at: 1_000_000, size: .55, name: 'Ein junger Baum' }, { at: 2_500_000, size: .68, name: 'Eine richtige Krone' },
    { at: 5_000_000, size: .80, name: 'Ein kräftiger Baum' }, { at: 10_000_000, size: .91, name: 'Ein großer Baum' }, { at: 20_000_000, size: 1, name: 'Ein alter Baum' },
  ],
}
export const STEP_M = .72              // geschätzte Schrittlänge in Metern
export const STEP_MARKS = [100_000, 250_000, 500_000, 1_000_000, 2_500_000, 5_000_000, 7_500_000, 10_000_000, 15_000_000, 20_000_000, 30_000_000, 40_000_000, 50_000_000, 75_000_000, 100_000_000]
export const KM_MARKS = [100, 500, 1000, 2500, 5000, 10_000, 20_000, 40_000]
/** Gemeinschaftsbauten auf der Karte. Sie entstehen zwischen from und to gemeinsamen Life Points in vier Schritten. */
export const WORKS: { id: string; name: string; from: number; to: number; x: number; y: number }[] = [
  { id: 'bank', name: 'Eine Bank mit Aussicht', from: 40_000, to: 150_000, x: .395, y: .655 },
  { id: 'steg', name: 'Der Steg am See', from: 250_000, to: 700_000, x: .435, y: .722 },
  { id: 'schuppen', name: 'Das Bootshaus', from: 1_000_000, to: 2_200_000, x: .755, y: .815 },
  { id: 'muehle', name: 'Die Mühle auf dem Hügel', from: 3_000_000, to: 6_000_000, x: .505, y: .60 },
  { id: 'sauna', name: 'Die Hütte am Bergsee', from: 7_500_000, to: 12_000_000, x: .255, y: .305 },
  { id: 'turm', name: 'Der Aussichtsturm', from: 15_000_000, to: 25_000_000, x: .075, y: .50 },
  { id: 'kapelle', name: 'Das Haus der Lieder', from: 32_000_000, to: 50_000_000, x: .78, y: .635 },
  { id: 'sternwarte', name: 'Die kleine Sternwarte', from: 65_000_000, to: 100_000_000, x: .755, y: .165 },
]
/** Schwellen, ab denen die Landschaft sichtbar reicher wird (Blumen, Wege, Kleinigkeiten) */
export const BLOOM = [0, 50_000, 250_000, 1_000_000, 3_000_000, 8_000_000, 20_000_000, 50_000_000, 100_000_000]
export const CAIRN_STEP = 100_000      // eigene Life Points je Stein im persönlichen Steinmännchen
export type FindId = 'blume' | 'feder' | 'blatt' | 'zapfen' | 'kastanie' | 'muschel' | 'schnecke' | 'stein' | 'klee' | 'knopf' | 'glas' | 'beere'
export const FINDS: Record<FindId, { label: string; name: string; seasons: string; w: number }> = {
  blume: { label: 'Blume', name: 'eine Blume', seasons: 'fruehling sommer', w: 5 }, feder: { label: 'Feder', name: 'eine Feder', seasons: 'fruehling sommer herbst winter', w: 4 }, blatt: { label: 'Buntes Blatt', name: 'ein buntes Blatt', seasons: 'herbst', w: 6 }, zapfen: { label: 'Zapfen', name: 'einen Zapfen', seasons: 'herbst winter', w: 4 }, kastanie: { label: 'Kastanie', name: 'eine Kastanie', seasons: 'herbst', w: 5 }, muschel: { label: 'Muschel', name: 'eine Muschel', seasons: 'fruehling sommer', w: 3 },
  schnecke: { label: 'Schneckenhaus', name: 'ein leeres Schneckenhaus', seasons: 'fruehling sommer herbst', w: 2 }, stein: { label: 'Glatter Stein', name: 'einen glatten Stein', seasons: 'fruehling sommer herbst winter', w: 4 }, beere: { label: 'Beerenzweig', name: 'einen Zweig mit Beeren', seasons: 'herbst winter', w: 4 }, klee: { label: 'Vierblättriges Kleeblatt', name: 'ein vierblättriges Kleeblatt', seasons: 'fruehling sommer', w: .5 }, knopf: { label: 'Alter Knopf', name: 'einen alten Knopf', seasons: 'fruehling sommer herbst winter', w: .7 }, glas: { label: 'Runde Scherbe', name: 'eine rund geschliffene Scherbe', seasons: 'sommer herbst winter', w: .7 },
}
/** Arten, die selten zu Besuch kommen */
export const GUESTS = ['fuchs', 'otter', 'eichhoernchen', 'waschbaer', 'baer', 'roterpanda', 'capybara', 'pinguin', 'alpaka', 'frosch', 'igel', 'koala']
/** Standort eures Baums auf der Karte */
export const TREE_MAP = { x: .318, y: .598 }
