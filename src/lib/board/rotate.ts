// Everything turns around its own middle, so its place and size stay those of the upright
// element. A flipped photo's crop is measured on the photo as it shows, already flipped.
import type { Lines } from "./geometry";
import { settles, type Grip } from "./settle";
import type { BoardElement, Box, PhotoElement } from "./types";

/** Degrees from which something settles when it is straight. */
const SNAP = 4;

/** Between -180 and 180, with 180 for upside down. */
function tidy(angle: number) {
  const turned = ((angle % 360) + 360) % 360;
  return Math.round((turned > 180 ? turned - 360 : turned) * 10) / 10;
}

/** In degrees, clockwise. Anything that makes no sense counts as upright. */
export function angleOf({ angle }: Pick<BoardElement, "angle">): number {
  return typeof angle === "number" && Number.isFinite(angle) ? tidy(angle) : 0;
}

/** Turns a direction by `angle` degrees clockwise. */
export function turnVector(x: number, y: number, angle: number) {
  const radians = (angle * Math.PI) / 180;
  const [cos, sin] = [Math.cos(radians), Math.sin(radians)];
  return { x: x * cos - y * sin, y: x * sin + y * cos };
}

/**
 * Places `next`, worked out as if the element were upright, so that what it shares with `box`
 * doesn't move on the turned element. The middle it turns around has moved, which this evens out.
 */
export function placeTurned<T extends Box>(box: Box, next: T, angle: number): T {
  if (angle === 0) return next;
  const middle = { x: box.x + box.w / 2, y: box.y + box.h / 2 };
  const moved = turnVector(next.x + next.w / 2 - middle.x, next.y + next.h / 2 - middle.y, angle);
  return { ...next, x: middle.x + moved.x - next.w / 2, y: middle.y + moved.y - next.h / 2 };
}

/** Straight up, down and sideways are easy to hit. In steps of 15 degrees with `steps`. */
export function settleAngle(angle: number, grip: Grip, steps = false): number {
  if (steps) return tidy(Math.round(angle / 15) * 15);
  const straight = Math.round(angle / 90) * 90;
  return tidy(settles(grip, angle - straight, SNAP) ? straight : angle);
}

/** The line a straight element lies along, through its middle. None while it is tilted. */
export function straightLine({ x, y, w, h }: Box, angle: number): Lines {
  if (angle % 90 !== 0) return {};
  return angle % 180 === 0 ? { y: y + h / 2 } : { x: x + w / 2 };
}

/** A quarter turn clockwise. Something tilted turns as far as the next straight position. */
export const quarterTurn = (element: BoardElement) => ({
  angle: tidy((Math.floor(angleOf(element) / 90) + 1) * 90),
});

/** Mirrors a photo left to right as it is seen, however it is turned, and keeps its tilt. */
export function flipPhoto(photo: PhotoElement) {
  const angle = angleOf(photo);
  const straight = Math.round(angle / 90) * 90;
  const { crop } = photo;
  return {
    flip: !photo.flip,
    angle: tidy(angle - 2 * straight),
    ...(crop && { crop: { ...crop, x: Math.max(0, 1 - crop.x - crop.w) } }),
  };
}

const CURSORS = ["ew-resize", "nwse-resize", "ns-resize", "nesw-resize"];
const DIRECTIONS: Record<string, number> = { e: 0, w: 0, nw: 1, se: 1, n: 2, s: 2, ne: 3, sw: 3 };

/** The arrow that points the way a side or corner moves once the element is turned. */
export function handleCursor(handle: string, angle = 0): string | undefined {
  const direction = DIRECTIONS[handle];
  if (direction === undefined) return undefined;
  return CURSORS[(((direction + Math.round(angle / 45)) % 4) + 4) % 4];
}
