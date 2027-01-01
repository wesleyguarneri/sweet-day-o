// Every map in the game. To switch, change ACTIVE_MAP: everyone in an online
// room must be on the same one.

import type { MapData } from './MapData.ts';
import { buildOrchardMap, MENU_TOUR } from './OrchardLayout.ts';
import { buildVillageMap, VILLAGE_TOUR } from './VillageLayout.ts';

export interface MapEntry {
  build(): MapData;
  /** Stops of the start menu's camera tour (tiles). */
  tour: readonly (readonly [number, number])[];
}

export const MAPS = {
  /** The first map: hedge lanes, farm and orchards. Kept as a backup. */
  orchard: { build: buildOrchardMap, tour: MENU_TOUR },
  /** Made from the hand-drawn sketch. */
  village: { build: buildVillageMap, tour: VILLAGE_TOUR },
} satisfies Record<string, MapEntry>;

export type MapId = keyof typeof MAPS;

export const ACTIVE_MAP: MapId = 'village';
