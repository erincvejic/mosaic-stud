import { adjustImage, type Adjustments } from './adjust';
import { findBackground } from './cells';
import { applyCrop, type PixelImage, type Rect } from './crop';
import type { Mask } from './mask';
import { ditherCells, EMPTY, limitColours, matchCells, type Colour } from './match';
import { maxPatchSize, mergePatches } from './patches';
import type { Size } from './size';
import { smoothedCells } from './smooth';

export interface MosaicSettings {
  studs: Size;
  crop: Rect;
  adjustments: Adjustments;
  /** 0 to 100. At 100 nothing is simplified. */
  detail: number;
  /** Positions in the palette of the colours that are switched on. */
  enabled: number[];
  maxColours: number;
  dither: boolean;
  /** Palette position that fills the removed background, or null to leave it empty. */
  background: number | null;
}

export interface Mosaic extends Size {
  /** Palette position for each cell, row by row, or EMPTY. */
  cells: Int16Array;
}

export function buildMosaic(
  image: PixelImage,
  mask: Mask | null,
  settings: MosaicSettings,
  palette: readonly Colour[],
): Mosaic {
  const { studs, detail, dither } = settings;
  const cropped = applyCrop(image, settings.crop, mask);
  const adjusted = { ...cropped, image: adjustImage(cropped.image, settings.adjustments) };
  const { colours, kept } = smoothedCells(adjusted, studs, detail);
  const background = findBackground(kept);
  const fill = background.includes(1) ? settings.background : null;
  const matched = limitColours(
    (enabled) =>
      dither
        ? ditherCells(colours, background, studs, palette, enabled)
        : matchCells(colours, background, palette, enabled),
    settings.enabled,
    settings.maxColours,
    fill,
  );
  const cells = dither ? matched : mergePatches(matched, studs, maxPatchSize(detail, studs));
  // Every EMPTY cell is background at this point.
  return { ...studs, cells: fill === null ? cells : cells.map((c) => (c === EMPTY ? fill : c)) };
}
