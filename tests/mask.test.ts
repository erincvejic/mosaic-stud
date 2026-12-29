import { expect, test } from 'vitest';
import { maskFromCutOut, paintStroke, removedShare } from '../src/core/mask';

const size = { width: 20, height: 10 };

test('see-through pixels count as removed', () => {
  expect([...maskFromCutOut(Uint8Array.from([9, 9, 9, 0, 9, 9, 9, 127, 9, 9, 9, 128]))]).toEqual([1, 1, 0]);
});

test('a stroke paints everything between two points, and restore undoes it', () => {
  const mask = new Uint8Array(200);
  const area = paintStroke(mask, size, { x: 4, y: 5 }, { x: 16, y: 5 }, 2, 1);
  expect(area).toEqual({ x: 2, y: 3, width: 16, height: 4 });
  for (let x = 4; x < 16; x++) expect(mask[5 * 20 + x]).toBe(1);
  expect(mask[0]).toBe(0);
  paintStroke(mask, size, { x: 4, y: 5 }, { x: 16, y: 5 }, 2, 0);
  expect(removedShare(mask)).toBe(0);
});

test('painting past the edges is safe', () => {
  const mask = new Uint8Array(200);
  expect(paintStroke(mask, size, { x: -50, y: -50 }, { x: -40, y: -50 }, 3, 1)).toBeNull();
  paintStroke(mask, size, { x: -5, y: 5 }, { x: 30, y: 5 }, 50, 1);
  expect(removedShare(mask)).toBe(1);
});
