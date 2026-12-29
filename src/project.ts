import { baseplates, palette } from './colourSets';
import type { Adjustments } from './core/adjust';
import type { PixelImage } from './core/crop';
import { EMPTY } from './core/match';
import { isValidStuds } from './core/size';
import { MIN_COLOURS, type State } from './state';

const APP = 'brick-mosaic-planner';
const VERSION = 1;
const MAX_SIDE = 1024;

/** An error whose message is written for the user. */
export class ProjectError extends Error {}

export interface OpenedProject {
  state: State;
  /** Colours the project uses that are no longer in palette.json. */
  missing: string[];
}

// The photo is stored exactly, not as a JPEG, so a reopened project gives the same mosaic.

async function collect(stream: ReadableStream<Uint8Array>, limit: number): Promise<Uint8Array> {
  const out = new Uint8Array(limit);
  const reader = stream.getReader();
  let length = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    if (length + value.length > limit) {
      await reader.cancel();
      throw new Error('Too much data');
    }
    out.set(value, length);
    length += value.length;
  }
  return out.subarray(0, length);
}

async function pack(bytes: Uint8Array): Promise<string> {
  const stream = new Blob([new Uint8Array(bytes)]).stream().pipeThrough(new CompressionStream('deflate'));
  const packed = await collect(stream, bytes.length * 2 + 1024);
  let text = '';
  for (let i = 0; i < packed.length; i += 8192)
    text += String.fromCharCode(...packed.subarray(i, i + 8192));
  return btoa(text);
}

async function unpack(text: unknown, length: number): Promise<Uint8Array> {
  if (typeof text !== 'string') throw new Error('Missing data');
  const packed = Uint8Array.from(atob(text), (c) => c.charCodeAt(0));
  const stream = new Blob([packed]).stream().pipeThrough(new DecompressionStream('deflate'));
  const bytes = await collect(stream, length);
  if (bytes.length !== length) throw new Error('Data is the wrong size');
  return bytes;
}

/** Red, green and blue as differences from the pixel before, which compresses much better. */
function toDifferences({ data }: PixelImage): Uint8Array {
  const out = new Uint8Array((data.length / 4) * 3);
  for (let i = 0; i < data.length / 4; i++)
    for (let c = 0; c < 3; c++)
      out[i * 3 + c] = data[i * 4 + c] - (i > 0 ? data[(i - 1) * 4 + c] : 0);
  return out;
}

function fromDifferences(bytes: Uint8Array): Uint8ClampedArray {
  const data = new Uint8ClampedArray((bytes.length / 3) * 4);
  for (let i = 0; i < bytes.length / 3; i++) {
    for (let c = 0; c < 3; c++)
      data[i * 4 + c] = (bytes[i * 3 + c] + (i > 0 ? data[(i - 1) * 4 + c] : 0)) & 255;
    data[i * 4 + 3] = 255;
  }
  return data;
}

/** Turns everything needed to rebuild the mosaic into JSON. Colours are saved by name. */
export async function writeProject(state: State): Promise<string> {
  const { photo, background, pieces } = state;
  if (!photo) throw new Error('No photo');
  const name = (colour: number | null) =>
    colour === null || colour === EMPTY ? null : palette[colour].name;
  return JSON.stringify({
    app: APP,
    version: VERSION,
    studs: state.studs,
    crop: state.view,
    colours: state.enabled.map(name),
    maxColours: state.maxColours,
    detail: state.detail,
    dither: state.dither,
    adjustments: state.adjustments,
    pieces: { round: pieces.round, baseplate: name(pieces.baseplate) },
    background: {
      fill: name(background.fill),
      showOriginal: background.showOriginal,
      mask: background.mask && (await pack(background.mask)),
    },
    edits: [...state.edits].map(([index, colour]) => [index, name(colour)]),
    photo: { width: photo.width, height: photo.height, pixels: await pack(toDifferences(photo)) },
  });
}

/** Reads a project file, checking every value, as the file may be damaged or edited by hand. */
export async function readProject(text: string): Promise<OpenedProject> {
  let file: any;
  try {
    file = JSON.parse(text);
  } catch {
    file = null;
  }
  if (file?.app !== APP) throw new ProjectError('That is not a mosaic project file.');
  if (file.version > VERSION)
    throw new ProjectError('This project was saved by a newer version of the app.');

  try {
    const missing = new Set<string>();
    const colour = (name: unknown): number | null => {
      if (name === null) return null;
      if (typeof name !== 'string') throw new Error('Bad colour');
      const index = palette.findIndex((c) => c.name === name);
      if (index < 0) missing.add(name);
      return index < 0 ? null : index;
    };
    const number = (value: unknown, min: number, max: number): number => {
      if (typeof value !== 'number' || !(value >= min && value <= max)) throw new Error('Bad number');
      return value;
    };
    const flag = (value: unknown): boolean => {
      if (typeof value !== 'boolean') throw new Error('Bad setting');
      return value;
    };

    const width = number(file.photo.width, 1, MAX_SIDE);
    const height = number(file.photo.height, 1, MAX_SIDE);
    if (!Number.isInteger(width) || !Number.isInteger(height)) throw new Error('Bad size');
    const studs = { width: file.studs.width, height: file.studs.height };
    if (!isValidStuds(studs.width) || !isValidStuds(studs.height)) throw new Error('Bad size');

    const enabled = (file.colours as unknown[])
      .map(colour)
      .filter((c): c is number => c !== null)
      .sort((a, b) => a - b);
    if (new Set(enabled).size !== enabled.length) throw new Error('Repeated colour');
    if (enabled.length < MIN_COLOURS)
      throw new ProjectError('This project uses colours that are no longer in the colour list.');

    const edits = new Map<number, number>();
    for (const [index, name] of file.edits as [unknown, unknown][]) {
      const cell = number(index, 0, studs.width * studs.height - 1);
      if (!Number.isInteger(cell)) throw new Error('Bad cell');
      const chosen = colour(name);
      if (name === null) edits.set(cell, EMPTY);
      else if (chosen !== null && enabled.includes(chosen)) edits.set(cell, chosen);
    }

    const { mask, showOriginal } = file.background;
    const fill = colour(file.background.fill);
    const removed = mask === null ? null : await unpack(mask, width * height);
    if (removed?.some((v) => v > 1)) throw new Error('Bad mask');
    const adjust = (key: keyof Adjustments) => number(file.adjustments[key], -100, 100);
    const maxColours =
      file.maxColours === null ? null : Math.round(number(file.maxColours, MIN_COLOURS, 1000));

    const state: State = {
      photo: { width, height, data: fromDifferences(await unpack(file.photo.pixels, width * height * 3)) },
      studs,
      view: {
        cx: number(file.crop.cx, 0, width),
        cy: number(file.crop.cy, 0, height),
        zoom: number(file.crop.zoom, 1, MAX_SIDE),
      },
      enabled,
      maxColours: maxColours !== null && maxColours >= enabled.length ? null : maxColours,
      detail: number(file.detail, 0, 100),
      dither: flag(file.dither),
      adjustments: {
        brightness: adjust('brightness'),
        contrast: adjust('contrast'),
        saturation: adjust('saturation'),
      },
      pieces: {
        round: flag(file.pieces.round),
        baseplate: colour(file.pieces.baseplate) ?? palette.findIndex((c) => c.name === baseplates[0]),
      },
      background: {
        mask: removed,
        version: 0,
        showOriginal: flag(showOriginal),
        fill: fill !== null && enabled.includes(fill) ? fill : null,
      },
      edits,
    };
    return { state, missing: [...missing] };
  } catch (error) {
    if (error instanceof ProjectError) throw error;
    console.error(error);
    throw new ProjectError('This project file is damaged and could not be opened.');
  }
}
