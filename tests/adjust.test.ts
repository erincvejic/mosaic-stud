import { expect, test } from 'vitest';
import { adjustImage, NO_ADJUSTMENTS } from '../src/core/adjust';
import { gradient, makeImage } from './helpers';

const grey = makeImage(1, 1, () => [100, 100, 100]);
const pixel = (image = grey, change = {}) => [
  ...adjustImage(image, { ...NO_ADJUSTMENTS, ...change }).data.slice(0, 3),
];

test('no adjustment leaves the picture alone', () => {
  const image = gradient(20, 20);
  expect(adjustImage(image, NO_ADJUSTMENTS)).toBe(image);
});

test('each slider moves the right way', () => {
  expect(pixel(grey, { brightness: 20 })[0]).toBeGreaterThan(100);
  expect(pixel(grey, { brightness: -20 })[0]).toBeLessThan(100);
  expect(pixel(grey, { contrast: 50 })[0]).toBeLessThan(100);
  expect(pixel(grey, { contrast: -50 })[0]).toBeGreaterThan(100);
  expect(pixel(grey, { saturation: 100 })).toEqual([100, 100, 100]);
});

test('lowest saturation gives grey', () => {
  const [r, g, b] = pixel(makeImage(1, 1, () => [200, 40, 90]), { saturation: -100 });
  expect(r).toBe(g);
  expect(g).toBe(b);
});
