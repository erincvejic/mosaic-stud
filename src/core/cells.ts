import { SRGB_TO_LINEAR } from './colour';
import type { CroppedImage } from './crop';
import type { Size } from './size';

export interface CellAverages {
  /** Red, green, blue in linear light for each cell, row by row. Removed pixels are left out. */
  colours: Float64Array;
  /** Share of each cell that has not been removed, from 0 to 1. */
  kept: Float64Array;
}

/** Averages the pixels in each cell. Pixels on a cell edge count by how much of them is inside. */
export function averageCells({ image, region, mask }: CroppedImage, studs: Size): CellAverages {
  const colours = new Float64Array(studs.width * studs.height * 3);
  const kept = new Float64Array(studs.width * studs.height);
  const cellW = region.width / studs.width;
  const cellH = region.height / studs.height;
  for (let row = 0; row < studs.height; row++) {
    const y0 = region.y + row * cellH;
    const y1 = y0 + cellH;
    for (let col = 0; col < studs.width; col++) {
      const x0 = region.x + col * cellW;
      const x1 = x0 + cellW;
      let r = 0;
      let g = 0;
      let b = 0;
      let total = 0;
      let removed = 0;
      for (let y = Math.max(0, Math.floor(y0)); y < Math.min(image.height, y1); y++) {
        const wy = Math.min(y + 1, y1) - Math.max(y, y0);
        for (let x = Math.max(0, Math.floor(x0)); x < Math.min(image.width, x1); x++) {
          const weight = wy * (Math.min(x + 1, x1) - Math.max(x, x0));
          const i = y * image.width + x;
          if (mask?.[i]) {
            removed += weight;
            continue;
          }
          r += weight * SRGB_TO_LINEAR[image.data[i * 4]];
          g += weight * SRGB_TO_LINEAR[image.data[i * 4 + 1]];
          b += weight * SRGB_TO_LINEAR[image.data[i * 4 + 2]];
          total += weight;
        }
      }
      const cell = row * studs.width + col;
      if (total > 0) {
        colours[cell * 3] = r / total;
        colours[cell * 3 + 1] = g / total;
        colours[cell * 3 + 2] = b / total;
        kept[cell] = total / (total + removed);
      }
    }
  }
  return { colours, kept };
}

/** A cell is background when more than half of it has been removed. */
export function findBackground(kept: Float64Array): Uint8Array {
  return Uint8Array.from(kept, (share) => (share < 0.5 - 1e-9 ? 1 : 0));
}
