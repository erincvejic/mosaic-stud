import { palette } from '../colourSets';
import { EMPTY } from '../core/match';
import type { Mosaic } from '../core/pipeline';
import { state } from '../state';
import { swatch } from './colours';
import { byId } from './dom';
import type { Preview } from './preview';

const NOTHING_LOST = new Map<number, number>();

/** Changing single cells by hand, and warning before those changes are lost. */
export function setUpCells(preview: Preview, onChange: () => void) {
  const bar = byId('cell-bar');
  const choices = byId('cell-colours');
  const undoButton = byId<HTMLButtonElement>('cell-undo');
  const dialog = byId<HTMLDialogElement>('discard');

  let mosaic: Mosaic | null = null;
  let undo: { index: number; before: number | undefined }[] = [];
  let shownFor = '';

  const nameOf = (colour: number) => (colour === EMPTY ? 'Empty' : palette[colour].name);

  function change(index: number, colour: number | undefined) {
    const edits = new Map(state.edits);
    if (colour === undefined) edits.delete(index);
    else edits.set(index, colour);
    state.edits = edits;
    onChange();
  }

  /** The buttons only change with the colour set, so keyboard focus is not lost on every change. */
  function buildChoices() {
    const key = state.enabled.join();
    if (key === shownFor) return;
    shownFor = key;
    choices.replaceChildren(
      ...[...state.enabled, EMPTY].map((colour) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.dataset.colour = String(colour);
        if (colour !== EMPTY) button.append(swatch(colour));
        button.append(nameOf(colour));
        button.addEventListener('click', () => {
          const index = preview.selected();
          if (index === null || !mosaic || mosaic.cells[index] === colour) return;
          undo.push({ index, before: state.edits.get(index) });
          change(index, colour);
        });
        return button;
      }),
    );
  }

  function refresh() {
    const index = preview.selected();
    bar.hidden = index === null || !mosaic;
    undoButton.disabled = undo.length === 0;
    if (index === null || !mosaic) return;
    buildChoices();
    const current = mosaic.cells[index];
    const row = Math.floor(index / mosaic.width) + 1;
    const column = (index % mosaic.width) + 1;
    byId('cell-name').textContent = `Row ${row}, column ${column}: ${nameOf(current)}`;
    for (const button of choices.querySelectorAll('button'))
      button.setAttribute('aria-pressed', String(Number(button.dataset.colour) === current));

    const used = new Set(mosaic.cells);
    used.delete(EMPTY);
    const max = state.maxColours ?? state.enabled.length;
    byId('cell-note').textContent =
      used.size > max ? `Your changes bring this to ${used.size} colours, above your maximum of ${max}.` : '';
  }

  undoButton.addEventListener('click', () => {
    const last = undo.pop();
    if (!last) return;
    preview.select(last.index);
    change(last.index, last.before);
    if (undoButton.disabled) byId('preview').focus();
  });
  byId('cell-close').addEventListener('click', () => {
    preview.select(null);
    byId('preview').focus();
  });
  preview.onSelect(refresh);

  // Acts on the button itself, as browsers can report a closed dialog up to a second late.
  let answered = () => {};
  const answer = (e: Event, value = 'keep') => {
    e.preventDefault();
    dialog.close(value);
    answered();
  };
  dialog.addEventListener('submit', (e) =>
    answer(e, (e.submitter as HTMLButtonElement | null)?.value),
  );
  dialog.addEventListener('cancel', (e) => answer(e)); // Escape, or Back on some phones
  dialog.addEventListener('close', () => {
    if (!dialog.open) answered(); // in case it was closed any other way
  });

  /** Asks first if any changes would be lost, then keeps only `remaining`. Resolves false to stop. */
  async function mayDiscard(remaining = NOTHING_LOST): Promise<boolean> {
    const lost = state.edits.size - remaining.size;
    if (lost > 0) {
      byId('discard-text').textContent =
        `This will discard ${lost} cell ${lost === 1 ? 'change' : 'changes'} you made by hand.`;
      dialog.returnValue = '';
      dialog.showModal();
      await new Promise<void>((resolve) => {
        answered = resolve;
      });
      if (dialog.returnValue !== 'discard') return false;
    }
    if (lost > 0) forget(remaining);
    return true;
  }

  function forget(remaining: ReadonlyMap<number, number>) {
    state.edits = remaining;
    undo = [];
    onChange();
  }

  return {
    show(next: Mosaic) {
      mosaic = next;
      refresh();
    },
    mayDiscard: () => mayDiscard(),
    /** For switching colours off: only cells changed to those colours are lost. */
    mayKeepOnly: (enabled: number[]) =>
      mayDiscard(new Map([...state.edits].filter(([, c]) => c === EMPTY || enabled.includes(c)))),
    /** Call after opening a project. */
    reset() {
      undo = [];
      preview.select(null);
    },
  };
}
