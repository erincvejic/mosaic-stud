import { hexToRgb } from '../src/core/colour';
import type { PixelImage } from '../src/core/crop';
import data from '../src/palette.json';

export const palette = data.colours;
export const classic = data.presets[0].colours.map((n) => palette.findIndex((c) => c.name === n));

export function makeImage(
  width: number,
  height: number,
  pixel: (x: number, y: number) => readonly [number, number, number],
): PixelImage {
  const image = { width, height, data: new Uint8ClampedArray(width * height * 4) };
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) image.data.set([...pixel(x, y), 255], (y * width + x) * 4);
  return image;
}

export const rgbOf = (index: number) => hexToRgb(palette[index].hex);

/** A varied but fixed test picture. */
export const gradient = (w: number, h: number) =>
  makeImage(w, h, (x, y) => [(x * 255) / w, (y * 255) / h, (x * 7 + y * 13) % 256]);
