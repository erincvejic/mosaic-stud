import { EMPTY, type Colour } from './match';
import type { Mosaic } from './pipeline';
import type { Rect } from './crop';

export const SECTION_SIZE = 16;
export const SPARE_CHOICES = [0, 5, 10] as const;

/** One line of the parts list. */
export interface Part {
  /** The number printed in the building plan. */
  number: number;
  /** Palette position. */
  colour: number;
  count: number;
}

export interface Section extends Rect {
  number: number;
  parts: Part[];
}

export interface Plan {
  mosaic: Mosaic;
  parts: Part[];
  /** Number to print in each cell, or 0 where the cell is empty. */
  numbers: Uint16Array;
  sections: Section[];
  sectionsAcross: number;
  pieces: number;
  empty: number;
}

/** Extra pieces for a colour, rounded up. */
export function spares(count: number, percent: number): number {
  return Math.ceil((count * percent) / 100);
}

/** Counts the parts and splits the mosaic into sections, numbered left to right, top to bottom. */
export function makePlan(mosaic: Mosaic): Plan {
  const { width, height, cells } = mosaic;

  const count = (area: Rect) => {
    const counts = new Map<number, number>();
    for (let y = area.y; y < area.y + area.height; y++)
      for (let x = area.x; x < area.x + area.width; x++) {
        const colour = cells[y * width + x];
        if (colour !== EMPTY) counts.set(colour, (counts.get(colour) ?? 0) + 1);
      }
    return [...counts].sort((a, b) => a[0] - b[0]);
  };

  const parts = count({ x: 0, y: 0, width, height }).map(([colour, n], i) => ({
    number: i + 1,
    colour,
    count: n,
  }));
  const numberOf = new Map(parts.map((p) => [p.colour, p.number]));

  const sections: Section[] = [];
  for (let y = 0; y < height; y += SECTION_SIZE)
    for (let x = 0; x < width; x += SECTION_SIZE) {
      const area = {
        x,
        y,
        width: Math.min(SECTION_SIZE, width - x),
        height: Math.min(SECTION_SIZE, height - y),
      };
      sections.push({
        ...area,
        number: sections.length + 1,
        parts: count(area).map(([colour, n]) => ({
          number: numberOf.get(colour)!,
          colour,
          count: n,
        })),
      });
    }

  const pieces = parts.reduce((sum, p) => sum + p.count, 0);
  return {
    mosaic,
    parts,
    numbers: Uint16Array.from(cells, (c) => numberOf.get(c) ?? 0),
    sections,
    sectionsAcross: Math.ceil(width / SECTION_SIZE),
    pieces,
    empty: cells.length - pieces,
  };
}

export const pieceName = (round: boolean) => (round ? '1x1 round' : '1x1 square');

export function partsCsv(
  { parts }: Plan,
  palette: readonly Colour[],
  sparePercent: number,
  round: boolean,
): string {
  const quote = (value: string | number) => {
    const text = String(value);
    return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
  };
  const rows = parts.map(({ number, colour, count }) => {
    const spare = spares(count, sparePercent);
    const { name, hex } = palette[colour];
    return [number, name, hex, pieceName(round), count, spare, count + spare];
  });
  const header = ['Number', 'Colour', 'Hex', 'Piece', 'Quantity', 'Spare', 'Quantity with spares'];
  return [header, ...rows].map((row) => row.map(quote).join(',')).join('\r\n') + '\r\n';
}
