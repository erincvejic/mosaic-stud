import type { Size } from './size';

/** The largest patch, in cells, that is merged away. Larger canvases allow larger patches. */
export function maxPatchSize(detail: number, studs: Size): number {
  const strength = 1 - Math.min(100, detail) / 100;
  const atLowest = 24 * Math.sqrt((studs.width * studs.height) / 2304);
  return Math.floor(strength ** 2 * atLowest);
}

/**
 * Merges patches of up to `maxSize` touching cells into the colour they touch most, smallest
 * patches first. Ties go to the first colour in the palette. Cells below 0 are background: they
 * are never changed and never merged into.
 */
export function mergePatches(cells: Int16Array, { width, height }: Size, maxSize: number) {
  const out = Int16Array.from(cells);
  const label = new Int32Array(out.length);

  const neighbours = (i: number) => {
    const col = i % width;
    const found: number[] = [];
    if (i >= width) found.push(i - width);
    if (col > 0) found.push(i - 1);
    if (col < width - 1) found.push(i + 1);
    if (i < width * (height - 1)) found.push(i + width);
    return found;
  };

  function findPatches(): number[][] {
    const patches: number[][] = [];
    label.fill(-1);
    for (let start = 0; start < out.length; start++) {
      if (label[start] >= 0 || out[start] < 0) continue;
      const patch = [start];
      label[start] = patches.length;
      for (let n = 0; n < patch.length; n++)
        for (const j of neighbours(patch[n]))
          if (label[j] < 0 && out[j] === out[start]) {
            label[j] = patches.length;
            patch.push(j);
          }
      patches.push(patch);
    }
    return patches;
  }

  let size = 1;
  while (size <= maxSize) {
    const patches = findPatches();
    const changed = new Set<number>();
    for (const [id, patch] of patches.entries()) {
      if (patch.length !== size) continue;
      const touching = new Map<number, number>();
      let stale = false; // next to something that already changed; look again next time round
      for (const i of patch)
        for (const j of neighbours(i)) {
          if (label[j] === id || out[j] < 0) continue;
          if (changed.has(label[j])) stale = true;
          touching.set(out[j], (touching.get(out[j]) ?? 0) + 1);
        }
      if (stale || touching.size === 0) continue;
      const [colour] = [...touching].sort((a, b) => b[1] - a[1] || a[0] - b[0])[0];
      for (const i of patch) out[i] = colour;
      changed.add(id);
    }
    if (changed.size === 0) size++;
  }
  return out;
}
