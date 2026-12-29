import { expect, test, vi } from 'vitest';
import { applyEdits } from '../src/core/edits';
import { EMPTY } from '../src/core/match';
import { buildMosaic } from '../src/core/pipeline';
import { makePlan } from '../src/core/plan';
import { readProject, writeProject } from '../src/project';
import { activeMask, currentSettings, restore, state, type State } from '../src/state';
import { gradient, palette } from './helpers';

const photo = gradient(200, 150);

function example(change: Partial<State> = {}): State {
  return {
    photo,
    studs: { width: 50, height: 37 },
    view: { cx: 93.123456789, cy: 71.1, zoom: 1.0123 },
    enabled: palette.map((_, i) => i).filter((i) => i !== 4),
    maxColours: 9,
    detail: 63,
    dither: false,
    adjustments: { brightness: 7, contrast: -12, saturation: 31 },
    pieces: { round: true, baseplate: 3 },
    background: {
      mask: Uint8Array.from({ length: 200 * 150 }, (_, i) => (i % 200 < 60 ? 1 : 0)),
      version: 5,
      showOriginal: false,
      fill: 16,
    },
    edits: new Map([[0, EMPTY], [7, 2], [1849, 0]]),
    ...change,
  };
}

/** What the app shows for the current state. */
const mosaicNow = () =>
  applyEdits(buildMosaic(state.photo!, activeMask(), currentSettings(state.photo!), palette), state.edits);

test('edits change only their own cells, and counts still add up', () => {
  const mosaic = { width: 3, height: 1, cells: Int16Array.from([1, 1, 1]) };
  const edited = applyEdits(mosaic, new Map([[0, 2], [2, EMPTY]]));
  expect([...edited.cells]).toEqual([2, 1, EMPTY]);
  expect([...mosaic.cells]).toEqual([1, 1, 1]);
  const plan = makePlan(edited);
  expect(plan.pieces + plan.empty).toBe(3);
});

test.each([
  ['plain', {}],
  ['dithered, no limit', { dither: true, maxColours: null, detail: 100 }],
  ['original background', { background: { ...example().background, showOriginal: true, fill: null } }],
  ['no mask or edits', { background: { mask: null, version: 0, showOriginal: false, fill: null }, edits: new Map() }],
] as [string, Partial<State>][])('a saved and reopened project gives an identical mosaic: %s', async (_name, change) => {
  restore(example(change));
  const before = mosaicNow();
  const text = await writeProject(state);
  restore(example({ photo: gradient(20, 20), studs: { width: 8, height: 8 }, edits: new Map() }));
  const { state: opened, missing } = await readProject(text);
  restore(opened);
  expect(missing).toEqual([]);
  expect(state.photo).toEqual(photo);
  expect(mosaicNow()).toEqual(before);
  expect(await writeProject(state)).toBe(text);
});

test('unusable files are refused with a clear message', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  const good = JSON.parse(await writeProject(example()));
  const open = (change: object) => readProject(JSON.stringify({ ...good, ...change }));
  await expect(readProject('hello')).rejects.toThrow('not a mosaic project');
  await expect(readProject('null')).rejects.toThrow('not a mosaic project');
  await expect(open({ version: 2 })).rejects.toThrow('newer version');
  for (const bad of [
    { studs: { width: 500, height: 5 } },
    { photo: { ...good.photo, width: 100 } },
    { photo: { ...good.photo, width: 201 } },
    { photo: { ...good.photo, pixels: '!!' } },
    { detail: 'high' },
    { edits: [[99999, 'White']] },
    { background: null },
    { colours: ['White', 'White', 'Black'] },
  ])
    await expect(open(bad), JSON.stringify(bad)).rejects.toThrow('damaged');
});

test('colours that have left the palette are reported', async () => {
  const text = (await writeProject(example())).replaceAll('"Tan"', '"Old Tan"');
  const { state: opened, missing } = await readProject(text);
  expect(missing).toEqual(['Old Tan']);
  expect(opened.enabled.length).toBe(example().enabled.length - 1);
});
