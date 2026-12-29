import { baseplates, colourIndexes, palette, presets } from './colourSets';
import { NO_ADJUSTMENTS, type Adjustments } from './core/adjust';
import { centredView, clampView, cropRect, type CropView, type PixelImage } from './core/crop';
import type { Edits } from './core/edits';
import type { Mask } from './core/mask';
import type { MosaicSettings } from './core/pipeline';
import { DEFAULT_SIZE, type Size } from './core/size';

/** How pieces are drawn. This never affects colour matching. */
export interface PieceStyle {
  round: boolean;
  /** Palette position of the baseplate, seen between round pieces. */
  baseplate: number;
}

export interface Background {
  /** null until something has been removed. */
  mask: Mask | null;
  /** Goes up whenever the mask changes, so the worker is only sent new ones. */
  version: number;
  /** Ignores the mask for now, without losing it. */
  showOriginal: boolean;
  /** Palette position that fills the removed area, or null to leave it empty. */
  fill: number | null;
}

export interface State {
  photo: PixelImage | null;
  studs: Size;
  view: CropView;
  enabled: number[];
  /** null means no limit: every colour that is switched on may be used. */
  maxColours: number | null;
  detail: number;
  dither: boolean;
  adjustments: Adjustments;
  pieces: PieceStyle;
  background: Background;
  edits: Edits;
}

export const DEFAULT_DETAIL = 70;
export const MIN_COLOURS = 2;

export const state: State = {
  photo: null,
  studs: DEFAULT_SIZE,
  view: { cx: 0, cy: 0, zoom: 1 },
  enabled: colourIndexes(presets[0]),
  maxColours: null,
  detail: DEFAULT_DETAIL,
  dither: false,
  adjustments: NO_ADJUSTMENTS,
  pieces: { round: false, baseplate: palette.findIndex((c) => c.name === baseplates[0]) },
  background: { mask: null, version: 0, showOriginal: false, fill: null },
  edits: new Map(),
};

export function setPhoto(photo: PixelImage) {
  state.photo = photo;
  state.view = centredView(photo);
  setMask(null);
}

/** Replaces everything with a saved project. */
export function restore(saved: State) {
  const version = state.background.version + 1;
  Object.assign(state, saved, { background: { ...saved.background, version } });
}

export function setMask(mask: Mask | null) {
  const { background } = state;
  state.background = { ...background, mask, version: background.version + 1, showOriginal: false };
}

/** The mask to use right now. */
export function activeMask(): Mask | null {
  return state.background.showOriginal ? null : state.background.mask;
}

export function setView(view: CropView) {
  if (state.photo) state.view = clampView(view, state.photo, state.studs);
}

export function setStuds(studs: Size) {
  state.studs = studs;
  setView(state.view);
}

export function setEnabled(enabled: number[]) {
  state.enabled = enabled;
  const { fill } = state.background;
  if (fill !== null && !enabled.includes(fill)) state.background.fill = null;
  setMaxColours(state.maxColours ?? enabled.length);
}

export function setMaxColours(count: number) {
  state.maxColours = count >= state.enabled.length ? null : count;
}

export function currentSettings(photo: PixelImage): MosaicSettings {
  return {
    studs: state.studs,
    crop: cropRect(state.view, photo, state.studs),
    adjustments: state.adjustments,
    detail: state.detail,
    enabled: state.enabled,
    maxColours: state.maxColours ?? state.enabled.length,
    dither: state.dither,
    background: state.background.fill,
  };
}
