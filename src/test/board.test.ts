import { describe, expect, it } from "vitest";

import {
  STARTING_TEXT,
  addElement,
  createInitialBoard,
  createShape,
  createText,
  moveLayer,
  removeElement,
  setBackground,
  updateElement,
} from "@/lib/board/board";
import {
  frameAround,
  clampPosition,
  resizeElementPatch,
  scaleElementPatch,
  settleOnCenter,
} from "@/lib/board/geometry";
import { newGrip, settles } from "@/lib/board/settle";
import type { Board } from "@/lib/board/types";
import { commitHistory, createHistory, redoHistory, undoHistory } from "@/lib/board/history";

describe("a new board", () => {
  it("starts with one text box that says Vision board, with no year", () => {
    const board = createInitialBoard();
    expect(board.elements).toHaveLength(1);
    expect(board.elements[0]).toMatchObject({ type: "text", text: "Vision board" });
    expect(STARTING_TEXT).not.toMatch(/\d/);
  });
});

describe("deleting and undo", () => {
  it("lets the starting text be deleted, and undo brings it back", () => {
    const start = createInitialBoard();
    let history = createHistory(start);
    history = commitHistory(history, removeElement(history.present, "title"));
    expect(history.present.elements).toHaveLength(0);

    history = undoHistory(history);
    expect(history.present).toBe(start);

    history = redoHistory(history);
    expect(history.present.elements).toHaveLength(0);
  });

  it("does nothing when there is nothing to undo", () => {
    const history = createHistory(createInitialBoard());
    expect(undoHistory(history)).toBe(history);
    expect(redoHistory(history)).toBe(history);
  });
});

describe("layering", () => {
  it("moves an element one step forward or backward, and stops at the ends", () => {
    let board = createInitialBoard();
    board = addElement(board, createText("a"));
    board = addElement(board, createShape("b", "heart"));
    const order = (b: typeof board) => b.elements.map((element) => element.id);

    expect(order(moveLayer(board, "title", "forward"))).toEqual(["a", "title", "b"]);
    expect(order(moveLayer(board, "b", "backward"))).toEqual(["title", "b", "a"]);
    expect(moveLayer(board, "b", "forward")).toBe(board);
    expect(moveLayer(board, "title", "backward")).toBe(board);
  });
});

describe("resizing", () => {
  const box = { x: 100, y: 100, w: 400, h: 200 };

  it("keeps a photo's proportions and its opposite corner in place", () => {
    const patch = resizeElementPatch("photo", box, 0, "nw", -200, -100);
    expect(patch.w).toBeCloseTo(600);
    expect(patch.h).toBeCloseTo(300);
    expect((patch.x ?? 0) + (patch.w ?? 0)).toBeCloseTo(500);
    expect((patch.y ?? 0) + (patch.h ?? 0)).toBeCloseTo(300);
  });

  it("lets a shape stretch freely", () => {
    expect(resizeElementPatch("shape", box, 0, "se", 50, 120)).toEqual({
      x: 100,
      y: 100,
      w: 450,
      h: 320,
    });
  });

  it("keeps a shape's proportions while Shift is held", () => {
    const patch = resizeElementPatch("shape", box, 0, "se", 200, 0, true);
    expect(patch.w).toBeGreaterThan(400);
    expect((patch.w ?? 0) / (patch.h ?? 1)).toBeCloseTo(2);
    expect(patch).toMatchObject({ x: 100, y: 100 });
  });

  it("never shrinks an element away to nothing", () => {
    const patch = resizeElementPatch("photo", box, 0, "se", -5000, -5000);
    expect(Math.min(patch.w ?? 0, patch.h ?? 0)).toBeGreaterThanOrEqual(48);
  });

  it("pinching scales text around its middle", () => {
    const patch = scaleElementPatch("text", box, 50, 2);
    expect(patch).toMatchObject({ w: 800, size: 100, x: -100, y: 0 });
  });
});

describe("moving", () => {
  it("keeps the middle of an element on the board", () => {
    const box = { x: 0, y: 0, w: 400, h: 200 };
    expect(clampPosition(-9000, 9000, box)).toEqual({ x: -200, y: 1250 });
  });
});

describe("writing on dark boards", () => {
  const MIDNIGHT = "#2B2540";
  const colorOf = (board: Board, id: string) => {
    const element = board.elements.find((item) => item.id === id);
    return element?.type === "text" ? element.color : undefined;
  };

  it("turns dark text white on a dark board, and back again", () => {
    const start = createInitialBoard();
    const dark = setBackground(start, MIDNIGHT);
    expect(colorOf(dark, "title")).toBe("#FFFFFF");
    expect(setBackground(dark, start.background)).toEqual(start);
    expect(createText("new", MIDNIGHT).color).toBe("#FFFFFF");
  });

  it("leaves chosen colors and highlighted text alone", () => {
    const clay = updateElement(createInitialBoard(), "title", { color: "#D9A58F" });
    expect(colorOf(setBackground(clay, MIDNIGHT), "title")).toBe("#D9A58F");
    const marked = updateElement(createInitialBoard(), "title", { highlight: "#F8EBC4" });
    expect(colorOf(setBackground(marked, MIDNIGHT), "title")).toBe("#33263F");
  });
});

describe("center lines", () => {
  const box = { x: 0, y: 0, w: 200, h: 100 };

  it("settles on each line by itself, and only when near", () => {
    const grips = () => ({ x: newGrip(), y: newGrip() });
    expect(settleOnCenter({ x: 446, y: 20 }, box, 10, grips())).toEqual({
      x: 440,
      y: 20,
      lines: { x: 540 },
    });
    expect(settleOnCenter({ x: 451, y: 616 }, box, 10, grips())).toEqual({
      x: 451,
      y: 625,
      lines: { y: 675 },
    });
  });

  it("is easy to move past, and still catches from very near", () => {
    const grip = newGrip();
    const at = (distance: number) => settles(grip, distance, 9);
    expect([20, 8, 0, -8].map(at)).toEqual([false, true, true, true]);
    // Past it, so it can be put right beside the line.
    expect([-10, -8, -4].map(at)).toEqual([false, false, false]);
    expect(at(-2)).toBe(true);
    // From well away it catches as before.
    expect([-40, -8].map(at)).toEqual([false, true]);
  });
});

describe("the frame around something selected", () => {
  it("leaves room for a finger around something small and shares its middle", () => {
    expect(frameAround(280, 48, 130)).toEqual({ x: 0, y: -41, w: 280, h: 130 });
    expect(frameAround(60, 60, 130)).toEqual({ x: -35, y: -35, w: 130, h: 130 });
  });

  it("fits tightly around anything larger", () => {
    expect(frameAround(400, 300, 130)).toEqual({ x: 0, y: 0, w: 400, h: 300 });
  });
});
