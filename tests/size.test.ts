import { expect, test } from 'vitest';
import { describeSize, fitWithin, isValidStuds } from '../src/core/size';

test('48x48 is 38.4 x 38.4 cm and 2,304 cells', () => {
  expect(describeSize({ width: 48, height: 48 })).toEqual({
    widthCm: 38.4,
    heightCm: 38.4,
    cells: 2304,
  });
});

test('custom sizes are whole numbers from 8 to 128', () => {
  expect([8, 50, 128].every(isValidStuds)).toBe(true);
  expect([7, 129, 48.5, NaN, 0, -8].some(isValidStuds)).toBe(false);
});

test('the working copy is at most 1024 px and never enlarged', () => {
  expect(fitWithin({ width: 4032, height: 3024 }, 1024)).toEqual({ width: 1024, height: 768 });
  expect(fitWithin({ width: 300, height: 200 }, 1024)).toEqual({ width: 300, height: 200 });
  expect(fitWithin({ width: 5000, height: 1 }, 1024)).toEqual({ width: 1024, height: 1 });
});
