// The picture that stands for a board in link previews and the Gallery. It is as wide as
// link previews want, with the board filling the middle, so the Gallery can show just that.
import { canvasBlob } from "@/lib/board/picture";
import { BOARD_HEIGHT, BOARD_WIDTH, type Board } from "@/lib/board/types";

export const PREVIEW_WIDTH = 1200;
export const PREVIEW_HEIGHT = 630;
// The Gallery opens with these, so they are kept light. The same quality makes a file twice as
// large in Safari as in other browsers, so what counts is the size.
const MAX_BYTES = 80_000;
const QUALITIES = [0.82, 0.74, 0.66, 0.58, 0.5];
const SIDES = "#EAE2F3";

/** The best-looking picture that is light enough, or else the lightest one. */
export async function lightest(encode: (quality: number) => Promise<Blob>): Promise<Blob> {
  let best: Blob | null = null;
  for (const quality of QUALITIES) {
    const blob = await encode(quality);
    if (!best || blob.size < best.size) best = blob;
    if (best.size <= MAX_BYTES) break;
  }
  return best!;
}

export function composePreview(board: HTMLCanvasElement): Promise<Blob> {
  const canvas = document.createElement("canvas");
  canvas.width = PREVIEW_WIDTH;
  canvas.height = PREVIEW_HEIGHT;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("This browser can't draw the preview");
  const width = (PREVIEW_HEIGHT * BOARD_WIDTH) / BOARD_HEIGHT;
  context.fillStyle = SIDES;
  context.fillRect(0, 0, PREVIEW_WIDTH, PREVIEW_HEIGHT);
  context.imageSmoothingQuality = "high";
  context.drawImage(board, (PREVIEW_WIDTH - width) / 2, 0, width, PREVIEW_HEIGHT);
  return lightest((quality) => canvasBlob(canvas, "image/jpeg", quality));
}

/** The same contents always give the same text, whatever order the details are stored in. */
function inOrder(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(inOrder);
  if (typeof value !== "object" || value === null) return value;
  return Object.fromEntries(
    Object.entries(value)
      .sort(([a], [b]) => (a < b ? -1 : 1))
      .map(([key, item]) => [key, inOrder(item)]),
  );
}

/**
 * Named after what is on the board and how large and light the preview is, so an out-of-date
 * one is easy to spot.
 */
export async function previewName(board: Board): Promise<string> {
  const text = JSON.stringify([
    PREVIEW_WIDTH,
    MAX_BYTES,
    inOrder({ background: board.background, elements: board.elements }),
  ]);
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  const hex = [...new Uint8Array(digest)]
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
  const id = [
    hex.slice(0, 8),
    hex.slice(8, 12),
    hex.slice(12, 16),
    hex.slice(16, 20),
    hex.slice(20, 32),
  ].join("-");
  return `preview-${id}.jpg`;
}
