import { byId } from './dom';

const isTouch = () => matchMedia('(pointer: coarse)').matches;

/**
 * Gives a finished file to the user, and returns a message saying where it went. Computers download
 * it at once. Phones can block a download that does not come straight from a tap, and making the
 * file takes too long to count, so they get buttons to tap instead.
 */
export function deliver(blob: Blob, name: string): string {
  if (isTouch()) {
    offer(new File([blob], name, { type: blob.type }));
    return 'Your file is ready.';
  }
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = name;
  link.click();
  release(link.href);
  return 'Your file is ready. Check your downloads.';
}

/** Browsers may still be reading the file for a while after the tap. */
function release(url: string) {
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

function offer(file: File) {
  const dialog = byId<HTMLDialogElement>('file-ready');
  const share = byId<HTMLButtonElement>('file-share');
  const link = byId<HTMLAnchorElement>('file-download');
  const status = byId('file-status');

  byId('file-name').textContent = file.name;
  status.textContent = '';
  const url = URL.createObjectURL(file);
  link.href = url;
  link.download = file.name;

  const canShare = navigator.canShare?.({ files: [file] }) ?? false;
  share.hidden = byId('file-hint').hidden = !canShare;
  link.classList.toggle('primary', !canShare);
  share.onclick = async () => {
    try {
      await navigator.share({ files: [file] });
      dialog.close();
    } catch (error) {
      // Closing the share sheet is not a failure.
      if (error instanceof DOMException && error.name === 'AbortError') return;
      console.error(error);
      status.textContent = 'Sharing did not work. Try Download instead.';
    }
  };
  dialog.addEventListener('close', () => release(url), { once: true });
  dialog.showModal();
}
