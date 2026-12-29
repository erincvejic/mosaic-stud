import { baseplates, palette } from '../colourSets';
import { EMPTY } from '../core/match';
import { activeMask, state } from '../state';
import { swatch } from './colours';
import { byId } from './dom';

/** Piece shape and baseplate colour. These only change how the preview looks. */
export function setUpPieces(onChange: () => void) {
  const group = byId('baseplates');
  const shapes = document.querySelectorAll<HTMLInputElement>('input[name="shape"]');
  const plates = new Map<number, HTMLInputElement>();

  for (const name of baseplates) {
    const index = palette.findIndex((c) => c.name === name);
    const label = document.createElement('label');
    const radio = document.createElement('input');
    radio.type = 'radio';
    radio.name = 'baseplate';
    plates.set(index, radio);
    radio.addEventListener('change', () => {
      state.pieces = { ...state.pieces, baseplate: index };
      onChange();
    });
    label.append(radio, swatch(index), name);
    group.append(label);
  }

  for (const radio of shapes)
    radio.addEventListener('change', () => {
      state.pieces = { ...state.pieces, round: radio.value === 'round' };
      refresh();
      onChange();
    });

  /** The baseplate is seen between round pieces and wherever cells are empty. */
  function refresh() {
    const { round, baseplate } = state.pieces;
    const hasEmpty =
      (activeMask() !== null && state.background.fill === null) ||
      [...state.edits.values()].includes(EMPTY);
    group.hidden = !round && !hasEmpty;
    for (const radio of shapes) radio.checked = (radio.value === 'round') === round;
    for (const [index, radio] of plates) radio.checked = index === baseplate;
  }
  refresh();
  return { refresh };
}
