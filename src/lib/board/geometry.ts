import { settles, type Grip } from "./settle";
import {
  BOARD_HEIGHT,
  BOARD_WIDTH,
  type BoardElement,
  type Box,
  type ElementPatch,
  type Handle,
} from "./types";

export const MIN_SIZE = 48;
export const MAX_SIZE = 3000;
export const MIN_TEXT_SIZE = 18;
export const MAX_TEXT_SIZE = 480;
export const MIN_TEXT_WIDTH = 90;

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

/** Keeps the middle of an element on the board so it can never be lost off the edge. */
export function clampPosition(x: number, y: number, box: Box): { x: number; y: number } {
  return {
    x: clamp(x, -box.w / 2, BOARD_WIDTH - box.w / 2),
    y: clamp(y, -box.h / 2, BOARD_HEIGHT - box.h / 2),
  };
}

/**
 * The frame drawn around a selected element of `w` by `h`: never smaller than `least`, so that a
 * finger fits inside it. It shares its middle with the element.
 */
export function frameAround(w: number, h: number, least: number): Box {
  const [wide, high] = [Math.max(w, least), Math.max(h, least)];
  return { x: (w - wide) / 2, y: (h - high) / 2, w: wide, h: high };
}

/** Lines on the board, by their place: `x` for one going up and down, `y` for one across. */
export type Lines = { x?: number; y?: number };

/** Settles an element's middle on the board's center lines, each line by itself. */
export function settleOnCenter(
  at: { x: number; y: number },
  box: Box,
  reach: number,
  grips: { x: Grip; y: Grip },
): { x: number; y: number; lines: Lines } {
  const x = (BOARD_WIDTH - box.w) / 2;
  const y = (BOARD_HEIGHT - box.h) / 2;
  const onX = settles(grips.x, at.x - x, reach);
  const onY = settles(grips.y, at.y - y, reach);
  return {
    x: onX ? x : at.x,
    y: onY ? y : at.y,
    lines: { ...(onX && { x: BOARD_WIDTH / 2 }), ...(onY && { y: BOARD_HEIGHT / 2 }) },
  };
}

/** Places a resized box so the corner or side opposite the dragged handle stays put. */
function anchor(box: Box, handle: Handle, w: number, h: number): Box {
  const fromLeft = handle === "ne" || handle === "se" || handle === "e";
  const fromTop = handle === "sw" || handle === "se" || handle === "e" || handle === "w";
  return {
    x: fromLeft ? box.x : box.x + box.w - w,
    y: fromTop ? box.y : box.y + box.h - h,
    w,
    h,
  };
}

function cornerSizes(box: Box, handle: Handle, dx: number, dy: number) {
  const sx = handle === "ne" || handle === "se" ? 1 : -1;
  const sy = handle === "sw" || handle === "se" ? 1 : -1;
  return { w: box.w + sx * dx, h: box.h + sy * dy };
}

/** How far something can be scaled before it is too small or too big. */
export function scaleLimits(type: BoardElement["type"], box: Box, size: number) {
  if (type === "text") {
    return {
      min: Math.max(MIN_TEXT_SIZE / size, MIN_TEXT_WIDTH / box.w),
      max: MAX_TEXT_SIZE / size,
    };
  }
  return { min: MIN_SIZE / Math.min(box.w, box.h), max: MAX_SIZE / Math.max(box.w, box.h) };
}

/** Scales an element around its middle, as a pinch does. */
export function scaleElementPatch(
  type: BoardElement["type"],
  box: Box,
  size: number,
  factor: number,
): ElementPatch {
  const limits = scaleLimits(type, box, size);
  const f = clamp(factor, limits.min, limits.max);
  const w = box.w * f;
  const h = box.h * f;
  const x = box.x + (box.w - w) / 2;
  const y = box.y + (box.h - h) / 2;
  if (type === "text") return { x, y, w, size: size * f };
  return { x, y, w, h };
}

/**
 * Works out an element's new place and size while one of its handles is dragged.
 * Shapes stretch freely unless `keepProportions` is set; photos and text never stretch.
 */
export function resizeElementPatch(
  type: BoardElement["type"],
  box: Box,
  size: number,
  handle: Handle,
  dx: number,
  dy: number,
  keepProportions = false,
): ElementPatch {
  if (handle === "e" || handle === "w") {
    const min = type === "text" ? MIN_TEXT_WIDTH : MIN_SIZE;
    const w = clamp(box.w + (handle === "e" ? dx : -dx), min, MAX_SIZE);
    const next = anchor(box, handle, w, box.h);
    return { x: next.x, w };
  }

  const raw = cornerSizes(box, handle, dx, dy);

  if (type === "shape" && !keepProportions) {
    const next = anchor(
      box,
      handle,
      clamp(raw.w, MIN_SIZE, MAX_SIZE),
      clamp(raw.h, MIN_SIZE, MAX_SIZE),
    );
    return next;
  }

  // Everything else keeps its proportions.
  const limits = scaleLimits(type, box, size);
  const projected = (raw.w * box.w + raw.h * box.h) / (box.w * box.w + box.h * box.h);
  const f = clamp(projected, limits.min, limits.max);
  const next = anchor(box, handle, box.w * f, box.h * f);
  if (type === "text") return { x: next.x, y: next.y, w: next.w, size: size * f };
  return next;
}
