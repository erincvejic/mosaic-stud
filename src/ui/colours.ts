import {
  colourIndexes,
  loadSets,
  palette,
  presets,
  sameColours,
  storeSets,
  type ColourSet,
} from '../colourSets';
import { MIN_COLOURS, setEnabled, state } from '../state';
import { byId } from './dom';

const UNSAVED = 'unsaved';

export function swatch(index: number): HTMLElement {
  const element = document.createElement('span');
  element.className = 'swatch';
  element.style.background = palette[index].hex;
  return element;
}

/** `mayApply` resolves false if the change was called off. */
export function setUpColours(
  mayApply: (enabled: number[]) => Promise<boolean>,
  onChange: () => void,
) {
  const select = byId<HTMLSelectElement>('set');
  const name = byId<HTMLInputElement>('set-name');
  const status = byId('set-status');
  const remove = byId<HTMLButtonElement>('set-delete');
  let saved = loadSets();

  const boxes = palette.map((colour, index) => {
    const label = document.createElement('label');
    const box = document.createElement('input');
    box.type = 'checkbox';
    label.append(box, swatch(index), colour.name);
    const item = document.createElement('li');
    item.append(label);
    byId('colours').append(item);
    box.addEventListener('change', () => {
      const enabled = boxes.flatMap((b, i) => (b.checked ? [i] : []));
      if (enabled.length < MIN_COLOURS) {
        box.checked = true;
        say(`Keep at least ${MIN_COLOURS} colours switched on.`, true);
        return;
      }
      say('');
      void apply(enabled, select.value);
    });
    return box;
  });

  function say(message: string, failed = false) {
    status.textContent = message;
    status.classList.toggle('failed', failed);
  }

  /** Every set with the value used for it in the drop-down list. */
  const allSets = () => [
    ...presets.map((set, i) => ({ set, value: `preset-${i}` })),
    ...saved.map((set, i) => ({ set, value: `saved-${i}` })),
  ];

  let shown = 'preset-0';

  async function apply(enabled: number[], value: string) {
    if (!(await mayApply(enabled))) return refresh(shown);
    setEnabled(enabled);
    refresh(value);
    onChange();
  }

  /** Shows the current colours, and names the set they match, preferring `value`. */
  function refresh(value: string) {
    boxes.forEach((box, i) => (box.checked = state.enabled.includes(i)));
    byId('colour-count').textContent = `${state.enabled.length} of ${palette.length} switched on`;

    const group = (label: string, sets: { set: ColourSet; value: string }[]) => {
      const element = document.createElement('optgroup');
      element.label = label;
      element.append(...sets.map((s) => new Option(s.set.name, s.value)));
      return element;
    };
    const sets = allSets();
    const matching = sets.filter(({ set }) => sameColours(colourIndexes(set), state.enabled));
    const current = matching.find((s) => s.value === value) ?? matching[0];
    select.replaceChildren(group('Presets', sets.slice(0, presets.length)));
    if (saved.length) select.append(group('My sets', sets.slice(presets.length)));
    if (!current) select.append(new Option('Custom (not saved)', UNSAVED));
    select.value = shown = current?.value ?? UNSAVED;
    remove.hidden = !select.value.startsWith('saved-');
  }

  select.addEventListener('change', () => {
    const chosen = allSets().find((s) => s.value === select.value);
    if (!chosen) return;
    say('');
    void apply(colourIndexes(chosen.set), chosen.value);
  });

  byId<HTMLFormElement>('set-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const title = name.value.trim();
    const same = (set: ColourSet) => set.name.toLowerCase() === title.toLowerCase();
    if (!title) return say('Type a name for the set first.', true);
    if (presets.some(same)) return say('That name is used by a preset. Choose another.', true);
    const set = { name: title, colours: state.enabled.map((i) => palette[i].name) };
    const position = saved.findIndex(same);
    const next = position < 0 ? [...saved, set] : saved.map((s, i) => (i === position ? set : s));
    if (!storeSets(next)) return say('This browser would not save the set.', true);
    saved = next;
    name.value = '';
    refresh(`saved-${position < 0 ? next.length - 1 : position}`);
    say(position < 0 ? `Saved “${title}” on this device.` : `Replaced “${title}”.`);
  });

  remove.addEventListener('click', () => {
    const position = Number(select.value.replace('saved-', ''));
    const { name: title } = saved[position];
    const next = saved.filter((_, i) => i !== position);
    if (!storeSets(next)) return say('This browser would not delete the set.', true);
    saved = next;
    refresh('');
    select.focus(); // the delete button may have gone
    say(`Deleted “${title}”. Its colours are still switched on.`);
  });

  refresh(shown);
  return { refresh: () => refresh(shown) };
}
