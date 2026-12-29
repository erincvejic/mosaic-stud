export interface Size {
  width: number;
  height: number;
}

export const MIN_STUDS = 8;
export const MAX_STUDS = 128;
const MM_PER_STUD = 8;

export const SIZE_PRESETS: readonly Size[] = [
  { width: 16, height: 16 },
  { width: 32, height: 32 },
  { width: 48, height: 48 },
  { width: 64, height: 64 },
  { width: 96, height: 96 },
  { width: 48, height: 64 },
];

export const DEFAULT_SIZE: Size = { width: 48, height: 48 };

export function isValidStuds(value: number): boolean {
  return Number.isInteger(value) && value >= MIN_STUDS && value <= MAX_STUDS;
}

export function describeSize(studs: Size) {
  return {
    widthCm: (studs.width * MM_PER_STUD) / 10,
    heightCm: (studs.height * MM_PER_STUD) / 10,
    cells: studs.width * studs.height,
  };
}

/** Shrinks a size to fit a maximum long side. Never enlarges. */
export function fitWithin(size: Size, maxSide: number): Size {
  const scale = Math.min(1, maxSide / Math.max(size.width, size.height));
  return {
    width: Math.max(1, Math.round(size.width * scale)),
    height: Math.max(1, Math.round(size.height * scale)),
  };
}
