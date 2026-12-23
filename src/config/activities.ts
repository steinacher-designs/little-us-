/**
 * LIFE POINTS — zentrale Umrechnung aller Bewegungsarten.
 * 1 Schritt = LP.perStep. Ein Training ist max(Minuten × perMin, Kilometer × perKm) wert; fehlt die Distanz, zählt die Dauer.
 * Kalorien, Puls, Gewicht und Intensität werden weder gelesen noch gewertet.
 */
export const LP = {
  perStep: 1,
  maxMinutes: 360,          // längere Aufzeichnungen (vergessene Uhr) zählen bis hierhin
  duplicateOverlap: 0.5,    // ab so viel zeitlicher Überdeckung gilt ein Training als dieselbe Einheit
  petMoodHours: 8,          // so lange spielt das Tier die letzte Aktivität nach
}
export type PetMood = 'run' | 'walk' | 'ride' | 'lift' | 'swim' | 'climb' | 'stretch' | 'slide' | 'kick' | 'dance' | 'rest' | 'joy'
export interface Sport { id: string; name: string; perMin: number; perKm?: number; mood: PetMood; icon: string; stepBased?: boolean; manual?: boolean; verb: string }
const a = (id: string, name: string, perMin: number, perKm: number, mood: PetMood, icon: string, verb: string, x: Partial<Sport> = {}): Sport => ({ id, name, perMin, perKm: perKm || undefined, mood, icon, verb, ...x })
const S = { stepBased: true }, M = { manual: true }
export const SPORTS: Sport[] = [
  a('gehen', 'Gehen', 100, 1300, 'walk', 'schuh', 'spaziert eine Runde mit', { ...S, ...M }),
  a('laufen', 'Laufen', 160, 1100, 'run', 'lauf', 'rennt eine Runde mit', { ...S, ...M }),
  a('rad', 'Radfahren', 110, 350, 'ride', 'rad', 'saust hinterher', M),
  a('mtb', 'Mountainbiken', 130, 450, 'ride', 'berg', 'hüpft über Wurzeln', M),
  a('kraft', 'Krafttraining', 100, 0, 'lift', 'hantel', 'stemmt ein Stöckchen', M),
  a('fitness', 'Fitnesstraining', 110, 0, 'joy', 'puls', 'macht Hampelmänner', M),
  a('schwimmen', 'Schwimmen', 140, 4500, 'swim', 'welle', 'paddelt in der Luft', M),
  a('wandern', 'Wandern', 110, 1500, 'walk', 'berg', 'erkundet den Weg', { ...S, ...M }),
  a('ski', 'Skifahren', 110, 0, 'slide', 'ski', 'rutscht den Hang hinunter', M),
  a('langlauf', 'Langlauf', 140, 900, 'slide', 'ski', 'gleitet durch die Spur', M),
  a('klettern', 'Klettern', 110, 0, 'climb', 'griff', 'klettert irgendwo hoch', M),
  a('yoga', 'Yoga', 80, 0, 'stretch', 'lotus', 'streckt sich ausgiebig', M),
  a('pilates', 'Pilates', 80, 0, 'stretch', 'lotus', 'dehnt sich mit', M),
  a('tennis', 'Tennis', 120, 0, 'kick', 'ball', 'jagt einem Ball nach', M),
  a('fussball', 'Fußball', 130, 0, 'kick', 'ball', 'dribbelt', M),
  a('rudern', 'Rudern', 130, 900, 'swim', 'welle', 'rudert mit den Pfoten', M),
  a('schlaeger', 'Schlägersport', 115, 0, 'kick', 'ball', 'jagt einem Ball nach', M),
  a('ballsport', 'Ballsport', 125, 0, 'kick', 'ball', 'will mitspielen', M),
  a('tanzen', 'Tanzen', 115, 0, 'dance', 'note', 'tanzt', M),
  a('kampfsport', 'Kampfsport', 120, 0, 'joy', 'puls', 'boxt in die Luft', M),
  a('eislaufen', 'Eis- & Rollsport', 115, 400, 'slide', 'ski', 'schlittert herum', M),
  a('wasser', 'Wassersport', 100, 0, 'swim', 'welle', 'träumt vom Wasser', M),
  a('turnen', 'Turnen', 110, 0, 'joy', 'puls', 'schlägt Purzelbäume', M),
  a('reiten', 'Reiten', 90, 0, 'ride', 'schuh', 'galoppiert', M),
  a('golf', 'Golf', 80, 0, 'walk', 'ball', 'sucht den Ball', { ...S, ...M }),
  a('rollstuhl', 'Rollstuhl', 130, 1500, 'ride', 'rad', 'saust mit', M),
  a('triathlon', 'Multisport', 150, 0, 'run', 'lauf', 'macht alles auf einmal', M),
  a('erholung', 'Dehnen & Erholung', 60, 0, 'rest', 'mond', 'ruht sich mit aus', M),
  a('andere', 'Andere Aktivität', 100, 0, 'joy', 'puls', 'freut sich mit', M),
]
export const SPORT: Record<string, Sport> = Object.fromEntries(SPORTS.map(s => [s.id, s]))
/** Kurzbefehle liefern die Trainingsart als Text in der iPhone-Sprache. Reihenfolge zählt: Spezielles vor Allgemeinem. */
const BY_NAME: [RegExp, string][] = [
  [/mountain|mtb/i, 'mtb'], [/triathlon|multisport|swim ?bike ?run/i, 'triathlon'], [/handbike|hand cycl|cycl|rad(fahren|sport|eln)?\b|fahrrad|bik(e|ing)/i, 'rad'], [/kraft|strength|core|rumpf/i, 'kraft'], [/rollstuhl|wheelchair/i, 'rollstuhl'],
  [/langlauf|cross.?country ski/i, 'langlauf'], [/eislauf|skat|curling/i, 'eislaufen'], [/snowboard|ski|schnee|snow/i, 'ski'], [/wander|hik/i, 'wandern'], [/rudern|row|paddl/i, 'rudern'], [/tischtennis|table tennis|badminton|squash|racquet|pickle|padel/i, 'schlaeger'], [/tennis/i, 'tennis'],
  [/american football|australian football|rugby|basketball|volleyball|handball|hockey|baseball|softball|cricket|lacrosse|disc|frisbee/i, 'ballsport'], [/fußball|fussball|soccer|football/i, 'fussball'], [/kletter|climb(ing)?$/i, 'klettern'], [/treppe|stair|step|ellip|cross|hiit|intervall|interval|cardio|jump|seil|fitness|functional|gymnastik/i, 'fitness'],
  [/wasser.?ball|water polo|schwimm|swim|wasserfitness|water fitness/i, 'schwimmen'], [/segel|sail|surf|wassersport|water sport|tauch|div/i, 'wasser'], [/yoga|tai chi|mind/i, 'yoga'], [/pilates|barre|flexib/i, 'pilates'], [/tanz|danc/i, 'tanzen'], [/box|kampf|martial|wrestl|ring(en)?\b|fecht|fenc/i, 'kampfsport'], [/turnen|gymnast/i, 'turnen'], [/reit|equest/i, 'reiten'], [/golf/i, 'golf'],
  [/dehn|cool.?down|recovery|erholung|vorbereitung|preparation|stretch/i, 'erholung'], [/geh|spazier|walk/i, 'gehen'], [/lauf|run|jog|track/i, 'laufen'],
]
export const sportFromName = (t: string) => SPORT[t] ? t : BY_NAME.find(([r]) => r.test(t))?.[1] ?? 'andere'
/** HealthKit kennt keinen eigenen Typ für Mountainbiken: antippen und umordnen. „rad-tag“ = Radfahrdistanz eines ganzen Tages. */
export const normalizeSport = (s: string) => s === 'rad-tag' ? 'rad' : s.startsWith('name:') ? sportFromName(s.slice(5)) : SPORT[s] ? s : 'andere'
