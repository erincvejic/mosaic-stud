import { palette } from '../colourSets';
import { paintStroke, removedShare, type Mask, type Point } from '../core/mask';
import { startRemoval } from '../image/remove';
import { setMask, state } from '../state';
import { byId, context2d } from './dom';
import { trackKeys } from './gestures';

const UNDO_STEPS = 20;
const EMPTY_CHOICE = 'empty';
type Tool = 'erase' | 'restore';

export function setUpBackground(onChange: () => void) {
  const start = byId<HTMLButtonElement>('remove');
  const progress = byId<HTMLProgressElement>('remove-progress');
  const status = byId('remove-status');
  const editor = byId('brush-area');
  const canvas = byId<HTMLCanvasElement>('brush-canvas');
  const cursor = byId('brush-cursor');
  const sizeSlider = byId<HTMLInputElement>('brush-size');
  const undoButton = byId<HTMLButtonElement>('brush-undo');
  const original = byId<HTMLInputElement>('show-original');
  const fill = byId<HTMLSelectElement>('fill');
  const tools: Record<Tool, HTMLButtonElement> = {
    erase: byId<HTMLButtonElement>('brush-erase'),
    restore: byId<HTMLButtonElement>('brush-restore'),
  };

  let undo: (Mask | null)[] = [];
  let tool: Tool | null = null;
  let running: { cancel: () => void } | null = null;
  let position: Point = { x: 0, y: 0 };
  let stroke: number | null = null; // the pointer that is painting

  function say(message: string, failed = false) {
    status.textContent = message;
    status.classList.toggle('failed', failed);
  }

  /** Draws part of the photo, with a chequered pattern where it has been removed. */
  function draw(area = { x: 0, y: 0, width: canvas.width, height: canvas.height }) {
    const { photo } = state;
    const { mask } = state.background;
    if (!photo) return;
    const image = new ImageData(area.width, area.height);
    const check = Math.max(4, Math.round(Math.max(photo.width, photo.height) / 64));
    for (let row = 0; row < area.height; row++)
      for (let col = 0; col < area.width; col++) {
        const x = area.x + col;
        const y = area.y + row;
        const from = y * photo.width + x;
        const to = (row * area.width + col) * 4;
        const dark = (Math.floor(x / check) + Math.floor(y / check)) % 2;
        for (let c = 0; c < 3; c++) {
          const value = photo.data[from * 4 + c];
          // A faint trace of the photo stays visible, to help when restoring.
          image.data[to + c] = mask?.[from] ? (dark ? 165 : 215) + value * 0.15 : value;
        }
        image.data[to + 3] = 255;
      }
    context2d(canvas).putImageData(image, area.x, area.y);
  }

  function refresh() {
    const { mask, showOriginal, fill: choice } = state.background;
    for (const key of Object.keys(tools) as Tool[])
      tools[key].setAttribute('aria-pressed', String(tool === key));
    editor.classList.toggle('painting', tool !== null);
    undoButton.disabled = undo.length === 0;
    start.disabled = running !== null;
    byId('background-options').hidden = mask === null;
    original.checked = showOriginal;
    fill.disabled = showOriginal;
    fill.replaceChildren(
      new Option('Leave it empty', EMPTY_CHOICE),
      ...state.enabled.map((index) => new Option(palette[index].name, String(index))),
    );
    fill.value = choice === null ? EMPTY_CHOICE : String(choice);
    byId('brush-size-value').textContent = `${sizeSlider.value}%`;
    placeCursor();
  }

  function changed() {
    refresh();
    onChange();
  }

  function remember() {
    undo = [...undo, state.background.mask?.slice() ?? null].slice(-UNDO_STEPS);
  }

  // Brush size is a share of the photo's long side.
  const radius = () => (Math.max(canvas.width, canvas.height) * Number(sizeSlider.value)) / 200;

  function placeCursor() {
    const diameter = (radius() * 2 * 100) / canvas.width;
    cursor.style.width = `${diameter}%`;
    cursor.style.left = `${(position.x / canvas.width) * 100}%`;
    cursor.style.top = `${(position.y / canvas.height) * 100}%`;
  }

  function paint(from: Point, to: Point) {
    const { photo } = state;
    if (!photo || !tool) return;
    const mask = state.background.mask ?? new Uint8Array(photo.width * photo.height);
    const area = paintStroke(mask, photo, from, to, radius(), tool === 'erase' ? 1 : 0);
    setMask(mask);
    if (area) draw(area);
    onChange();
  }

  function pointAt(e: PointerEvent): Point {
    const box = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - box.left) / box.width) * canvas.width,
      y: ((e.clientY - box.top) / box.height) * canvas.height,
    };
  }

  editor.addEventListener('pointerdown', (e) => {
    if (!tool || stroke !== null || e.button !== 0) return;
    editor.setPointerCapture(e.pointerId);
    stroke = e.pointerId;
    remember();
    position = pointAt(e);
    paint(position, position);
    refresh();
  });
  editor.addEventListener('pointermove', (e) => {
    if (!tool || (stroke !== null && e.pointerId !== stroke)) return;
    const next = pointAt(e);
    if (stroke !== null) paint(position, next);
    position = next;
    placeCursor();
  });
  const endStroke = (e: PointerEvent) => {
    if (e.pointerId === stroke) stroke = null;
  };
  editor.addEventListener('pointerup', endStroke);
  editor.addEventListener('pointercancel', endStroke);

  function resize(change: number) {
    sizeSlider.value = String(Number(sizeSlider.value) + change);
    refresh();
  }
  trackKeys(
    editor,
    (dx, dy) => {
      const step = Math.max(canvas.width, canvas.height) / 50;
      position = {
        x: Math.min(canvas.width, Math.max(0, position.x + dx * step)),
        y: Math.min(canvas.height, Math.max(0, position.y + dy * step)),
      };
      placeCursor();
    },
    (direction) => resize(direction),
    () => {},
  );
  editor.addEventListener('keydown', (e) => {
    if (!tool || (e.key !== ' ' && e.key !== 'Enter')) return;
    e.preventDefault();
    remember();
    paint(position, position);
    refresh();
  });

  for (const key of Object.keys(tools) as Tool[])
    tools[key].addEventListener('click', () => {
      tool = tool === key ? null : key;
      refresh();
    });
  sizeSlider.addEventListener('input', refresh);

  undoButton.addEventListener('click', () => {
    const previous = undo.pop();
    if (previous === undefined) return;
    setMask(previous);
    draw();
    changed();
  });

  original.addEventListener('change', () => {
    state.background.showOriginal = original.checked;
    changed();
  });
  fill.addEventListener('change', () => {
    state.background.fill = fill.value === EMPTY_CHOICE ? null : Number(fill.value);
    changed();
  });

  start.addEventListener('click', async () => {
    const { photo } = state;
    if (!photo || running) return;
    const removal = startRemoval(photo, (loaded, total) => {
      if (state.photo !== photo) return;
      const mb = (bytes: number) => Math.round(bytes / 1e6);
      if (loaded < total * 0.995) {
        progress.value = loaded / total;
        say(`Downloading the removal tool, ${mb(loaded)} of ${mb(total)} MB. Later uses should be faster.`);
      } else {
        progress.removeAttribute('value'); // busy, for an unknown time
        say('Finding the background. This can take a minute on a phone.');
      }
    });
    running = removal;
    progress.value = 0;
    progress.hidden = false;
    say('Starting…');
    refresh();
    try {
      const mask = await removal.result;
      if (state.photo !== photo) return;
      const share = removedShare(mask);
      if (share < 0.005 || share > 0.995) {
        say('No clear subject was found. Use the Erase brush to remove the background.', true);
      } else {
        remember();
        setMask(mask);
        draw();
        say('Background removed. Use the brushes to fix any mistakes.');
        onChange();
      }
    } catch (error) {
      console.error(error);
      if (state.photo === photo)
        say(
          'Automatic removal did not work. Check your internet connection and try again, or use the Erase brush.',
          true,
        );
    } finally {
      if (running === removal) {
        running = null;
        progress.hidden = true;
        refresh();
      }
    }
  });

  return {
    /** Call after the set of switched-on colours changes. */
    refresh,
    showPhoto() {
      running?.cancel();
      running = null;
      progress.hidden = true;
      undo = [];
      tool = null;
      stroke = null;
      say('');
      const { photo } = state;
      if (!photo) return;
      canvas.width = photo.width;
      canvas.height = photo.height;
      position = { x: photo.width / 2, y: photo.height / 2 };
      byId('background-empty').hidden = true;
      byId('background-tools').hidden = false;
      draw();
      refresh();
    },
  };
}
