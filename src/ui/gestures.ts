/** A press that moves less than this is a tap, in screen pixels. */
const TAP_DISTANCE = 8;

interface Point {
  x: number;
  y: number;
}

/** Reports one-finger or mouse drags, and two-finger pinches, in screen pixels. */
export function trackGestures(
  element: HTMLElement,
  onMove: (dx: number, dy: number) => void,
  onPinch: (factor: number, centre: Point) => void,
  onTap?: (at: Point) => void,
) {
  const pointers = new Map<number, Point>();
  let tapStart: Point | null = null; // null once the press has become a drag or pinch

  const summary = () => {
    const [a, b] = [...pointers.values()];
    return b
      ? { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, spread: Math.hypot(a.x - b.x, a.y - b.y) }
      : { ...a, spread: 0 };
  };

  element.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || pointers.size === 2) return;
    element.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    tapStart = onTap && pointers.size === 1 ? { x: e.clientX, y: e.clientY } : null;
  });
  element.addEventListener('pointermove', (e) => {
    if (!pointers.has(e.pointerId)) return;
    if (tapStart) {
      // Hold still until it is clearly a drag, so a shaky tap does not move the view.
      if (Math.hypot(e.clientX - tapStart.x, e.clientY - tapStart.y) < TAP_DISTANCE) return;
      tapStart = null;
    }
    const before = summary();
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const after = summary();
    onMove(after.x - before.x, after.y - before.y);
    if (before.spread > 0 && after.spread > 0) onPinch(after.spread / before.spread, after);
  });
  element.addEventListener('pointerup', (e) => {
    if (!pointers.delete(e.pointerId)) return;
    if (tapStart) onTap?.(tapStart);
    tapStart = null;
  });
  element.addEventListener('pointercancel', (e) => {
    pointers.delete(e.pointerId);
    tapStart = null;
  });
}

/** Arrow keys, plus, minus and 0. */
export function trackKeys(
  element: HTMLElement,
  onArrow: (dx: number, dy: number) => void,
  onZoom: (direction: 1 | -1) => void,
  onReset: () => void,
) {
  element.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === 'ArrowLeft') onArrow(-1, 0);
    else if (e.key === 'ArrowRight') onArrow(1, 0);
    else if (e.key === 'ArrowUp') onArrow(0, -1);
    else if (e.key === 'ArrowDown') onArrow(0, 1);
    else if (e.key === '+' || e.key === '=') onZoom(1);
    else if (e.key === '-') onZoom(-1);
    else if (e.key === '0') onReset();
    else return;
    e.preventDefault();
  });
}
