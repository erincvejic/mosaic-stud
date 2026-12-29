import { ProjectError, readProject, writeProject } from '../project';
import { state, type State } from '../state';
import { byId } from './dom';
import { download } from './export';

export function setUpProject(mayDiscard: () => Promise<boolean>, onOpen: (opened: State) => void) {
  const save = byId<HTMLButtonElement>('project-save');
  const input = byId<HTMLInputElement>('project-file');
  const saveStatus = byId('project-save-status');
  const openStatus = byId('photo-status');

  const say = (element: HTMLElement, message: string, failed = false) => {
    element.textContent = message;
    element.classList.toggle('failed', failed);
  };

  save.addEventListener('click', async () => {
    save.disabled = true;
    say(saveStatus, 'Saving…');
    try {
      const { width, height } = state.studs;
      const file = new Blob([await writeProject(state)], { type: 'application/json' });
      download(file, `mosaic-${width}x${height}-project.json`);
      say(saveStatus, 'Project saved. Check your downloads.');
    } catch (error) {
      console.error(error);
      say(saveStatus, 'The project could not be saved. Please try again.', true);
    } finally {
      save.disabled = false;
    }
  });

  input.addEventListener('change', async () => {
    const file = input.files?.[0];
    input.value = ''; // lets the same file be chosen again
    if (!file) return;
    try {
      // Read it first, so a bad file never costs any work.
      say(openStatus, 'Opening project…');
      const { state: opened, missing } = await readProject(await file.text());
      if (!(await mayDiscard())) return say(openStatus, 'The project was not opened.');
      onOpen(opened);
      say(
        openStatus,
        missing.length
          ? `Opened ${file.name}, but these colours are no longer in the colour list: ${missing.join(', ')}. The mosaic may differ.`
          : `Opened ${file.name}`,
        missing.length > 0,
      );
    } catch (error) {
      say(openStatus, error instanceof ProjectError ? error.message : 'The project could not be opened.', true);
    }
  });

  return {
    refresh() {
      save.disabled = !state.photo;
      say(saveStatus, '');
    },
  };
}
