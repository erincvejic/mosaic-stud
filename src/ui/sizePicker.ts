import {
  describeSize,
  isValidStuds,
  MAX_STUDS,
  MIN_STUDS,
  SIZE_PRESETS,
  type Size,
} from '../core/size';
import { byId } from './dom';

/** `onSize` resolves false if the change was called off. */
export function setUpSizePicker(initial: Size, onSize: (studs: Size) => Promise<boolean>) {
  let current = initial;
  const width = byId<HTMLInputElement>('width');
  const height = byId<HTMLInputElement>('height');
  const error = byId('size-error');
  const presets = byId('presets');

  const radios = SIZE_PRESETS.map((preset) => {
    const label = document.createElement('label');
    const radio = document.createElement('input');
    const text = document.createElement('span');
    radio.type = 'radio';
    radio.name = 'size';
    text.textContent = `${preset.width} × ${preset.height}`;
    label.append(radio, text);
    presets.append(label);
    radio.addEventListener('change', () => choose(preset));
    return { preset, radio };
  });

  function show(studs: Size) {
    for (const { preset, radio } of radios)
      radio.checked = preset.width === studs.width && preset.height === studs.height;
    const { widthCm, heightCm, cells } = describeSize(studs);
    byId('size-summary').textContent =
      `${studs.width} × ${studs.height} studs, ${widthCm.toFixed(1)} × ${heightCm.toFixed(1)} cm, ` +
      `${cells.toLocaleString('en')} cells`;
  }

  async function choose(studs: Size) {
    const same = studs.width === current.width && studs.height === current.height;
    set(same || (await onSize(studs)) ? studs : current);
  }

  function set(studs: Size) {
    current = studs;
    width.value = String(studs.width);
    height.value = String(studs.height);
    validate();
    show(studs);
  }

  function validate(): Size | null {
    const studs = { width: width.valueAsNumber, height: height.valueAsNumber };
    const okW = isValidStuds(studs.width);
    const okH = isValidStuds(studs.height);
    width.setAttribute('aria-invalid', String(!okW));
    height.setAttribute('aria-invalid', String(!okH));
    error.textContent =
      okW && okH ? '' : `Enter whole numbers from ${MIN_STUDS} to ${MAX_STUDS} for width and height.`;
    return okW && okH ? studs : null;
  }

  // Wait until typing is finished, so "4" on the way to "48" is not treated as a mistake.
  for (const input of [width, height])
    input.addEventListener('change', () => {
      const studs = validate();
      if (studs) void choose(studs);
    });

  set(initial);
  return { set };
}
