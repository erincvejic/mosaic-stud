import type { PixelImage } from '../core/crop';
import type { Mask } from '../core/mask';
import type { RemovalReply, RemovalRequest } from '../worker/removal.worker';

/** Phones get a smaller model, which needs less memory and data but leaves a few more mistakes. */
const isPhone = () =>
  matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) < 600;

/** Sizes include the code that runs the model, for the progress bar. */
const chooseModel = () =>
  isPhone()
    ? { model: 'isnet_quint8' as const, bytes: 56_200_000 }
    : { model: 'isnet_fp16' as const, bytes: 100_000_000 };

/**
 * Finds the background on this device. Each run has its own worker: that frees the memory
 * afterwards, and lets a failed start be tried again.
 */
export function startRemoval(photo: PixelImage, onDownload: (loaded: number, total: number) => void) {
  const { model, bytes } = chooseModel();
  const worker = new Worker(new URL('../worker/removal.worker.ts', import.meta.url), {
    type: 'module',
  });
  const result = new Promise<Mask>((resolve, reject) => {
    const files = new Map<string, number>();
    worker.onmessage = ({ data }: MessageEvent<RemovalReply>) => {
      if (data.type === 'done') resolve(data.mask);
      else if (data.type === 'error') reject(new Error(data.error));
      else {
        files.set(data.file, data.loaded);
        const loaded = [...files.values()].reduce((a, b) => a + b, 0);
        onDownload(loaded, Math.max(loaded, bytes));
      }
    };
    worker.onerror = (e) => reject(new Error(e.message || 'The worker could not start'));
  }).finally(() => worker.terminate());
  const request: RemovalRequest = { photo, model };
  worker.postMessage(request);
  return { result, cancel: () => worker.terminate() };
}
