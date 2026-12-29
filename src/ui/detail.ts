import { NO_ADJUSTMENTS, type Adjustments } from '../core/adjust';
import { MIN_COLOURS, setMaxColours, state } from '../state';
import { byId } from './dom';

const ADJUSTMENTS = ['brightness', 'contrast', 'saturation'] as const satisfies (keyof Adjustments)[];

export function setUpDetail(onChange: () => void) {
  const detail = byId<HTMLInputElement>('detail');
  const max = byId<HTMLInputElement>('max-colours');
  const dither = byId<HTMLInputElement>('dither');
  const reset = byId<HTMLButtonElement>('adjust-reset');

  function refresh() {
    const { adjustments, enabled } = state;
    detail.value = String(state.detail);
    byId('detail-value').textContent = String(state.detail);
    max.min = String(MIN_COLOURS);
    max.max = String(enabled.length);
    max.value = String(state.maxColours ?? enabled.length);
    max.disabled = enabled.length <= MIN_COLOURS;
    byId('max-colours-value').textContent =
      state.maxColours === null ? `${enabled.length} (all)` : String(state.maxColours);
    dither.checked = state.dither;
    for (const key of ADJUSTMENTS) {
      const value = adjustments[key];
      byId<HTMLInputElement>(key).value = String(value);
      byId(`${key}-value`).textContent = value > 0 ? `+${value}` : String(value).replace('-', '−');
    }
    reset.disabled = ADJUSTMENTS.every((key) => adjustments[key] === 0);
  }

  function changed() {
    refresh();
    onChange();
  }

  detail.addEventListener('input', () => {
    state.detail = detail.valueAsNumber;
    changed();
  });
  max.addEventListener('input', () => {
    setMaxColours(max.valueAsNumber);
    changed();
  });
  dither.addEventListener('change', () => {
    state.dither = dither.checked;
    changed();
  });
  for (const key of ADJUSTMENTS) {
    const input = byId<HTMLInputElement>(key);
    input.addEventListener('input', () => {
      state.adjustments = { ...state.adjustments, [key]: input.valueAsNumber };
      changed();
    });
  }
  reset.addEventListener('click', () => {
    state.adjustments = NO_ADJUSTMENTS;
    changed();
    byId('brightness').focus(); // the reset button is now disabled
  });

  refresh();
  return { refresh };
}
