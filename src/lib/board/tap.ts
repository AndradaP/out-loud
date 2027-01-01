// Works out what a finger means. Writing is often smaller than a fingertip, and the box of a text
// reaches past its words, over things that can be seen and should be tapped through it.
import { turnVector } from "./rotate";
import type { Box } from "./types";

export type Tappable = {
  id: string;
  /** What turns, around its middle. For a text, this reaches past its words. */
  box: Box;
  angle: number;
  /** The part that shows. The whole box when left out. */
  shows?: Box | undefined;
};

type Point = { x: number; y: number };

/** A place on the board, as a place on the thing before it was turned. */
function onUpright({ box, angle }: Tappable, at: Point): Point {
  const middle = { x: box.x + box.w / 2, y: box.y + box.h / 2 };
  const from = turnVector(at.x - middle.x, at.y - middle.y, -angle);
  return { x: middle.x + from.x, y: middle.y + from.y };
}

function onBoard({ box, angle }: Tappable, at: Point): Point {
  const middle = { x: box.x + box.w / 2, y: box.y + box.h / 2 };
  const from = turnVector(at.x - middle.x, at.y - middle.y, angle);
  return { x: middle.x + from.x, y: middle.y + from.y };
}

/** How far a place lies outside a box, sideways and up or down. */
const outside = (box: Box, { x, y }: Point) => ({
  x: Math.max(box.x - x, x - box.x - box.w, 0),
  y: Math.max(box.y - y, y - box.y - box.h, 0),
});

const covers = (item: Tappable, at: Point, box = item.shows ?? item.box) => {
  const away = outside(box, onUpright(item, at));
  return away.x === 0 && away.y === 0;
};

/** Whether something lies on top of `under`, by its middle or either end. */
function liesOn(item: Tappable, under: Tappable) {
  const { x, y, w, h } = item.shows ?? item.box;
  return [0, 0.5, 1].some((part) =>
    covers(under, onBoard(item, { x: x + w * part, y: y + h / 2 })),
  );
}

/**
 * What a tap at `at` is meant for, among `items` from back to front. `finger` is how wide a
 * fingertip is on the board. What is under the finger comes first, except that something small
 * lying on something large also counts from just beside it.
 */
export function pickTapped(items: Tappable[], at: Point, finger: number): string | undefined {
  const hit = items.reduce((last, item, index) => (covers(item, at) ? index : last), -1);
  const under = items[hit];
  let best: { id: string; far: number } | undefined;
  if (!under || Math.min(under.box.w, under.box.h) >= 2 * finger) {
    items.forEach((item, index) => {
      if (under && (index <= hit || !liesOn(item, under))) return;
      const shows = item.shows ?? item.box;
      const away = outside(shows, onUpright(item, at));
      const reaches =
        away.x <= Math.max(0, finger - shows.w) / 2 && away.y <= Math.max(0, finger - shows.h) / 2;
      const far = Math.hypot(away.x, away.y);
      if (reaches && (!best || far <= best.far)) best = { id: item.id, far };
    });
  }
  // The empty part of a text's box still counts when nothing else is there.
  return best?.id ?? under?.id ?? items.filter((item) => covers(item, at, item.box)).at(-1)?.id;
}
