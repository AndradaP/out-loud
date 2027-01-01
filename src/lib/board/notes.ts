import { angleOf, turnVector } from "./rotate";
import { BOARD_HEIGHT, BOARD_WIDTH, type Box, type PhotoElement } from "./types";

/** What is written on the back of a photo. Only its owner sees it, unless `shown` is on. */
export type Note = { body: string; shown: boolean };
/** By the photo's id. Kept apart from the board, so nothing that shows a board can leak one. */
export type Notes = Record<string, Note>;

export const MAX_NOTE_LENGTH = 500;
export const hasWords = (note: Pick<Note, "body"> | undefined) => (note?.body.trim() ?? "") !== "";

type Size = { width: number; height: number };

const MARGIN = 8;
const READABLE = { width: 270, height: 190 };

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

/** A photo's place on the page, in pixels from the board's top left. */
export function photoOnPage(photo: Box, stage: Size): Box {
  const x = stage.width / BOARD_WIDTH;
  const y = stage.height / BOARD_HEIGHT;
  return { x: photo.x * x, y: photo.y * y, w: photo.w * x, h: photo.h * y };
}

/**
 * Where the back of a photo goes. It keeps the photo's shape, and grows around the same
 * middle when the photo is too small to read, without leaving the board. `needed` is the
 * height a long note asks for.
 */
export function noteBox(front: Box, stage: Size, needed = 0): Box {
  const maxW = stage.width - 2 * MARGIN;
  const maxH = stage.height - 2 * MARGIN;
  const grow = Math.max(1, READABLE.width / front.w, READABLE.height / front.h);
  const w = Math.min(front.w * grow, maxW);
  const h = Math.min(Math.max(Math.min(front.h * grow, maxH), needed), maxH);
  return {
    x: clamp(front.x + (front.w - w) / 2, MARGIN, stage.width - MARGIN - w),
    y: clamp(front.y + (front.h - h) / 2, MARGIN, stage.height - MARGIN - h),
    w,
    h,
  };
}

/** Where the lower right edge of each outline runs diagonally, which is where a corner folds. */
const FOLDS = {
  circle: { x: 0.854, y: 0.854 },
  heart: { x: 0.86, y: 0.624 },
} as const;

/**
 * The middle of the folded corner, in pixels, kept on the part of the photo that shows. Like
 * the photo's own place, it is where the corner would be if the photo were upright.
 */
export function foldPlace(photo: PhotoElement, front: Box, stage: Size, size: number) {
  const at = photo.frame === "circle" || photo.frame === "heart" ? FOLDS[photo.frame] : null;
  const x = at ? front.x + front.w * at.x - size / 4 : front.x + front.w - size / 2;
  const y = at ? front.y + front.h * at.y - size / 4 : front.y + front.h - size / 2;
  const angle = angleOf(photo);
  const middle = { x: front.x + front.w / 2, y: front.y + front.h / 2 };
  const seen = turnVector(x - middle.x, y - middle.y, angle);
  const back = turnVector(
    clamp(middle.x + seen.x, size / 2, stage.width - size / 2) - middle.x,
    clamp(middle.y + seen.y, size / 2, stage.height - size / 2) - middle.y,
    -angle,
  );
  return { x: middle.x + back.x, y: middle.y + back.y };
}
