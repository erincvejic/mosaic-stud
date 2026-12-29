import { expect, test } from 'vitest';
import { applyCrop, centredView, clampView, cropRect, maxZoom } from '../src/core/crop';
import { gradient } from './helpers';

const photo = { width: 1024, height: 768 };

test('the crop box always has the canvas shape and stays inside the photo', () => {
  for (const studs of [{ width: 48, height: 48 }, { width: 48, height: 64 }, { width: 128, height: 8 }, { width: 50, height: 37 }])
    for (const zoom of [0.1, 1, 1.7, 99])
      for (const [cx, cy] of [[-500, -500], [512, 384], [5000, 5000]]) {
        const r = cropRect({ cx, cy, zoom }, photo, studs);
        expect(r.width / r.height).toBeCloseTo(studs.width / studs.height, 9);
        expect(r.x).toBeGreaterThanOrEqual(-1e-9);
        expect(r.y).toBeGreaterThanOrEqual(-1e-9);
        expect(r.x + r.width).toBeLessThanOrEqual(photo.width + 1e-9);
        expect(r.y + r.height).toBeLessThanOrEqual(photo.height + 1e-9);
      }
});

test('zoom stops at 4 photo pixels per stud', () => {
  const studs = { width: 48, height: 48 };
  expect(cropRect({ cx: 500, cy: 300, zoom: 99 }, photo, studs).width).toBeCloseTo(192, 9);
  expect(maxZoom({ width: 100, height: 100 }, studs)).toBe(1);
});

test('changing size and back keeps an unzoomed crop at its largest', () => {
  const a = { width: 48, height: 48 };
  const b = { width: 48, height: 64 };
  const back = clampView(clampView(centredView(photo), photo, b), photo, a);
  expect(cropRect(back, photo, a).height).toBeCloseTo(768, 9);
});

test('cropping copies the right pixels and keeps part-pixel edges', () => {
  const image = gradient(20, 10);
  const { image: out, region } = applyCrop(image, { x: 3.5, y: 2, width: 4, height: 4 }, null);
  expect([out.width, out.height]).toEqual([5, 4]);
  expect(region).toEqual({ x: 0.5, y: 0, width: 4, height: 4 });
  expect([...out.data.slice(0, 4)]).toEqual([...image.data.slice((2 * 20 + 3) * 4, (2 * 20 + 4) * 4)]);
});
