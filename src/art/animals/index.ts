import type { Draw } from './kit'
import * as pets from './pets'
import * as farm from './farm'
import * as wild from './wild'
/** Registrierung: neue Tierart = Zeichenfunktion hier + Eintrag in config/species.ts */
export const ANIMALS: Record<string, Draw> = { ...pets, ...farm, ...wild }
