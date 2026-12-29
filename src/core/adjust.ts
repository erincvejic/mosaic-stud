import type { PixelImage } from './crop';

/** Each value runs from -100 to 100. 0 means no change. */
export interface Adjustments {
  brightness: number;
  contrast: number;
  saturation: number;
}

export const NO_ADJUSTMENTS: Adjustments = { brightness: 0, contrast: 0, saturation: 0 };

export function adjustImage(image: PixelImage, adjustments: Adjustments): PixelImage {
  const { brightness, contrast, saturation } = adjustments;
  if (brightness === 0 && contrast === 0 && saturation === 0) return image;

  const slope = contrast < 0 ? 1 + contrast / 100 : 1 + contrast / 50;
  const tone = Float64Array.from({ length: 256 }, (_, v) => {
    const out = (v - 127.5) * slope + 127.5 + brightness * 1.275;
    return Math.min(255, Math.max(0, out));
  });
  const strength = 1 + saturation / 100;
  const { width, height, data: source } = image;
  const data = new Uint8ClampedArray(source.length);
  for (let p = 0; p < source.length; p += 4) {
    const r = tone[source[p]];
    const g = tone[source[p + 1]];
    const b = tone[source[p + 2]];
    const grey = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    data[p] = grey + (r - grey) * strength;
    data[p + 1] = grey + (g - grey) * strength;
    data[p + 2] = grey + (b - grey) * strength;
    data[p + 3] = source[p + 3];
  }
  return { width, height, data };
}
