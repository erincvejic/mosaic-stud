import type { Rect } from '../core/crop';
import type { Mosaic } from '../core/pipeline';
import { state } from '../state';
import { byId, context2d } from './dom';
import { drawCell, flatColour } from './draw';
import { trackGestures, trackKeys } from './gestures';

const MARGIN = 0.94; // leaves a little space around the mosaic
const DISTANCE = 0.25;
const MAX_CELL = 60; // screen pixels
const MIN_STUD_DETAIL = 5; // device pixels; smaller cells are drawn as plain squares

export type Preview = ReturnType<typeof setUpPreview>;

export function setUpPreview() {
  const viewport = byId('preview');
  const canvas = byId<HTMLCanvasElement>('preview-canvas');
  const ctx = context2d(canvas);
  const distanceButton = byId<HTMLButtonElement>('distance');
  const zoomButtons = ['zoom-out', 'zoom-fit', 'zoom-in'].map((id) => byId<HTMLButtonElement>(id));
  const modes = [...document.querySelectorAll<HTMLInputElement>('input[name="mode"]')];

  let mosaic: Mosaic | null = null;
  let photo: HTMLCanvasElement | null = null;
  let crop: Rect | null = null;
  let zoom = 1;
  let panX = 0;
  let panY = 0;
  let distance = false;
  let queued = false;
  let pieces = new Map<number, HTMLCanvasElement>();
  let pieceKey = '';
  let selected: number | null = null;
  let selectionChanged = () => {};

  const mode = () => modes.find((m) => m.checked)?.value;

  const fitCell = () =>
    mosaic
      ? Math.min(viewport.clientWidth / mosaic.width, viewport.clientHeight / mosaic.height) * MARGIN
      : 1;

  function redraw() {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => {
      queued = false;
      draw();
    });
  }

  function limitView() {
    if (!mosaic) return;
    zoom = Math.min(Math.max(1, zoom), Math.max(4, MAX_CELL / fitCell()));
    const cell = fitCell() * zoom;
    // Only pan when there is something out of view, with a small gap at the edges.
    const reach = (size: number, view: number) => (size > view ? (size - view) / 2 + 16 : 0);
    const reachX = reach(mosaic.width * cell, viewport.clientWidth);
    const reachY = reach(mosaic.height * cell, viewport.clientHeight);
    panX = Math.min(reachX, Math.max(-reachX, panX));
    panY = Math.min(reachY, Math.max(-reachY, panY));
  }

  function draw() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(viewport.clientWidth * ratio);
    const height = Math.round(viewport.clientHeight * ratio);
    if (canvas.width !== width) canvas.width = width;
    if (canvas.height !== height) canvas.height = height;
    ctx.clearRect(0, 0, width, height);
    if (!mosaic) return;
    limitView();

    const cell = fitCell() * ratio * (distance ? DISTANCE : zoom);
    const left = (width - mosaic.width * cell) / 2 + (distance ? 0 : panX * ratio);
    const top = (height - mosaic.height * cell) / 2 + (distance ? 0 : panY * ratio);

    if (mode() === 'original' && photo && crop) {
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(
        photo, crop.x, crop.y, crop.width, crop.height,
        left, top, mosaic.width * cell, mosaic.height * cell,
      );
      return;
    }

    const detailed = cell >= MIN_STUD_DETAIL;
    const pieceSize = Math.ceil(cell);
    const key = `${pieceSize} ${state.pieces.baseplate} ${state.pieces.round}`;
    if (pieceKey !== key) {
      pieceKey = key;
      pieces = new Map();
    }
    const flats = new Map<number, string>();
    const firstCol = Math.max(0, Math.floor(-left / cell));
    const lastCol = Math.min(mosaic.width, Math.ceil((width - left) / cell));
    const firstRow = Math.max(0, Math.floor(-top / cell));
    const lastRow = Math.min(mosaic.height, Math.ceil((height - top) / cell));
    for (let row = firstRow; row < lastRow; row++) {
      const y0 = Math.round(top + row * cell);
      const y1 = Math.round(top + (row + 1) * cell);
      for (let col = firstCol; col < lastCol; col++) {
        const x0 = Math.round(left + col * cell);
        const x1 = Math.round(left + (col + 1) * cell);
        const colour = mosaic.cells[row * mosaic.width + col];
        if (detailed) {
          let piece = pieces.get(colour);
          if (!piece) {
            piece = drawCell(colour, state.pieces, pieceSize);
            pieces.set(colour, piece);
          }
          ctx.drawImage(piece, x0, y0, x1 - x0, y1 - y0);
        } else {
          let flat = flats.get(colour);
          if (!flat) flats.set(colour, (flat = flatColour(colour, state.pieces)));
          ctx.fillStyle = flat;
          ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
        }
      }
    }
    drawSelection(cell, left, top, ratio);
  }

  function drawSelection(cell: number, left: number, top: number, ratio: number) {
    if (selected === null || !mosaic || distance) return;
    const x = left + (selected % mosaic.width) * cell;
    const y = top + Math.floor(selected / mosaic.width) * cell;
    for (const [grow, colour] of [[2, '#000'], [1, '#fff']] as const) {
      ctx.strokeStyle = colour;
      ctx.lineWidth = 2 * ratio;
      const out = grow * 2 * ratio - ratio;
      ctx.strokeRect(x - out, y - out, cell + out * 2, cell + out * 2);
    }
  }

  function select(index: number | null) {
    selected = index;
    selectionChanged();
    redraw();
  }

  /** `point` is in pixels from the top left of the viewport. */
  function selectAt(point: { x: number; y: number }) {
    if (!mosaic || distance || mode() !== 'mosaic') return;
    const cell = fitCell() * zoom;
    const col = Math.floor((point.x - viewport.clientWidth / 2 - panX) / cell + mosaic.width / 2);
    const row = Math.floor((point.y - viewport.clientHeight / 2 - panY) / cell + mosaic.height / 2);
    const inside = col >= 0 && row >= 0 && col < mosaic.width && row < mosaic.height;
    select(inside ? row * mosaic.width + col : null);
  }

  function moveSelection(dx: number, dy: number) {
    if (selected === null || !mosaic) return;
    const col = Math.min(mosaic.width - 1, Math.max(0, (selected % mosaic.width) + dx));
    const row = Math.min(mosaic.height - 1, Math.max(0, Math.floor(selected / mosaic.width) + dy));
    select(row * mosaic.width + col);
    // Keep it in view when zoomed in.
    const cell = fitCell() * zoom;
    const x = (col + 0.5 - mosaic.width / 2) * cell;
    const y = (row + 0.5 - mosaic.height / 2) * cell;
    const reachX = Math.max(0, viewport.clientWidth / 2 - cell);
    const reachY = Math.max(0, viewport.clientHeight / 2 - cell);
    panX = Math.min(reachX - x, Math.max(-reachX - x, panX));
    panY = Math.min(reachY - y, Math.max(-reachY - y, panY));
  }

  /** Zooms while keeping the given point of the viewport still. */
  function zoomBy(factor: number, x = viewport.clientWidth / 2, y = viewport.clientHeight / 2) {
    if (distance || !mosaic) return;
    const before = zoom;
    zoom *= factor;
    limitView();
    const applied = zoom / before;
    const px = x - viewport.clientWidth / 2;
    const py = y - viewport.clientHeight / 2;
    panX = px - (px - panX) * applied;
    panY = py - (py - panY) * applied;
    redraw();
  }

  function panBy(dx: number, dy: number) {
    if (distance) return;
    panX += dx;
    panY += dy;
    redraw();
  }

  function fit() {
    zoom = 1;
    panX = panY = 0;
    redraw();
  }

  function refreshButtons() {
    for (const button of zoomButtons) button.disabled = !mosaic || distance;
    for (const choice of modes) choice.disabled = !mosaic;
    distanceButton.disabled = !mosaic;
    distanceButton.setAttribute('aria-pressed', String(distance));
  }

  const inViewport = (at: { x: number; y: number }) => {
    const box = viewport.getBoundingClientRect();
    return { x: at.x - box.left, y: at.y - box.top };
  };
  trackGestures(
    viewport,
    panBy,
    (factor, centre) => {
      const { x, y } = inViewport(centre);
      zoomBy(factor, x, y);
    },
    (at) => selectAt(inViewport(at)),
  );
  trackKeys(
    viewport,
    (dx, dy) => (selected === null ? panBy(-dx * 40, -dy * 40) : moveSelection(dx, dy)),
    (direction) => zoomBy(1.25 ** direction),
    fit,
  );
  viewport.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && selected === null)
      selectAt({ x: viewport.clientWidth / 2, y: viewport.clientHeight / 2 });
    else if (e.key === 'Escape') select(null);
  });
  viewport.addEventListener(
    'wheel',
    (e) => {
      if (!mosaic) return;
      e.preventDefault();
      const box = viewport.getBoundingClientRect();
      const lines = e.deltaMode === WheelEvent.DOM_DELTA_LINE ? 33 : 1;
      zoomBy(Math.exp(-e.deltaY * lines * 0.0015), e.clientX - box.left, e.clientY - box.top);
    },
    { passive: false },
  );
  byId('zoom-out').addEventListener('click', () => zoomBy(1 / 1.5));
  byId('zoom-in').addEventListener('click', () => zoomBy(1.5));
  byId('zoom-fit').addEventListener('click', fit);
  distanceButton.addEventListener('click', () => {
    distance = !distance;
    select(null);
    refreshButtons();
    redraw();
  });
  for (const choice of modes) choice.addEventListener('change', () => select(null));
  new ResizeObserver(redraw).observe(viewport);
  refreshButtons();

  return {
    redraw,
    select,
    selected: () => selected,
    onSelect(listener: () => void) {
      selectionChanged = listener;
    },
    show(next: Mosaic, nextPhoto: HTMLCanvasElement, nextCrop: Rect) {
      const reshaped = mosaic?.width !== next.width || mosaic?.height !== next.height;
      mosaic = next;
      photo = nextPhoto;
      crop = nextCrop;
      byId('preview-empty').hidden = true;
      canvas.setAttribute('aria-label', `Mosaic preview, ${next.width} by ${next.height} studs`);
      refreshButtons();
      if (reshaped) {
        select(null);
        fit();
      }
      else redraw();
    },
  };
}
