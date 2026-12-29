import { applyEdits } from './core/edits';
import type { Mosaic, MosaicSettings } from './core/pipeline';
import type { Rect } from './core/crop';
import { activeMask, currentSettings, restore, setPhoto, setStuds, state } from './state';
import { setUpBackground } from './ui/background';
import { setUpCells } from './ui/cells';
import { setUpColours } from './ui/colours';
import { setUpCropper } from './ui/cropper';
import { setUpDetail } from './ui/detail';
import { byId, context2d } from './ui/dom';
import { setUpExport } from './ui/export';
import { setUpPhoto } from './ui/photo';
import { setUpPieces } from './ui/pieces';
import { setUpPreview } from './ui/preview';
import { setUpProject } from './ui/project';
import { setUpSizePicker } from './ui/sizePicker';
import type { WorkerReply, WorkerRequest } from './worker/mosaic.worker';

const worker = new Worker(new URL('./worker/mosaic.worker.ts', import.meta.url), { type: 'module' });
const send = (request: WorkerRequest) => worker.postMessage(request);

const preview = setUpPreview();
let photoCanvas = document.createElement('canvas');

// One build runs at a time. Changes made meanwhile are combined into a single follow-up build.
let running: { settings: MosaicSettings; source: HTMLCanvasElement } | null = null;
let changedMeanwhile = false;
let sentMask = '';
/** The last mosaic built, before and after the changes made by hand. */
let built: { mosaic: Mosaic; source: HTMLCanvasElement; crop: Rect } | null = null;
let latest: Mosaic | null = null;
let waiting: ((mosaic: Mosaic | null) => void)[] = [];

/** Resolves with the mosaic for the current settings, once any build has finished. */
function settled(): Promise<Mosaic | null> {
  return running ? new Promise((resolve) => waiting.push(resolve)) : Promise.resolve(latest);
}

function showMosaic() {
  if (!built) return;
  latest = applyEdits(built.mosaic, state.edits);
  preview.show(latest, built.source, built.crop);
  cells.show(latest);
  exporter.show(latest);
}

function update() {
  if (!state.photo) return;
  if (running) {
    changedMeanwhile = true;
    return;
  }
  running = { settings: currentSettings(state.photo), source: photoCanvas };
  const mask = activeMask();
  const maskKey = `${state.background.version} ${mask === null}`;
  const request: WorkerRequest = { type: 'build', settings: running.settings };
  if (maskKey !== sentMask) request.mask = mask;
  sentMask = maskKey;
  send(request);
}

function buildFailed() {
  const status = byId('photo-status');
  status.classList.add('failed');
  status.textContent = 'The mosaic could not be made. Reload the page and try again.';
}

worker.onmessage = ({ data }: MessageEvent<WorkerReply>) => {
  const finished = running;
  running = null;
  if ('error' in data) {
    console.error(data.error);
    built = latest = null;
    buildFailed();
  } else if (finished && finished.source === photoCanvas) {
    built = { mosaic: data.mosaic, source: finished.source, crop: finished.settings.crop };
    showMosaic();
  }
  if (changedMeanwhile) {
    changedMeanwhile = false;
    update();
  } else {
    for (const resolve of waiting) resolve(latest);
    waiting = [];
  }
};
worker.onerror = buildFailed;

const exporter = setUpExport(settled);
const cells = setUpCells(preview, () => {
  showMosaic();
  cropper.refresh(); // locked while there are changes
  pieces.refresh(); // empty cells show the baseplate
});
const { mayDiscard } = cells;
const cropper = setUpCropper(mayDiscard, update);
const pieces = setUpPieces(() => {
  preview.redraw();
  exporter.refresh(); // the parts list names the piece shape
});
const background = setUpBackground(() => {
  pieces.refresh();
  update();
});
const detail = setUpDetail(update);
const colours = setUpColours(cells.mayKeepOnly, () => {
  detail.refresh(); // the colour limit depends on the set
  background.refresh(); // so does the choice of fill colour
  pieces.refresh();
  update();
});
const size = setUpSizePicker(state.studs, async (studs) => {
  if (!(await mayDiscard())) return false;
  setStuds(studs);
  cropper.refresh();
  update();
  return true;
});

/** Shows the photo in `state` everywhere, after it has been replaced. */
function photoReplaced() {
  const { photo } = state;
  if (!photo) return;
  photoCanvas = document.createElement('canvas');
  photoCanvas.width = photo.width;
  photoCanvas.height = photo.height;
  const pixels = new ImageData(new Uint8ClampedArray(photo.data), photo.width, photo.height);
  context2d(photoCanvas).putImageData(pixels, 0, 0);
  send({ type: 'photo', photo });
  cells.reset();
  cropper.showPhoto(photoCanvas);
  background.showPhoto();
  pieces.refresh();
  project.refresh();
  update();
}

setUpPhoto(mayDiscard, (photo) => {
  setPhoto(photo);
  photoReplaced();
});
const project = setUpProject(mayDiscard, (opened) => {
  restore(opened);
  size.set(state.studs);
  colours.refresh();
  detail.refresh();
  photoReplaced();
});
