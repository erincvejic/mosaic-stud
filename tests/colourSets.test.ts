import { expect, test } from 'vitest';
import { baseplates, colourIndexes, palette, parseSets, presets } from '../src/colourSets';

test('presets and baseplates only name colours in the palette', () => {
  const names = palette.map((c) => c.name);
  for (const set of presets) {
    expect(set.colours.filter((c) => !names.includes(c))).toEqual([]);
    expect(colourIndexes(set).length).toBe(set.colours.length);
  }
  expect(baseplates.filter((c) => !names.includes(c))).toEqual([]);
  expect(presets.map((s) => s.colours.length)).toEqual([11, 4, 11, 7, 12, 10, 25]);
});

test('damaged saved sets are ignored', () => {
  const good = { name: 'Mine', colours: ['Red', 'Blue'] };
  const bad = [null, 3, { name: 'x' }, { name: 'y', colours: ['Nope', 'Red'] }];
  expect(parseSets(JSON.stringify([...bad, good]))).toEqual([good]);
  expect(parseSets('not json')).toEqual([]);
  expect(parseSets('{}')).toEqual([]);
  expect(parseSets(null)).toEqual([]);
});
