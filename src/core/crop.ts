import type { Mask } from './mask';
import type { Size } from './size';

/** RGBA pixels, four bytes each, in sRGB. */
export interface PixelImage extends Size {
  data: Uint8ClampedArray;
}

export interface Rect extends Size {
  x: number;
  y: number;
}

/** Where the crop box sits: its centre in photo pixels, and 1 = largest possible box. */
export interface CropView {
  cx: number;
  cy: number;
  zoom: number;
}

export interface CroppedImage {
  image: PixelImage;
  /** The exact crop box inside `image`. It can start or end part way through a pixel. */
  region: Rect;
  mask: Mask | null;
}

export const MIN_PIXELS_PER_STUD = 4;

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

/** Photo pixels per stud when the crop box is as large as it can be. */
export function pixelsPerStud(image: Size, studs: Size): number {
  return Math.min(image.width / studs.width, image.height / studs.height);
}

export function maxZoom(image: Size, studs: Size): number {
  return Math.max(1, pixelsPerStud(image, studs) / MIN_PIXELS_PER_STUD);
}

export function centredView(image: Size): CropView {
  return { cx: image.width / 2, cy: image.height / 2, zoom: 1 };
}

/** Limits the zoom and keeps the crop box inside the photo. */
export function clampView(view: CropView, image: Size, studs: Size): CropView {
  const zoom = clamp(view.zoom, 1, maxZoom(image, studs));
  const scale = pixelsPerStud(image, studs) / zoom;
  const halfW = (studs.width * scale) / 2;
  const halfH = (studs.height * scale) / 2;
  return {
    cx: clamp(view.cx, halfW, Math.max(halfW, image.width - halfW)),
    cy: clamp(view.cy, halfH, Math.max(halfH, image.height - halfH)),
    zoom,
  };
}

/** The crop box in photo pixels. It always has exactly the canvas shape. */
export function cropRect(view: CropView, image: Size, studs: Size): Rect {
  const { cx, cy, zoom } = clampView(view, image, studs);
  const scale = pixelsPerStud(image, studs) / zoom;
  const width = studs.width * scale;
  const height = studs.height * scale;
  return { x: cx - width / 2, y: cy - height / 2, width, height };
}

/** Cuts out the whole pixels that the crop box touches. */
export function applyCrop(image: PixelImage, crop: Rect, mask: Mask | null): CroppedImage {
  const left = clamp(Math.floor(crop.x), 0, image.width - 1);
  const top = clamp(Math.floor(crop.y), 0, image.height - 1);
  const right = clamp(Math.ceil(crop.x + crop.width), left + 1, image.width);
  const bottom = clamp(Math.ceil(crop.y + crop.height), top + 1, image.height);
  const width = right - left;
  const height = bottom - top;
  const data = new Uint8ClampedArray(width * height * 4);
  const croppedMask = mask && new Uint8Array(width * height);
  for (let row = 0; row < height; row++) {
    const start = (top + row) * image.width + left;
    data.set(image.data.subarray(start * 4, (start + width) * 4), row * width * 4);
    if (mask) croppedMask?.set(mask.subarray(start, start + width), row * width);
  }
  return {
    image: { width, height, data },
    region: { x: crop.x - left, y: crop.y - top, width: crop.width, height: crop.height },
    mask: croppedMask,
  };
}
