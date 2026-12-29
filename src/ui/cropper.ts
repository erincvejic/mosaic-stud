import { cropRect, maxZoom, MIN_PIXELS_PER_STUD, pixelsPerStud } from '../core/crop';
import { setView, state } from '../state';
import { byId, context2d } from './dom';
import { trackGestures, trackKeys } from './gestures';

/** Shows the whole photo with a crop box locked to the canvas shape. */
export function setUpCropper(mayDiscard: () => Promise<boolean>, onChange: () => void) {
  const canvas = byId<HTMLCanvasElement>('crop-canvas');
  const box = byId('crop-box');
  const slider = byId<HTMLInputElement>('crop-zoom');
  const note = byId('crop-note');

  // Moving the crop would put hand-changed cells in the wrong place, so it locks until they go.
  const locked = () => state.edits.size > 0;
  byId('crop-unlock').addEventListener('click', async () => {
    if (await mayDiscard()) box.focus();
  });

  function move(dx: number, dy: number) {
    if (locked()) return;
    setView({ ...state.view, cx: state.view.cx + dx, cy: state.view.cy + dy });
    changed();
  }

  function zoomTo(zoom: number) {
    if (locked()) return;
    setView({ ...state.view, zoom });
    changed();
  }

  function changed() {
    refresh();
    onChange();
  }

  function refresh() {
    const { photo, studs, view } = state;
    if (!photo) return;
    const rect = cropRect(view, photo, studs);
    box.style.left = `${(rect.x / photo.width) * 100}%`;
    box.style.top = `${(rect.y / photo.height) * 100}%`;
    box.style.width = `${(rect.width / photo.width) * 100}%`;
    box.style.height = `${(rect.height / photo.height) * 100}%`;

    const limit = maxZoom(photo, studs);
    byId('crop-locked').hidden = !locked();
    box.classList.toggle('locked', locked());
    slider.disabled = limit === 1 || locked();
    slider.value = String(limit === 1 ? 0 : (Math.log(view.zoom) / Math.log(limit)) * 100);
    slider.setAttribute('aria-valuetext', `${view.zoom.toFixed(1)} times`);
    if (pixelsPerStud(photo, studs) < MIN_PIXELS_PER_STUD)
      note.textContent =
        'This photo is small for this canvas, so the mosaic may look soft. Try fewer studs or a larger photo.';
    else if (view.zoom >= limit * 0.999)
      note.textContent = 'This is the closest crop for this canvas size. Fewer studs lets you zoom in more.';
    else note.textContent = '';
  }

  // Moving a finger by one screen pixel moves the box by one screen pixel.
  const photoPixels = () => canvas.width / canvas.getBoundingClientRect().width;
  trackGestures(
    box,
    (dx, dy) => move(dx * photoPixels(), dy * photoPixels()),
    (factor) => zoomTo(state.view.zoom / factor), // spreading fingers makes the box bigger
  );
  trackKeys(
    box,
    (dx, dy) => move((dx * canvas.width) / 100, (dy * canvas.width) / 100),
    (direction) => zoomTo(state.view.zoom * 1.1 ** direction),
    () => zoomTo(1),
  );
  slider.addEventListener('input', () => {
    if (state.photo) zoomTo(maxZoom(state.photo, state.studs) ** (Number(slider.value) / 100));
  });

  return {
    refresh,
    showPhoto(source: HTMLCanvasElement) {
      canvas.width = source.width;
      canvas.height = source.height;
      context2d(canvas).drawImage(source, 0, 0);
      byId('cropper').hidden = false;
      refresh();
    },
  };
}
