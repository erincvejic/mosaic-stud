import type { Mosaic } from './pipeline';

/** Cells changed by hand: position in the mosaic, and its new palette position or EMPTY. */
export type Edits = ReadonlyMap<number, number>;

export function applyEdits(mosaic: Mosaic, edits: Edits): Mosaic {
  if (edits.size === 0) return mosaic;
  const cells = mosaic.cells.slice();
  for (const [index, colour] of edits) if (index < cells.length) cells[index] = colour;
  return { ...mosaic, cells };
}
