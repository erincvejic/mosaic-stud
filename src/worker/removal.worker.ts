import { segmentForeground } from '@imgly/background-removal';
import type { PixelImage } from '../core/crop';
import { maskFromCutOut, type Mask } from '../core/mask';

export interface RemovalRequest {
  photo: PixelImage;
  model: 'isnet_fp16' | 'isnet_quint8';
}

export type RemovalReply =
  | { type: 'download'; file: string; loaded: number }
  | { type: 'done'; mask: Mask }
  | { type: 'error'; error: string };

const reply = (message: RemovalReply) => self.postMessage(message);

// The library runs on the thread that calls it, so it gets this worker to itself.
self.onmessage = async ({ data: { photo, model } }: MessageEvent<RemovalRequest>) => {
  try {
    // Raw pixels in and out, so nothing depends on which image formats the browser can handle.
    const type = `image/x-rgba8;width=${photo.width};height=${photo.height}`;
    const cutOut = await segmentForeground(new Blob([new Uint8Array(photo.data)], { type }), {
      model,
      output: { format: 'image/x-rgba8', quality: 1 },
      progress: (file, loaded) => {
        if (file.startsWith('fetch:')) reply({ type: 'download', file, loaded });
      },
    } as Parameters<typeof segmentForeground>[1]);
    const mask = maskFromCutOut(new Uint8Array(await cutOut.arrayBuffer()));
    if (mask.length !== photo.width * photo.height) throw new Error('Unexpected mask size');
    reply({ type: 'done', mask });
  } catch (error) {
    reply({ type: 'error', error: String(error) });
  }
};
