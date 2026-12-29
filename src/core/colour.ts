export type Triple = readonly [number, number, number];

/** Linear-light value for each 8-bit sRGB value. */
export const SRGB_TO_LINEAR: Float64Array = Float64Array.from({ length: 256 }, (_, i) => {
  const c = i / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
});

export function hexToRgb(hex: string): Triple {
  if (!/^#[0-9a-f]{6}$/i.test(hex)) throw new Error(`Not a colour value: ${hex}`);
  const n = parseInt(hex.slice(1), 16);
  return [n >> 16, (n >> 8) & 255, n & 255];
}

export function linearToOklab(r: number, g: number, b: number): Triple {
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}

export function hexToOklab(hex: string): Triple {
  const [r, g, b] = hexToRgb(hex);
  return linearToOklab(SRGB_TO_LINEAR[r], SRGB_TO_LINEAR[g], SRGB_TO_LINEAR[b]);
}

/** Mixes two colours in linear light, as the eye does from a distance. */
export function mixHex(a: string, b: string, shareOfA: number): string {
  const second = hexToRgb(b);
  const mixed = hexToRgb(a).map((v, i) => {
    const light = SRGB_TO_LINEAR[v] * shareOfA + SRGB_TO_LINEAR[second[i]] * (1 - shareOfA);
    const c = light <= 0.0031308 ? light * 12.92 : 1.055 * light ** (1 / 2.4) - 0.055;
    return Math.round(c * 255).toString(16).padStart(2, '0');
  });
  return `#${mixed.join('')}`;
}

/** Black or white, whichever is easier to read on the given colour. */
export function textColourOn(hex: string): '#000000' | '#FFFFFF' {
  const [r, g, b] = hexToRgb(hex).map((v) => SRGB_TO_LINEAR[v]);
  const luminance = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  // The two contrast ratios are equal when (L + 0.05)^2 = 1.05 x 0.05.
  return luminance + 0.05 > Math.sqrt(1.05 * 0.05) ? '#000000' : '#FFFFFF';
}
