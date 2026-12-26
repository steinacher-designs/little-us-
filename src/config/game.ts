/**
 * ZENTRALE SPIELKONFIGURATION — alle Schwellen und Spielregeln stehen hier.
 * Beide Geräte müssen dieselbe Konfiguration (= dieselbe App-Version) nutzen.
 */
export const GAME = {
  maxMembers: 6,                                  // Personen je Welt, wie in der Datenbank (max_members)
  /** Life Points sind Wachstum UND Währung: gesammelte LP lassen Tiere wachsen (nie weniger), das Guthaben ist ausgebbar. */
  startLP: 12_000,
  priceScale: 100,            // Listenpreise in items/species/habitats × diesen Faktor = LP
  defaultGoal: 7000,          // tägliches Ziel in Life Points, egal durch welche Bewegung
  goalRange: [1000, 25000] as const,

  /** Lebenszeit-LP eines Tieres, ab denen eine Stufe beginnt. „Elterntier“ zusätzlich nach erstem Nachwuchs. */
  stages: [
    { id: 'neugeboren', name: 'Neugeborenes', at: 0 },
    { id: 'baby', name: 'Baby', at: 15_000 },
    { id: 'kleinkind', name: 'Kleinkind', at: 70_000 },
    { id: 'jungtier', name: 'Jungtier', at: 220_000 },
    { id: 'heranwachsend', name: 'Heranwachsendes Tier', at: 600_000 },
    { id: 'ausgewachsen', name: 'Ausgewachsenes Tier', at: 1_500_000 },
    { id: 'eltern', name: 'Elterntier', at: 5_000_000 },
    { id: 'senior', name: 'Senior', at: 25_000_000 },
  ],

  offspring: {
    earlyEnabled: true,         // früher erster Nachwuchs erlaubt?
    earlyAt: 5_000_000,
    milestoneAt: 100_000_000,   // langfristiger Meilenstein, danach alle weiteren 100 Mio.
    durationLP: 150_000,     // gemeinsame LP bis zur Geburt / zum Schlupf
    minStage: 5,
    rareChance: 0.06,           // seltene Farbvariante pro Jungtier
    mutationChance: 0.12,
  },

  health: {
    windowDays: 14,             // betrachteter Zeitraum
    graceDays: 5,               // so lange nach Einzug immer gesund
    comfortable: 0.65,          // Anteil des Ziels, ab dem volle Punktzahl gilt
    activityWeight: 0.7,        // Rest: Fürsorge
    careWindowDays: 3,
    levels: [                   // Untergrenze -> Zustand
      { min: 0.78, id: 'strahlend', name: 'Strahlend' },
      { min: 0.58, id: 'gut', name: 'Gut' },
      { min: 0.42, id: 'muede', name: 'Etwas müde' },
      { min: 0.26, id: 'matt', name: 'Matt' },
      { min: 0, id: 'kraenklich', name: 'Kränklich' },
    ],
  },

  bond: { pet: 1, feed: 2, play: 3, care: 2, rest: 1, dailyCap: 12, full: 1500 },
  petThrottleMs: 20_000,

  rewards: { personalGoal: 1500, sharedGoal: 4000, week: 20_000 },
  /** Langfristige gemeinsame Meilensteine (gesammelte LP -> Bonus-LP aufs Guthaben). */
  longTerm: [
    [10_000, 4000], [50_000, 10_000], [100_000, 15_000], [250_000, 25_000], [500_000, 40_000], [1_000_000, 70_000],
    [2_500_000, 100_000], [5_000_000, 180_000], [10_000_000, 300_000], [25_000_000, 600_000], [50_000_000, 1_000_000],
    [100_000_000, 2_000_000], [250_000_000, 4_000_000], [500_000_000, 8_000_000], [1_000_000_000, 15_000_000],
  ] as [number, number][],

  chat: { maxText: 1000, maxPhotoEdge: 1280 },
  backup: { keepDays: 7 },
} as const

export const EYE_COLORS = ['#171717', '#2b1c14', '#1d2a33', '#4a3216', '#2d3a22'] as const
