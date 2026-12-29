import type { Rect } from './crop';
import type { Size } from './size';

/** One value per photo pixel: 1 where the background has been removed, otherwise 0. */
export type Mask = Uint8Array;

export interface Point {
  x: number;
  y: number;
}

/** Turns a cut-out (RGBA, see-through where removed) into a mask. */
export function maskFromCutOut(rgba: Uint8Array): Mask {
  return Uint8Array.from({ length: rgba.length / 4 }, (_, i) => (rgba[i * 4 + 3] < 128 ? 1 : 0));
}

/** Share of the photo that is removed, from 0 to 1. */
export function removedShare(mask: Mask): number {
  return mask.reduce((sum, v) => sum + v, 0) / mask.length;
}

/**
 * Paints a round brush along a line, setting mask pixels to `value`. Changes `mask` directly, and
 * returns the area that may have changed, or null if the brush missed the photo.
 */
export function paintStroke(
  mask: Mask,
  { width, height }: Size,
  from: Point,
  to: Point,
  radius: number,
  value: 0 | 1,
): Rect | null {
  const left = Math.max(0, Math.floor(Math.min(from.x, to.x) - radius));
  const top = Math.max(0, Math.floor(Math.min(from.y, to.y) - radius));
  const right = Math.min(width, Math.ceil(Math.max(from.x, to.x) + radius));
  const bottom = Math.min(height, Math.ceil(Math.max(from.y, to.y) + radius));
  if (left >= right || top >= bottom) return null;

  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const lengthSquared = dx * dx + dy * dy;
  for (let y = top; y < bottom; y++)
    for (let x = left; x < right; x++) {
      const px = x + 0.5 - from.x;
      const py = y + 0.5 - from.y;
      const along = lengthSquared
        ? Math.min(1, Math.max(0, (px * dx + py * dy) / lengthSquared))
        : 0;
      if ((px - along * dx) ** 2 + (py - along * dy) ** 2 <= radius * radius)
        mask[y * width + x] = value;
    }
  return { x: left, y: top, width: right - left, height: bottom - top };
}
