/** Kerntypen. Der Spielstand ist eine reine Funktion aus (Ereignislog, Schritttage, Uhrzeit). */
export type Sex = 'w' | 'm'
export type Trait = 'neugierig' | 'verschlafen' | 'verspielt' | 'schüchtern' | 'frech' | 'verfressen' | 'anhänglich' | 'unabhängig'
export type PatternId = 'uni' | 'flecken' | 'streifen' | 'tupfen' | 'sattel' | 'maske'
export interface Genes {
  coat: number        // Index in species.coats; >= 100 = seltene Variante
  eye: number         // Index in EYE_COLORS
  pattern: PatternId
  patternSeed: number // Lage der Flecken, individuell
  body: number        // -1 schlank … 1 rund
  ear: number         // -1 klein … 1 groß
  mark: number        // 0..1 Ausprägung des artspezifischen Merkmals (Mähne, Hörner, Kiemen …)
  hue: number         // -1..1 leichte individuelle Farbverschiebung
  /** verdeckt weitergegebene Anlagen */
  hidden: { coat: number; pattern: PatternId; eye: number }
}
export interface Pet {
  id: string; species: string; name: string; sex: Sex; genes: Genes; trait: Trait
  favFood: string; favPlay: Play; bornAt: number; bornTotal: number; baseSteps: number
  parents: [string, string] | null; habitat: string; stageFloor: number
  bond: Record<string, number>; plays: number; wear: string | null
  last: Partial<Record<Care, { by: string; at: number; item?: string }>>
  recent: { k: Care; at: number }[]      // für Zustand, letzte 14 Tage
  stages: Record<number, number>         // Stufe -> Zeitpunkt
  litters: number; origin: 'adoption' | 'geburt' | 'zuzug'
}
export type Care = 'pet' | 'feed' | 'play' | 'care' | 'rest'
export type Play = 'ball' | 'verstecken' | 'suchen' | 'klettern' | 'tanzen' | 'planschen'
export interface Placement { id: string; item: string; habitat: string; x: number; y: number; flip: boolean; by: string; at?: number }
export interface Offspring { id: string; petId: string; mateId: string; startTotal: number; startAt: number; count: number; born: boolean }
export interface Member { id: string; name: string; goal: number; joinedAt: number; tint: string; pauses: { from: string; to: string | null; reason: 'urlaub' | 'krank' }[]; left?: boolean; leftLP?: number }
export interface ChatMsg { id: string; by: string; at: number; text?: string; photo?: string; gift?: { item: string; opened: boolean } }
export interface Note { id: string; by: string; at: number; text: string; read: boolean }
export interface JournalEntry { id: string; at: number; kind: 'geburt' | 'wachstum' | 'landschaft' | 'spaziergang' | 'foto' | 'nachricht' | 'erinnerung' | 'zuzug' | 'meilenstein'; title: string; text?: string; photo?: string; pet?: string; by?: string }

export interface GameEvent<T extends EventType = EventType> { id: string; type: T; at: number; by: string; seq?: number; data: EventData[T] }
export interface NewPet { id: string; species: string; name: string; sex: Sex; genes: Genes; trait: Trait; favFood: string; favPlay: Play }
export interface EventData {
  join: { name: string; goal: number; tint: string }
  member: { name?: string; goal?: number; tint?: string }
  leave: { lp: number }
  pause: { on: boolean; day: string; reason: 'urlaub' | 'krank' }
  adopt: { pet: NewPet; habitat: string; total: number }
  rename: { pet: string; name: string }
  act: { pet: string; kind: Care; item?: string; play?: Play; n?: number }
  wear: { pet: string; item: string | null }
  movePet: { pet: string; habitat: string }
  buy: { item: string; n: number }
  place: { id: string; item: string; habitat: string; x: number; y: number; flip: boolean }
  move: { id: string; x: number; y: number; flip: boolean }
  unplace: { id: string }
  habitat: { id: string; total: number }
  expect: { pet: string; mate: { id: string } | { pet: NewPet }; total: number }
  birth: { of: string; kids: NewPet[]; total: number }
  stage: { pet: string; stage: number }
  milestone: { key: string; title: string; lp: number; walk?: boolean }
  retag: { workout: string; sport: string }
  chat: { text?: string; photo?: string }
  unchat: { id: string }
  gift: { item: string; text?: string }
  open: { id: string }
  note: { text: string }
  noteRead: { id: string }
  memory: { title: string; text?: string; photo?: string }
  unmemory: { id: string }
}
export type EventType = keyof EventData

/** Ein Training. id = HealthKit-UUID oder eigene ID bei manueller Eingabe; steps = Schritte im selben Zeitraum. */
export interface Workout { id: string; user: string; sport: string; start: number; end: number; mins?: number; day?: string; dist?: number; steps?: number; source: string; manual?: boolean }
/** Ein Tag einer Person. Immer ein ABSOLUTER Wert, nie ein Zuwachs: erneutes Senden kann nicht doppelt zählen. */
export interface StepDay { user: string; day: string; steps: number; hours?: number[] }

export interface World {
  members: Record<string, Member>; pets: Record<string, Pet>; order: string[]
  inventory: Record<string, number>; placements: Record<string, Placement>
  habitats: Record<string, number>; expecting: Record<string, Offspring>
  spent: number; earned: number; milestones: Record<string, { at: number; title: string; lp: number }>
  chat: ChatMsg[]; notes: Note[]; journal: JournalEntry[]
  retags: Record<string, string>
  legacyLP: number; createdAt: number; seen: Record<string, 1>
  rejected: { id: string; reason: string }[]
}
