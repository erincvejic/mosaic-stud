import { palette } from '../colourSets';
import { mixHex } from '../core/colour';
import { EMPTY } from '../core/match';
import type { Mosaic } from '../core/pipeline';
import type { PieceStyle } from '../state';
import { context2d } from './dom';

const ROUND_RADIUS = 0.48; // of a cell
const ROUND_COVERS = Math.PI * ROUND_RADIUS ** 2;

/** One 1x1 piece seen from above. A round piece needs the baseplate colour behind it. */
function drawPiece(hex: string, size: number, baseplate: string | null): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = context2d(canvas);
  const centre = size / 2;
  const radius = size * 0.31;
  const line = Math.max(1, size * 0.05);
  ctx.fillStyle = baseplate ?? hex;
  ctx.fillRect(0, 0, size, size);
  if (baseplate) {
    ctx.fillStyle = hex;
    ctx.beginPath();
    ctx.arc(centre, centre, size * ROUND_RADIUS, 0, Math.PI * 2);
    ctx.fill();
    // A thin rim keeps the shape visible when the piece and baseplate match.
    ctx.strokeStyle = 'rgb(0 0 0 / 25%)';
    ctx.lineWidth = line;
    ctx.beginPath();
    ctx.arc(centre, centre, size * ROUND_RADIUS - line / 2, 0, Math.PI * 2);
    ctx.stroke();
  } else {
    ctx.fillStyle = 'rgb(0 0 0 / 18%)';
    ctx.fillRect(size - line, 0, line, size);
    ctx.fillRect(0, size - line, size, line);
  }
  ctx.fillStyle = 'rgb(0 0 0 / 28%)';
  ctx.beginPath();
  ctx.arc(centre + line * 0.7, centre + line * 0.7, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = hex;
  ctx.beginPath();
  ctx.arc(centre, centre, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgb(255 255 255 / 14%)';
  ctx.fill();
  return canvas;
}

/** An empty cell: bare baseplate, with only the outline of its stud. */
function drawEmpty(baseplate: string, size: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = context2d(canvas);
  ctx.fillStyle = baseplate;
  ctx.fillRect(0, 0, size, size);
  ctx.lineWidth = Math.max(1, size * 0.04);
  for (const [shift, colour] of [[0.03, 'rgb(0 0 0 / 22%)'], [-0.01, 'rgb(255 255 255 / 22%)']] as const) {
    ctx.strokeStyle = colour;
    ctx.beginPath();
    ctx.arc(size * (0.5 + shift), size * (0.5 + shift), size * 0.3, 0, Math.PI * 2);
    ctx.stroke();
  }
  return canvas;
}

/** Draws one cell of the mosaic: a piece, or bare baseplate where it is empty. */
export function drawCell(colour: number, style: PieceStyle, size: number): HTMLCanvasElement {
  const plate = palette[style.baseplate].hex;
  return colour === EMPTY
    ? drawEmpty(plate, size)
    : drawPiece(palette[colour].hex, size, style.round ? plate : null);
}

/** The colour of a cell too small to draw in detail, blended with the baseplate as the eye would. */
export function flatColour(colour: number, style: PieceStyle): string {
  const plate = palette[style.baseplate].hex;
  if (colour === EMPTY) return plate;
  const { hex } = palette[colour];
  return style.round ? mixHex(hex, plate, ROUND_COVERS) : hex;
}

/** The whole mosaic as a picture, with `cell` pixels for each stud. */
export function renderMosaic(mosaic: Mosaic, style: PieceStyle, cell: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = mosaic.width * cell;
  canvas.height = mosaic.height * cell;
  const ctx = context2d(canvas);
  const drawn = new Map<number, HTMLCanvasElement>();
  mosaic.cells.forEach((colour, i) => {
    let piece = drawn.get(colour);
    if (!piece) drawn.set(colour, (piece = drawCell(colour, style, cell)));
    ctx.drawImage(piece, (i % mosaic.width) * cell, Math.floor(i / mosaic.width) * cell);
  });
  return canvas;
}
