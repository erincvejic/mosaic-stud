import { expect, test } from 'vitest';
import { maxPatchSize, mergePatches } from '../src/core/patches';

const run = (rows: string[], max: number) => {
  const width = rows[0].length;
  const read = (c: string) => (c === '.' ? -1 : Number(c));
  const cells = Int16Array.from([...rows.join('')].map(read));
  const out = [...mergePatches(cells, { width, height: rows.length }, max)];
  return rows.map((_, r) => out.slice(r * width, (r + 1) * width).map((v) => (v < 0 ? '.' : v)).join(''));
};

test('merges small patches into the colour they touch most', () => {
  expect(run(['1111', '1211', '1133', '1133'], 1)).toEqual(['1111', '1111', '1133', '1133']);
  expect(run(['1111', '1221', '1111'], 1)).toEqual(['1111', '1221', '1111']);
  expect(run(['1111', '1221', '1111'], 2)).toEqual(['1111', '1111', '1111']);
});

test('ties go to the first colour in the palette', () => {
  expect(run(['22333', '22433', '22333'].map((r) => r), 1)[1][2]).toBe('3');
  expect(run(['55722'], 1)).toEqual(['55222']);
});

test('never merges into or changes the background', () => {
  expect(run(['...', '.1.', '...'], 9)).toEqual(['...', '.1.', '...']);
  expect(run(['..2', '.12', '..2'], 1)).toEqual(['..2', '.22', '..2']);
});

test('no patches are merged at Detail 100, and more as it falls', () => {
  const studs = { width: 48, height: 48 };
  const sizes = [100, 70, 40, 0].map((d) => maxPatchSize(d, studs));
  expect(sizes[0]).toBe(0);
  expect(sizes).toEqual([...sizes].sort((a, b) => a - b));
  expect(sizes[3]).toBe(24);
});
