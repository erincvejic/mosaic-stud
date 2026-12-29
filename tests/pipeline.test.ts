import { describe, expect, test } from 'vitest';
import { NO_ADJUSTMENTS } from '../src/core/adjust';
import { centredView, cropRect } from '../src/core/crop';
import { buildMosaic, type MosaicSettings } from '../src/core/pipeline';
import { EMPTY } from '../src/core/match';
import { classic, gradient, makeImage, palette, rgbOf } from './helpers';

const everyColour = palette.map((_, i) => i);

function settingsFor(
  image: { width: number; height: number },
  width: number,
  height: number,
  change: Partial<MosaicSettings> = {},
): MosaicSettings {
  const studs = { width, height };
  const crop = cropRect(centredView(image), image, studs);
  return {
    studs, crop, enabled: classic, detail: 70, maxColours: 25, dither: false, background: null,
    adjustments: NO_ADJUSTMENTS, ...change,
  };
}

test.each([
  ['Classic basics', classic, false],
  ['every colour', everyColour, false],
  ['every colour, dithered', everyColour, true],
])('at Detail 100 palette colours map back exactly: %s', (_name, enabled, dither) => {
  const at = (col: number, row: number) => enabled[(col * 5 + row * 3) % enabled.length];
  const image = makeImage(500, 370, (x, y) => rgbOf(at(Math.floor(x / 10), Math.floor(y / 10))));
  const settings = settingsFor(image, 50, 37, { enabled, dither, detail: 100 });
  const expected = Array.from({ length: 50 * 37 }, (_, i) => at(i % 50, Math.floor(i / 50)));
  expect([...buildMosaic(image, null, settings, palette).cells]).toEqual(expected);
});

const image = gradient(400, 300);
const enabled = everyColour.filter((i) => palette[i].name !== 'Red');
const adjustments = { brightness: 10, contrast: 20, saturation: 40 };

for (const detail of [0, 70, 100])
  for (const dither of [false, true])
    for (const maxColours of [2, 5, 24])
      test(`detail ${detail}, dithering ${dither}, at most ${maxColours} colours`, () => {
        const settings = settingsFor(image, 50, 37, { enabled, detail, dither, maxColours, adjustments });
        const mosaic = buildMosaic(image, null, settings, palette);
        expect(mosaic.cells.length).toBe(50 * 37);
        expect([...mosaic.cells].every((c) => enabled.includes(c))).toBe(true);
        expect(new Set(mosaic.cells).size).toBeLessThanOrEqual(maxColours);
        expect(buildMosaic(image, null, settings, palette)).toEqual(mosaic);
      });

describe('removed background', () => {
  // Keep a circle in the middle.
  const mask = Uint8Array.from({ length: 400 * 300 }, (_, i) =>
    Math.hypot((i % 400) - 200, Math.floor(i / 400) - 150) < 90 ? 0 : 1,
  );
  const cellsFor = (change: Partial<MosaicSettings>, m: Uint8Array | null = mask) => [
    ...buildMosaic(image, m, settingsFor(image, 50, 37, change), palette).cells,
  ];
  const empties = (cells: number[]) => cells.filter((c) => c === EMPTY).length;
  const outside = empties(cellsFor({ detail: 100 }));

  test('is left empty when no colour is chosen', () => {
    const circle = Math.PI * (90 / 8) ** 2; // each stud is 8 pixels wide
    expect(Math.abs(50 * 37 - outside - circle)).toBeLessThan(10);
    expect(cellsFor({}, null)).not.toContain(EMPTY);
  });

  for (const dither of [false, true])
    test(`keeps its shape at every detail level, dithering ${dither}`, () => {
      const shape = (cells: number[]) => cells.map((c) => c === EMPTY);
      const full = shape(cellsFor({ detail: 100, dither }));
      expect(shape(cellsFor({ detail: 0, dither }))).toEqual(full);
    });

  test('takes the chosen colour, which counts towards the maximum', () => {
    const pink = palette.findIndex((c) => c.name === 'Bright Pink');
    const cells = cellsFor({ enabled: everyColour, background: pink, maxColours: 3 });
    expect(cells).not.toContain(EMPTY);
    expect(cells.filter((c) => c === pink).length).toBeGreaterThanOrEqual(outside);
    expect(new Set(cells).size).toBeLessThanOrEqual(3);
  });

  test('a fully removed photo still works', () => {
    const everything = new Uint8Array(400 * 300).fill(1);
    expect(empties(cellsFor({}, everything))).toBe(50 * 37);
    expect(new Set(cellsFor({ background: 0 }, everything))).toEqual(new Set([0]));
  });
});
