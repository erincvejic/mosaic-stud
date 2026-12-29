import type { PixelImage } from '../core/crop';
import { fitWithin } from '../core/size';

const MAX_SIDE = 1024;
const ACCEPTED = /^image\/(jpeg|png|webp|heic|heif)$/;
const ACCEPTED_NAME = /\.(jpe?g|png|webp|heic|heif)$/i;
const HEIC = /hei[cf]/i;

/** An error whose message is written for the user. */
export class PhotoError extends Error {}

/** Opens a photo upright and shrinks it. Everything happens in the browser. */
export async function loadPhoto(file: File): Promise<PixelImage> {
  // Some systems leave the type blank, mostly for HEIC, so fall back to the file name.
  if (!(file.type ? ACCEPTED.test(file.type) : ACCEPTED_NAME.test(file.name)))
    throw new PhotoError('That file type is not supported. Use a JPG, PNG, WebP or HEIC photo.');

  const url = URL.createObjectURL(file);
  try {
    // Browsers apply the photo's rotation data when an <img> is drawn to a canvas.
    const img = new Image();
    img.src = url;
    try {
      await img.decode();
    } catch {
      throw new PhotoError(
        HEIC.test(file.type) || HEIC.test(file.name)
          ? 'This browser cannot open HEIC photos. Save it as a JPG and try again, or use Safari on your iPhone.'
          : 'This photo could not be opened. The file may be damaged.',
      );
    }
    const { width, height } = fitWithin(
      { width: img.naturalWidth, height: img.naturalHeight },
      MAX_SIDE,
    );
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) throw new PhotoError('This browser could not prepare the photo.');
    ctx.fillStyle = '#fff'; // shows through transparent areas
    ctx.fillRect(0, 0, width, height);
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, 0, 0, width, height);
    return { width, height, data: ctx.getImageData(0, 0, width, height).data };
  } finally {
    URL.revokeObjectURL(url);
  }
}
