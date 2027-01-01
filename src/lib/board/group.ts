// Several things that are moved and resized together, as if they were one.
import { scaleLimits } from "./geometry";
import { turnVector } from "./rotate";
import {
  BOARD_HEIGHT,
  BOARD_WIDTH,
  type BoardElement,
  type Box,
  type ElementPatch,
  type Handle,
} from "./types";

/** Something in a group, as it was when the group was picked up. */
export type GroupItem = {
  id: string;
  type: BoardElement["type"];
  box: Box;
  /** The size of its writing. 0 for a photo. */
  size: number;
  angle: number;
};

export type Patches = Record<string, ElementPatch>;

const middleOf = ({ x, y, w, h }: Box) => ({ x: x + w / 2, y: y + h / 2 });
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

/** The smallest upright box around everything, also around what is tilted. */
export function groupBox(items: Pick<GroupItem, "box" | "angle">[]): Box {
  const edges = items.map(({ box, angle }) => {
    const middle = middleOf(box);
    const [a, b] = [
      turnVector(box.w / 2, box.h / 2, angle),
      turnVector(box.w / 2, -box.h / 2, angle),
    ];
    const reachX = Math.max(Math.abs(a.x), Math.abs(b.x));
    const reachY = Math.max(Math.abs(a.y), Math.abs(b.y));
    return [middle.x - reachX, middle.y - reachY, middle.x + reachX, middle.y + reachY] as const;
  });
  const x = Math.min(...edges.map((edge) => edge[0]));
  const y = Math.min(...edges.map((edge) => edge[1]));
  return {
    x,
    y,
    w: Math.max(...edges.map((edge) => edge[2])) - x,
    h: Math.max(...edges.map((edge) => edge[3])) - y,
  };
}

/** How far a group can go while the middle of everything in it stays on the board. */
export function clampMove(items: Pick<GroupItem, "box">[], dx: number, dy: number) {
  const middles = items.map(({ box }) => middleOf(box));
  const range = (places: number[], size: number, move: number) =>
    clamp(move, Math.min(0, -Math.min(...places)), Math.max(0, size - Math.max(...places)));
  return {
    x: range(
      middles.map(({ x }) => x),
      BOARD_WIDTH,
      dx,
    ),
    y: range(
      middles.map(({ y }) => y),
      BOARD_HEIGHT,
      dy,
    ),
  };
}

export const moveGroup = (
  items: Pick<GroupItem, "id" | "box">[],
  dx: number,
  dy: number,
): Patches =>
  Object.fromEntries(items.map(({ id, box }) => [id, { x: box.x + dx, y: box.y + dy }]));

/** How much bigger one coordinate can get, away from the anchor, before it leaves the board. */
function furthest(place: number, anchor: number, size: number) {
  const away = place - anchor;
  if (Math.abs(away) < 0.01) return Infinity;
  return Math.max(1, ((away > 0 ? size : 0) - anchor) / away);
}

/** Scales everything around one point, writing included, so the arrangement stays the same. */
export function scaleGroup(
  items: GroupItem[],
  anchor: { x: number; y: number },
  factor: number,
): Patches {
  let [min, max] = [0, Infinity];
  for (const { type, box, size } of items) {
    const limits = scaleLimits(type, box, size);
    const middle = middleOf(box);
    min = Math.max(min, Math.min(1, limits.min));
    max = Math.min(
      max,
      Math.max(1, limits.max),
      furthest(middle.x, anchor.x, BOARD_WIDTH),
      furthest(middle.y, anchor.y, BOARD_HEIGHT),
    );
  }
  const f = clamp(factor, min, max);
  return Object.fromEntries(
    items.map(({ id, type, box, size }) => {
      const middle = middleOf(box);
      const [w, h] = [box.w * f, box.h * f];
      const x = anchor.x + (middle.x - anchor.x) * f - w / 2;
      const y = anchor.y + (middle.y - anchor.y) * f - h / 2;
      if (type === "photo") return [id, { x, y, w, h }];
      if (type === "text") return [id, { x, y, w, size: size * f }];
      return [id, { x, y, w, h, size: size * f }];
    }),
  );
}

/** Pulls a corner of the box around a group. The corner across from it stays put. */
export function resizeGroup(items: GroupItem[], handle: Handle, dx: number, dy: number): Patches {
  const { x, y, w, h } = groupBox(items);
  const [right, down] = [handle.includes("e"), handle.includes("s")];
  const pulled = (w + (right ? dx : -dx)) * w + (h + (down ? dy : -dy)) * h;
  const anchor = { x: right ? x : x + w, y: down ? y : y + h };
  return scaleGroup(items, anchor, pulled / (w * w + h * h));
}

/** What a box drawn on the board picks up: everything with its middle inside. */
export function pickInside(
  items: Pick<GroupItem, "id" | "box">[],
  from: { x: number; y: number },
  to: { x: number; y: number },
): string[] {
  const between = (value: number, a: number, b: number) =>
    value >= Math.min(a, b) && value <= Math.max(a, b);
  return items
    .filter(({ box }) => {
      const middle = middleOf(box);
      return between(middle.x, from.x, to.x) && between(middle.y, from.y, to.y);
    })
    .map(({ id }) => id);
}
