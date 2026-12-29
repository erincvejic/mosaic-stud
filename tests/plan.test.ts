import { expect, test } from 'vitest';
import { textColourOn } from '../src/core/colour';
import { EMPTY } from '../src/core/match';
import { makePlan, partsCsv, spares } from '../src/core/plan';
import { makePdf } from '../src/export/pdf';
import { palette } from './helpers';

/** A fixed pattern that uses `colours` colours, with some empty cells. */
function mosaicOf(width: number, height: number, colours = 7) {
  const cells = Int16Array.from({ length: width * height }, (_, i) =>
    i % 11 === 0 ? EMPTY : (i * 7 + Math.floor(i / width)) % colours,
  );
  return { width, height, cells };
}

const sum = (parts: { count: number }[]) => parts.reduce((t, p) => t + p.count, 0);

test.each([[48, 48, 9], [50, 37, 12], [8, 8, 1], [128, 128, 64], [17, 16, 2]])(
  '%i x %i: counts add up overall and across %i sections',
  (width, height, sectionCount) => {
    const mosaic = mosaicOf(width, height);
    const plan = makePlan(mosaic);
    expect(plan.sections.length).toBe(sectionCount);
    expect(sum(plan.parts) + plan.empty).toBe(width * height);
    for (const part of plan.parts) {
      const matching = plan.sections.flatMap((s) => s.parts.filter((p) => p.colour === part.colour));
      expect(sum(matching)).toBe(part.count);
      expect(matching.every((p) => p.number === part.number)).toBe(true);
    }
    const covered = new Uint8Array(width * height);
    for (const s of plan.sections)
      for (let y = s.y; y < s.y + s.height; y++)
        for (let x = s.x; x < s.x + s.width; x++) covered[y * width + x]++;
    expect(covered.every((n) => n === 1)).toBe(true);
    plan.numbers.forEach((n, i) =>
      expect(n === 0 ? EMPTY : plan.parts[n - 1].colour).toBe(mosaic.cells[i]),
    );
  },
);

test('spares round up for each colour', () => {
  expect([spares(100, 5), spares(101, 5), spares(1, 5), spares(1, 0), spares(30, 10)]).toEqual([5, 6, 1, 0, 3]);
});

test('the CSV keeps spares apart from the exact count', () => {
  const plan = makePlan({ width: 3, height: 1, cells: Int16Array.from([4, 4, 0]) });
  expect(partsCsv(plan, palette, 10, true)).toBe(
    'Number,Colour,Hex,Piece,Quantity,Spare,Quantity with spares\r\n' +
      '1,White,#FFFFFF,1x1 round,1,1,2\r\n2,Red,#C91A09,1x1 round,2,1,3\r\n',
  );
  expect(partsCsv(plan, [{ name: 'A, "b"', hex: '#000000' }, ...palette.slice(1)], 0, false)).toContain('"A, ""b"""');
});

test('numbers are readable on every colour', () => {
  expect(textColourOn('#FFFFFF')).toBe('#000000');
  expect(textColourOn('#05131D')).toBe('#FFFFFF');
  expect(textColourOn('#F2CD37')).toBe('#000000');
  expect(textColourOn('#0055BF')).toBe('#FFFFFF');
});

// The smallest valid picture, as the real one needs a browser.
const picture =
  'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wAALCAABAAEBAREA/8QAFAABAAAAAAAAAAAAAAAAAAAACf/EABQQAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQEAAD8AKp//2Q==';

test.each([['a4', 595.28, 841.89], ['letter', 612, 792]] as const)(
  'the PDF has every page at %s size, even with every colour and the largest canvas',
  async (paper, width, height) => {
    const plan = makePlan(mosaicOf(128, 128, 25));
    const blob = await makePdf(plan, palette, { paper, sparePercent: 5, round: false, picture });
    const pdf = await blob.text();
    expect(pdf.match(/\/Type \/Page\b/g)?.length).toBe(3 + 64);
    const box = /\/MediaBox \[0 0 ([\d.]+) ([\d.]+)/.exec(pdf);
    expect(Number(box?.[1])).toBeCloseTo(width, 0);
    expect(Number(box?.[2])).toBeCloseTo(height, 0);
  },
);
