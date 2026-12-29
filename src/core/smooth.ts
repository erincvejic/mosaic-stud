import { averageCells, type CellAverages } from './cells';
import { linearToOklab } from './colour';
import type { CroppedImage } from './crop';
import type { Size } from './size';

/**
 * Smoothing works on a few samples across each stud, so its cost does not depend on the photo.
 * Large canvases use fewer, to stay quick on phones.
 */
const samplesPerStud = (studs: Size) => (studs.width * studs.height > 64 * 64 ? 2 : 4);

/**
 * Bilateral filter: evens out texture but keeps strong edges. `strength` runs from 0 to 1, and
 * `maxReach` is how far the filter spreads at full strength, in samples.
 * Removed areas are left out, so the background never bleeds into the subject.
 * Similarity is judged in OKLab; the values themselves are averaged in linear light.
 */
export function bilateral(
  { colours: pixels, kept }: CellAverages,
  size: Size,
  strength: number,
  maxReach: number,
): Float64Array {
  if (strength <= 0) return pixels;
  const { width, height } = size;
  const reach = maxReach * strength;
  const tolerance = 0.2 * strength; // in OKLab units
  const radius = Math.ceil(reach * 2);

  const lab = new Float64Array(pixels.length);
  for (let i = 0; i < pixels.length; i += 3)
    lab.set(linearToOklab(pixels[i], pixels[i + 1], pixels[i + 2]), i);

  const span = radius * 2 + 1;
  const nearness = Float64Array.from({ length: span * span }, (_, i) => {
    const dx = (i % span) - radius;
    const dy = Math.floor(i / span) - radius;
    return Math.exp(-(dx * dx + dy * dy) / (2 * reach * reach));
  });
  const colourScale = -1 / (2 * tolerance * tolerance);

  const out = new Float64Array(pixels.length);
  for (let y = 0; y < height; y++) {
    const top = Math.max(0, y - radius);
    const bottom = Math.min(height - 1, y + radius);
    for (let x = 0; x < width; x++) {
      if (kept[y * width + x] === 0) continue;
      const i = (y * width + x) * 3;
      const left = Math.max(0, x - radius);
      const right = Math.min(width - 1, x + radius);
      let r = 0;
      let g = 0;
      let b = 0;
      let total = 0;
      for (let ny = top; ny <= bottom; ny++) {
        let j = (ny * width + left) * 3;
        let n = (ny - y + radius) * span + (left - x + radius);
        for (let nx = left; nx <= right; nx++, j += 3, n++) {
          const share = kept[j / 3];
          if (share === 0) continue;
          const dl = lab[j] - lab[i];
          const da = lab[j + 1] - lab[i + 1];
          const db = lab[j + 2] - lab[i + 2];
          const exponent = (dl * dl + da * da + db * db) * colourScale;
          if (exponent < -12) continue; // too different to matter
          const weight = share * nearness[n] * Math.exp(exponent);
          r += pixels[j] * weight;
          g += pixels[j + 1] * weight;
          b += pixels[j + 2] * weight;
          total += weight;
        }
      }
      out[i] = r / total;
      out[i + 1] = g / total;
      out[i + 2] = b / total;
    }
  }
  return out;
}

/** Smooths according to the Detail slider (100 = none), then averages each cell. */
export function smoothedCells(cropped: CroppedImage, studs: Size, detail: number): CellAverages {
  if (detail >= 100) return averageCells(cropped, studs);
  const samples = samplesPerStud(studs);
  const size = { width: studs.width * samples, height: studs.height * samples };
  const fine = averageCells(cropped, size);
  const smooth = bilateral(fine, size, 1 - detail / 100, samples * 0.75);

  const colours = new Float64Array(studs.width * studs.height * 3);
  const kept = new Float64Array(studs.width * studs.height);
  for (let y = 0; y < size.height; y++)
    for (let x = 0; x < size.width; x++) {
      const from = y * size.width + x;
      const to = Math.floor(y / samples) * studs.width + Math.floor(x / samples);
      kept[to] += fine.kept[from];
      for (let c = 0; c < 3; c++) colours[to * 3 + c] += smooth[from * 3 + c] * fine.kept[from];
    }
  for (let cell = 0; cell < kept.length; cell++) {
    if (kept[cell] === 0) continue;
    for (let c = 0; c < 3; c++) colours[cell * 3 + c] /= kept[cell];
    kept[cell] /= samples ** 2;
  }
  return { colours, kept };
}
