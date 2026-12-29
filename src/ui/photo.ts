import type { PixelImage } from '../core/crop';
import { loadPhoto, PhotoError } from '../image/load';
import { byId } from './dom';

export function setUpPhoto(mayDiscard: () => Promise<boolean>, onPhoto: (photo: PixelImage) => void) {
  const input = byId<HTMLInputElement>('file');
  const status = byId('photo-status');
  let latest = 0;

  async function open(file: File) {
    const turn = ++latest;
    status.classList.remove('failed');
    status.textContent = 'Opening photo…';
    try {
      const photo = await loadPhoto(file);
      if (turn !== latest) return; // a newer photo was chosen
      if (!(await mayDiscard())) {
        status.textContent = 'Your photo was not changed.';
        return;
      }
      status.textContent = file.name;
      byId('photo-label').textContent = 'Choose a different photo';
      onPhoto(photo);
    } catch (error) {
      if (turn !== latest) return;
      status.classList.add('failed');
      status.textContent =
        error instanceof PhotoError ? error.message : 'This photo could not be opened.';
    }
  }

  input.addEventListener('change', () => {
    const file = input.files?.[0];
    if (file) void open(file);
    input.value = ''; // lets the same photo be chosen again
  });

  const hasFiles = (e: DragEvent) => e.dataTransfer?.types.includes('Files') ?? false;
  const highlight = (on: boolean) => document.body.classList.toggle('dragging', on);
  window.addEventListener('dragover', (e) => {
    if (!hasFiles(e)) return;
    e.preventDefault();
    highlight(true);
  });
  window.addEventListener('dragleave', (e) => {
    if (!e.relatedTarget) highlight(false);
  });
  window.addEventListener('drop', (e) => {
    if (!hasFiles(e)) return;
    e.preventDefault();
    highlight(false);
    const file = e.dataTransfer?.files[0];
    if (file) void open(file);
  });
}
