import { hexToOklab, hexToRgb, linearToOklab, SRGB_TO_LINEAR, type Triple } from './colour';
import type { Size } from './size';

export interface Colour {
  name: string;
  hex: string;
}

/** Finds a palette position for every cell, using only the enabled colours. */
export type Matcher = (enabled: readonly number[]) => Int16Array;

/** Marks a cell with no piece: removed background, or a cell left empty. */
export const EMPTY = -1;

/** Differences smaller than this are rounding noise, so they count as a tie. */
const TIE = 1e-9;

interface Candidate {
  index: number;
  lab: Triple;
}

function candidatesFor(palette: readonly Colour[], enabled: readonly number[]): Candidate[] {
  if (enabled.length === 0) throw new Error('At least one colour must be switched on.');
  return [...enabled]
    .sort((a, b) => a - b)
    .map((index) => ({ index, lab: hexToOklab(palette[index].hex) }));
}

function nearest([l, a, b]: Triple, candidates: Candidate[]): number {
  let best = Infinity;
  let found = candidates[0].index;
  for (const { index, lab } of candidates) {
    const distance = (l - lab[0]) ** 2 + (a - lab[1]) ** 2 + (b - lab[2]) ** 2;
    if (distance < best - TIE) {
      best = distance;
      found = index;
    }
  }
  return found;
}

/**
 * Finds the nearest enabled colour for each cell by OKLab distance. The result holds positions in
 * `palette`, or EMPTY for background cells. Ties go to the colour that comes first in the palette.
 */
export function matchCells(
  cells: Float64Array,
  background: Uint8Array,
  palette: readonly Colour[],
  enabled: readonly number[],
): Int16Array {
  const candidates = candidatesFor(palette, enabled);
  const out = new Int16Array(cells.length / 3);
  for (let i = 0; i < out.length; i++)
    out[i] = background[i]
      ? EMPTY
      : nearest(linearToOklab(cells[i * 3], cells[i * 3 + 1], cells[i * 3 + 2]), candidates);
  return out;
}

/** Like `matchCells`, but passes each cell's colour error on to its neighbours (Floyd-Steinberg). */
export function ditherCells(
  cells: Float64Array,
  background: Uint8Array,
  studs: Size,
  palette: readonly Colour[],
  enabled: readonly number[],
): Int16Array {
  const candidates = candidatesFor(palette, enabled);
  const linear = palette.map(({ hex }) => hexToRgb(hex).map((v) => SRGB_TO_LINEAR[v]));
  const work = Float64Array.from(cells);
  const out = new Int16Array(cells.length / 3);
  const spread = [
    [1, 0, 7 / 16],
    [-1, 1, 3 / 16],
    [0, 1, 5 / 16],
    [1, 1, 1 / 16],
  ];
  for (let row = 0; row < studs.height; row++)
    for (let col = 0; col < studs.width; col++) {
      const i = row * studs.width + col;
      if (background[i]) {
        out[i] = EMPTY;
        continue;
      }
      // Keeping values in range stops errors building up when no colour is close.
      for (let c = 0; c < 3; c++) work[i * 3 + c] = Math.min(1, Math.max(0, work[i * 3 + c]));
      const [r, g, b] = work.subarray(i * 3, i * 3 + 3);
      out[i] = nearest(linearToOklab(r, g, b), candidates);
      for (const [dx, dy, share] of spread) {
        const x = col + dx;
        const y = row + dy;
        if (x < 0 || x >= studs.width || y >= studs.height) continue;
        const j = (y * studs.width + x) * 3;
        for (let c = 0; c < 3; c++)
          work[j + c] += (work[i * 3 + c] - linear[out[i]][c]) * share;
      }
    }
  return out;
}

/**
 * Matches the cells, then keeps dropping the least-used colour and rematching until no more than
 * `maxColours` are used. When two are used equally, the later one in the palette is dropped.
 * `reserved` is the background colour, if there is one: it always counts and is never dropped.
 */
export function limitColours(
  match: Matcher,
  enabled: readonly number[],
  maxColours: number,
  reserved: number | null = null,
) {
  let cells = match(enabled);
  for (;;) {
    const counts = new Map<number, number>();
    if (reserved !== null) counts.set(reserved, Infinity);
    for (const colour of cells)
      if (colour !== EMPTY) counts.set(colour, (counts.get(colour) ?? 0) + 1);
    if (counts.size <= Math.max(1, maxColours)) return cells;
    const mostUsedFirst = [...counts.keys()].sort(
      (a, b) => counts.get(b)! - counts.get(a)! || a - b,
    );
    cells = match(mostUsedFirst.slice(0, -1));
  }
}
