import data from './palette.json';

export interface ColourSet {
  name: string;
  colours: string[];
}

const STORAGE_KEY = 'brick-mosaic-planner.colour-sets';

export const palette = data.colours;
export const presets: readonly ColourSet[] = data.presets;
export const baseplates: readonly string[] = data.baseplates;

/** Palette positions for a set, in palette order. Unknown names are ignored. */
export function colourIndexes(set: ColourSet): number[] {
  return palette.flatMap(({ name }, index) => (set.colours.includes(name) ? [index] : []));
}

export function sameColours(a: readonly number[], b: readonly number[]): boolean {
  return a.length === b.length && a.every((value, i) => value === b[i]);
}

/** Reads saved sets, leaving out anything damaged or no longer usable. */
export function parseSets(text: string | null): ColourSet[] {
  let saved: unknown;
  try {
    saved = JSON.parse(text ?? '[]');
  } catch {
    return [];
  }
  if (!Array.isArray(saved)) return [];
  return saved.filter(
    (set): set is ColourSet =>
      typeof set?.name === 'string' &&
      Array.isArray(set.colours) &&
      colourIndexes(set).length >= 2,
  );
}

export function loadSets(): ColourSet[] {
  try {
    return parseSets(localStorage.getItem(STORAGE_KEY));
  } catch {
    return []; // storage is blocked
  }
}

/** Returns false if the browser would not save. */
export function storeSets(sets: ColourSet[]): boolean {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(sets));
    return true;
  } catch {
    return false;
  }
}
