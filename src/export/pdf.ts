import { jsPDF } from 'jspdf';
import { textColourOn } from '../core/colour';
import type { Colour } from '../core/match';
import { pieceName, SECTION_SIZE, spares, type Part, type Plan, type Section } from '../core/plan';
import { describeSize } from '../core/size';

export type Paper = 'a4' | 'letter';

export interface PdfOptions {
  paper: Paper;
  sparePercent: number;
  round: boolean;
  /** A JPEG data URL of the finished mosaic. */
  picture: string;
}

const MARGIN = 14; // mm
const MM_PER_POINT = 25.4 / 72;

/** Builds the building plan. `onPage` can pause between pages so the interface stays responsive. */
export async function makePdf(
  plan: Plan,
  palette: readonly Colour[],
  options: PdfOptions,
  onPage: (page: number, total: number) => Promise<void> = async () => {},
): Promise<Blob> {
  const { mosaic, parts, sections } = plan;
  const doc = new jsPDF({ unit: 'mm', format: options.paper, compress: true });
  doc.setProperties({ title: 'Brick mosaic building plan' });
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const innerW = pageW - MARGIN * 2;
  const bottom = pageH - MARGIN - 6; // leaves room for the page number

  /** Writes text with `y` at its top edge, or at its centre if `middle` is set. */
  function text(
    value: string,
    x: number,
    y: number,
    size: number,
    { bold = false, align = 'left', middle = false, colour = '#000000' }: {
      bold?: boolean;
      align?: 'left' | 'center' | 'right';
      middle?: boolean;
      colour?: string;
    } = {},
  ) {
    doc.setFont('helvetica', bold ? 'bold' : 'normal');
    doc.setFontSize(size);
    doc.setTextColor(colour);
    // Capitals and digits in this font are about 0.72 of the type size high.
    const capHeight = size * MM_PER_POINT * 0.72;
    doc.text(value, x, y + (middle ? capHeight / 2 : capHeight), { align });
  }

  /** A numbered colour square, the same as a cell in the plan. */
  function swatch({ number, colour }: Pick<Part, 'number' | 'colour'>, x: number, y: number, size: number) {
    const { hex } = palette[colour];
    doc.setDrawColor(110);
    doc.setLineWidth(0.15);
    doc.setFillColor(hex);
    doc.rect(x, y, size, size, 'FD');
    text(String(number), x + size / 2, y + size / 2, (size / MM_PER_POINT) * 0.5, {
      bold: true,
      align: 'center',
      middle: true,
      colour: textColourOn(hex),
    });
  }

  /** Fits the mosaic into a space and returns where it went. */
  function picture(top: number, maxH: number) {
    const scale = Math.min(innerW / mosaic.width, maxH / mosaic.height);
    const width = mosaic.width * scale;
    const height = mosaic.height * scale;
    const x = (pageW - width) / 2;
    doc.addImage(options.picture, 'JPEG', x, top, width, height, 'mosaic');
    doc.setDrawColor(60);
    doc.setLineWidth(0.3);
    doc.rect(x, top, width, height);
    return { x, y: top, scale };
  }

  function cover() {
    const { widthCm, heightCm } = describeSize(mosaic);
    text('Mosaic building plan', MARGIN, MARGIN, 24, { bold: true });
    const facts = [
      `Size: ${mosaic.width} x ${mosaic.height} studs, ${widthCm.toFixed(1)} x ${heightCm.toFixed(1)} cm`,
      `Total pieces: ${plan.pieces.toLocaleString('en')} (${pieceName(options.round)}, ${parts.length} ${parts.length === 1 ? 'colour' : 'colours'})`,
      ...(plan.empty ? [`Empty cells: ${plan.empty.toLocaleString('en')}`] : []),
      `Sections: ${sections.length}`,
    ];
    facts.forEach((fact, i) => text(fact, MARGIN, MARGIN + 13 + i * 7, 12));
    const top = MARGIN + 13 + facts.length * 7 + 4;
    picture(top, bottom - top);
  }

  function partsList() {
    const right = pageW - MARGIN;
    const withSpares = options.sparePercent > 0;
    const quantityX = withSpares ? right - 32 : right;
    const row = 8.2;
    let y = 0;
    const heading = (title: string) => {
      text(title, MARGIN, MARGIN, 18, { bold: true });
      y = MARGIN + 12;
      text('Number', MARGIN, y, 10, { bold: true });
      text('Colour', MARGIN + 20, y, 10, { bold: true });
      text('Quantity', quantityX, y, 10, { bold: true, align: 'right' });
      if (withSpares) text(`Spare (${options.sparePercent}%)`, right, y, 10, { bold: true, align: 'right' });
      y += 5;
    };
    const rule = () => {
      doc.setDrawColor(190);
      doc.setLineWidth(0.15);
      doc.line(MARGIN, y, right, y);
    };
    heading('Parts list');
    for (const part of parts) {
      if (y + row > bottom - row) {
        doc.addPage();
        heading('Parts list, continued');
      }
      rule();
      swatch(part, MARGIN + 1, y + 0.8, row - 1.6);
      const middle = { middle: true } as const;
      text(palette[part.colour].name, MARGIN + 20, y + row / 2, 12, middle);
      text(part.count.toLocaleString('en'), quantityX, y + row / 2, 12, { ...middle, align: 'right' });
      if (withSpares)
        text(spares(part.count, options.sparePercent).toLocaleString('en'), right, y + row / 2, 12, {
          ...middle,
          align: 'right',
        });
      y += row;
    }
    rule();
    const total = { bold: true, middle: true } as const;
    text(`Total, ${pieceName(options.round)}`, MARGIN + 20, y + row / 2, 12, total);
    text(plan.pieces.toLocaleString('en'), quantityX, y + row / 2, 12, { ...total, align: 'right' });
    if (withSpares) {
      const extra = parts.reduce((sum, p) => sum + spares(p.count, options.sparePercent), 0);
      text(extra.toLocaleString('en'), right, y + row / 2, 12, { ...total, align: 'right' });
    }
  }

  function sectionMap() {
    text('Section map', MARGIN, MARGIN, 18, { bold: true });
    text('Build each section, then place it where its number is shown.', MARGIN, MARGIN + 9, 11);
    const top = MARGIN + 18;
    const { x, y, scale } = picture(top, bottom - top);
    // All the white lines go under all the black ones, so the edges show on any colour.
    for (const [line, shade] of [[1.4, 255], [0.5, 0]]) {
      doc.setDrawColor(shade);
      doc.setLineWidth(line);
      for (const s of sections)
        doc.rect(x + s.x * scale, y + s.y * scale, s.width * scale, s.height * scale);
    }
    for (const section of sections) {
      const left = x + section.x * scale;
      const up = y + section.y * scale;
      const width = section.width * scale;
      const height = section.height * scale;
      const radius = Math.min(7, width * 0.42, height * 0.42);
      doc.setFillColor(255, 255, 255);
      doc.setLineWidth(0.3);
      doc.circle(left + width / 2, up + height / 2, radius, 'FD');
      text(String(section.number), left + width / 2, up + height / 2, (radius / MM_PER_POINT) * 1.05, {
        bold: true,
        align: 'center',
        middle: true,
      });
    }
  }

  function sectionPage(section: Section) {
    const { parts: used } = section;
    text(`Section ${section.number} of ${sections.length}`, MARGIN, MARGIN, 18, { bold: true });
    text(
      `Columns ${section.x + 1} to ${section.x + section.width}, rows ${section.y + 1} to ${section.y + section.height}`,
      MARGIN,
      MARGIN + 9,
      11,
    );

    const hasEmpty = used.reduce((sum, p) => sum + p.count, 0) < section.width * section.height;
    const columns = 3;
    const lines = Math.ceil(used.length / columns);
    const countsHeight = 9 + lines * 6.5 + (hasEmpty ? 6 : 0);
    const label = 7;
    const top = MARGIN + 17 + label;
    // Every section uses the size that fits a full one, so all pages match.
    const cell = Math.min(
      (innerW - label) / SECTION_SIZE,
      (bottom - top - countsHeight - 4) / SECTION_SIZE,
    );
    const left = MARGIN + label;

    for (let col = 0; col < section.width; col++)
      text(String(section.x + col + 1), left + (col + 0.5) * cell, top - 3, 9, { align: 'center', middle: true });
    for (let row = 0; row < section.height; row++)
      text(String(section.y + row + 1), left - 2, top + (row + 0.5) * cell, 9, { align: 'right', middle: true });

    const colourOf = new Map(used.map((p) => [p.number, p.colour]));
    for (let row = 0; row < section.height; row++)
      for (let col = 0; col < section.width; col++) {
        const number = plan.numbers[(section.y + row) * mosaic.width + section.x + col];
        const x = left + col * cell;
        const y = top + row * cell;
        if (number) {
          swatch({ number, colour: colourOf.get(number)! }, x, y, cell);
        } else {
          doc.setDrawColor(150);
          doc.setLineWidth(0.15);
          doc.rect(x, y, cell, cell);
          doc.line(x, y + cell, x + cell, y);
        }
      }
    doc.setDrawColor(0);
    doc.setLineWidth(0.6);
    doc.rect(left, top, section.width * cell, section.height * cell);

    let y = top + section.height * cell + 5;
    text(`Parts for this section: ${used.reduce((sum, p) => sum + p.count, 0)}`, MARGIN, y, 11, { bold: true });
    y += 6;
    used.forEach((part, i) => {
      const x = MARGIN + Math.floor(i / lines) * (innerW / columns);
      const lineY = y + (i % lines) * 6.5;
      swatch(part, x, lineY, 5.5);
      text(`${part.count} x ${palette[part.colour].name}`, x + 7.5, lineY + 2.75, 10, { middle: true });
    });
    if (hasEmpty) text('Leave cells with a diagonal line empty.', MARGIN, y + lines * 6.5 + 1, 10);
  }

  const steps = [cover, partsList, sectionMap, ...sections.map((s) => () => sectionPage(s))];
  for (const [i, step] of steps.entries()) {
    if (i > 0) doc.addPage();
    step();
    await onPage(i + 1, steps.length);
  }
  const pages = doc.getNumberOfPages();
  for (let page = 1; page <= pages; page++) {
    doc.setPage(page);
    text(`Page ${page} of ${pages}`, pageW / 2, pageH - MARGIN, 9, { align: 'center' });
  }
  return doc.output('blob');
}
