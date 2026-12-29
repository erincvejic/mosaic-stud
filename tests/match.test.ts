import { expect, test } from 'vitest';
import { hexToRgb, SRGB_TO_LINEAR } from '../src/core/colour';
import { ditherCells, limitColours, matchCells } from '../src/core/match';
import { palette } from './helpers';

const none = (cells: number) => new Uint8Array(cells); // no background

test('ties go to the first colour in the palette, whatever order they are switched on', () => {
  const twins = [
    { name: 'First', hex: '#808080' },
    { name: 'Second', hex: '#808080' },
  ];
  expect(matchCells(new Float64Array([0.2, 0.2, 0.2]), none(1), twins, [1, 0])[0]).toBe(0);
});

test('needs at least one colour', () => {
  expect(() => matchCells(new Float64Array(3), none(1), palette, [])).toThrow();
});

test('drops the least-used colour first, and the later one when equal', () => {
  const wanted = [0, 0, 0, 1, 1, 2, 2, 3];
  const match = (enabled: readonly number[]) =>
    Int16Array.from(wanted, (c) => (enabled.includes(c) ? c : 0));
  expect([...limitColours(match, [0, 1, 2, 3], 3)]).toEqual([0, 0, 0, 1, 1, 2, 2, 0]);
  expect([...limitColours(match, [0, 1, 2, 3], 2)]).toEqual([0, 0, 0, 1, 1, 0, 0, 0]);
  // The background colour counts and is never dropped, even if nothing else uses it.
  expect([...limitColours(match, [0, 1, 2, 3, 4], 2, 4)]).toEqual([0, 0, 0, 0, 0, 0, 0, 0]);
});

test('dithering mixes colours to keep the overall shade', () => {
  const studs = { width: 40, height: 40 };
  const pair = [0, 3]; // White and Black
  const out = ditherCells(new Float64Array(4800).fill(0.5), none(1600), studs, palette, pair);
  const light = pair.map((i) => SRGB_TO_LINEAR[hexToRgb(palette[i].hex)[1]]);
  const mean = out.reduce((sum, c) => sum + (c === 0 ? light[0] : light[1]), 0) / 1600;
  expect(mean).toBeCloseTo(0.5, 1);
  expect(new Set(matchCells(new Float64Array(4800).fill(0.5), none(1600), palette, pair)).size).toBe(1);
});
