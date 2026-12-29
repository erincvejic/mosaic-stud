import type { PixelImage } from '../core/crop';
import type { Mask } from '../core/mask';
import { buildMosaic, type Mosaic, type MosaicSettings } from '../core/pipeline';
import data from '../palette.json';

export type WorkerRequest =
  | { type: 'photo'; photo: PixelImage }
  /** `mask` is left out when it has not changed since the last build. */
  | { type: 'build'; settings: MosaicSettings; mask?: Mask | null };

export type WorkerReply = { mosaic: Mosaic } | { error: string };

let photo: PixelImage | null = null;
let mask: Mask | null = null;

self.onmessage = ({ data: request }: MessageEvent<WorkerRequest>) => {
  if (request.type === 'photo') {
    photo = request.photo;
    mask = null;
    return;
  }
  if (request.mask !== undefined) mask = request.mask;
  let reply: WorkerReply;
  try {
    if (!photo) throw new Error('No photo');
    reply = { mosaic: buildMosaic(photo, mask, request.settings, data.colours) };
  } catch (error) {
    reply = { error: String(error) };
  }
  self.postMessage(reply);
};
