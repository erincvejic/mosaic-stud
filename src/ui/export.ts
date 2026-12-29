import { palette } from '../colourSets';
import type { Mosaic } from '../core/pipeline';
import { makePlan, partsCsv, pieceName, SPARE_CHOICES, spares } from '../core/plan';
import type { Paper } from '../export/pdf';
import { state } from '../state';
import { swatch } from './colours';
import { deliver } from './deliver';
import { byId } from './dom';
import { renderMosaic } from './draw';

function toBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('No picture'))), 'image/png'),
  );
}

/** `settled` waits for any mosaic update in progress, so exports never use an old one. */
export function setUpExport(settled: () => Promise<Mosaic | null>) {
  const status = byId('export-status');
  const buttons = ['export-pdf', 'export-csv', 'export-png'].map((id) => byId<HTMLButtonElement>(id));
  const checked = (name: string) =>
    document.querySelector<HTMLInputElement>(`input[name="${name}"]:checked`)?.value;
  const sparePercent = () => Number(checked('spares') ?? SPARE_CHOICES[1]);

  let latest: Mosaic | null = null;
  let busy = false;

  function say(message: string, failed = false) {
    status.textContent = message;
    status.classList.toggle('failed', failed);
  }

  function refresh() {
    for (const button of buttons) button.disabled = busy || !latest;
    byId('export-empty').hidden = latest !== null;
    byId('export-parts').hidden = latest === null;
    if (!latest) return;
    const plan = makePlan(latest);
    const percent = sparePercent();
    const cell = (tag: 'td' | 'th', ...content: (string | Node)[]) => {
      const element = document.createElement(tag);
      element.append(...content);
      return element;
    };
    const row = (...cells: HTMLElement[]) => {
      const element = document.createElement('tr');
      element.append(...cells);
      return element;
    };
    byId('parts-body').replaceChildren(
      ...plan.parts.map(({ number, colour, count }) => {
        const name = cell('th', swatch(colour), palette[colour].name);
        name.scope = 'row';
        const extra = spares(count, percent);
        return row(cell('td', String(number)), name, cell('td', count.toLocaleString('en')), cell('td', `+${extra}`));
      }),
    );
    byId('parts-total').textContent =
      `${plan.pieces.toLocaleString('en')} pieces (${pieceName(state.pieces.round)})` +
      (plan.empty ? `, ${plan.empty.toLocaleString('en')} empty cells` : '');
  }

  async function run(working: string, make: (mosaic: Mosaic, name: string) => Promise<void>) {
    if (busy) return;
    busy = true;
    refresh();
    say(working);
    try {
      const mosaic = await settled();
      if (!mosaic) throw new Error('No mosaic');
      await make(mosaic, `mosaic-${mosaic.width}x${mosaic.height}`);
    } catch (error) {
      console.error(error);
      const reason = error instanceof Error ? error.message : String(error);
      say(`That file could not be made. Please try again. (${reason})`, true);
    } finally {
      busy = false;
      refresh();
    }
  }

  byId('export-pdf').addEventListener('click', () =>
    run('Making the building plan…', async (mosaic, name) => {
      const { round } = state.pieces;
      const paper: Paper = checked('paper') === 'letter' ? 'letter' : 'a4';
      const percent = sparePercent();
      const cell = Math.min(24, Math.floor(1536 / Math.max(mosaic.width, mosaic.height)));
      const picture = renderMosaic(mosaic, state.pieces, cell).toDataURL('image/jpeg', 0.92);
      // Loaded only when needed, to keep the first visit quick.
      const { makePdf } = await import('../export/pdf');
      const options = { paper, sparePercent: percent, round, picture };
      const pdf = await makePdf(makePlan(mosaic), palette, options, async (page, total) => {
        say(`Making the building plan, page ${page} of ${total}…`);
        await new Promise((next) => setTimeout(next));
      });
      say(deliver(pdf, `${name}-plan.pdf`));
    }),
  );
  byId('export-csv').addEventListener('click', () =>
    run('Making the parts list…', async (mosaic, name) => {
      const csv = partsCsv(makePlan(mosaic), palette, sparePercent(), state.pieces.round);
      say(deliver(new Blob([csv], { type: 'text/csv' }), `${name}-parts.csv`));
    }),
  );
  byId('export-png').addEventListener('click', () =>
    run('Making the picture…', async (mosaic, name) => {
      const picture = await toBlob(renderMosaic(mosaic, state.pieces, 20));
      say(deliver(picture, `${name}-preview.png`));
    }),
  );
  for (const input of document.querySelectorAll('input[name="spares"]'))
    input.addEventListener('change', refresh);

  refresh();
  return {
    refresh,
    show(mosaic: Mosaic) {
      latest = mosaic;
      if (!busy) say('');
      refresh();
    },
  };
}
