import { expect, test } from 'vitest';
import { averageCells } from '../src/core/cells';
import { bilateral, smoothedCells } from '../src/core/smooth';
import { gradient, makeImage } from './helpers';

const size = { width: 20, height: 10 };
/** Dark on the left, light on the right, with a fine texture over both. */
const textured = Float64Array.from({ length: 600 }, (_, i) => {
  const cell = Math.floor(i / 3);
  const x = cell % 20;
  return (x < 10 ? 0.05 : 0.8) + ((x + Math.floor(cell / 20)) % 2 ? 0.01 : -0.01);
});

test('evens out texture but keeps strong edges', () => {
  const kept = new Float64Array(200).fill(1);
  const out = bilateral({ colours: textured, kept }, size, 0.5, 3);
  const at = (x: number) => out[(5 * 20 + x) * 3];
  expect(Math.abs(at(4) - at(5))).toBeLessThan(0.002);
  expect(at(9)).toBeLessThan(0.08);
  expect(at(10)).toBeGreaterThan(0.77);
});

test.each([
  { width: 16, height: 16 },
  { width: 80, height: 80 },
])('Detail 100 is a plain average, and just below it barely differs: %o', (studs) => {
  const image = gradient(301, 217);
  const cropped = { image, region: { x: 0.3, y: 0, width: 217, height: 217 }, mask: null };
  const plain = averageCells(cropped, studs);
  expect(smoothedCells(cropped, studs, 100)).toEqual(plain);
  smoothedCells(cropped, studs, 99.99).colours.forEach((v, i) =>
    expect(v).toBeCloseTo(plain.colours[i], 6),
  );
});

test('the removed background never bleeds into the subject', () => {
  const image = makeImage(160, 160, (x) => (x < 80 ? [200, 60, 50] : [190, 70, 60]));
  const mask = Uint8Array.from({ length: 160 * 160 }, (_, i) => (i % 160 < 80 ? 0 : 1));
  const cropped = { image, region: { x: 0, y: 0, width: 160, height: 160 }, mask };
  const { colours } = smoothedCells(cropped, { width: 16, height: 16 }, 0);
  expect(colours[7 * 3]).toBeCloseTo(colours[0], 9);
});
