import { expect, test } from 'vitest';
import { averageCells, findBackground } from '../src/core/cells';
import { makeImage } from './helpers';

const all = (width: number, height: number) => ({ x: 0, y: 0, width, height });

test('averages in linear light, not raw sRGB', () => {
  const image = makeImage(2, 1, (x) => (x ? [255, 255, 255] : [0, 0, 0]));
  expect(averageCells({ image, region: all(2, 1), mask: null }, { width: 1, height: 1 }).colours[0]).toBeCloseTo(0.5, 9);
});

test('pixels shared by two cells count in proportion', () => {
  const image = makeImage(3, 1, (x) => (x === 0 ? [255, 255, 255] : [0, 0, 0]));
  const cells = averageCells({ image, region: all(3, 1), mask: null }, { width: 2, height: 1 }).colours;
  expect(cells[0]).toBeCloseTo(2 / 3, 9);
  expect(cells[3]).toBeCloseTo(0, 9);
});

test('photos smaller than the canvas still fill every cell', () => {
  const image = makeImage(3, 3, () => [255, 0, 0]);
  const cells = averageCells({ image, region: all(3, 3), mask: null }, { width: 128, height: 128 }).colours;
  expect(cells.every((v, i) => Math.abs(v - (i % 3 ? 0 : 1)) < 1e-9)).toBe(true);
});

test('removed pixels are ignored, and a cell is background when more than half is removed', () => {
  const image = makeImage(4, 3, (x) => (x % 4 === 0 ? [255, 0, 0] : [0, 0, 255]));
  const share = (removed: number[]) => {
    const mask = Uint8Array.from({ length: 12 }, (_, i) => (removed.includes(i % 4) ? 1 : 0));
    return averageCells({ image, region: all(4, 3), mask }, { width: 1, height: 1 });
  };
  expect([...share([1, 2, 3]).colours]).toEqual([1, 0, 0]);
  expect([...findBackground(share([1, 2, 3]).kept)]).toEqual([1]);
  expect([...findBackground(share([2, 3]).kept)]).toEqual([0]); // exactly half stays
  expect([...findBackground(share([0, 1, 2, 3]).kept)]).toEqual([1]);
});
