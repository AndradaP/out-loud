import { afterEach, describe, expect, it, vi } from "vitest";

import { createInitialBoard, createText, isUntouched } from "@/lib/board/board";
import { nearestSpot, putCursor } from "@/lib/board/caret";

/** Two lines, "plant" and "figs", with letters of 10 by 20 and the second line 30 lower. */
function field() {
  const node = document.createElement("span");
  node.append("plant\n", "figs");
  document.body.append(node);
  const lines = [...node.childNodes];
  Range.prototype.getClientRects = function (this: Range) {
    const top = lines.indexOf(this.startContainer as ChildNode) * 30;
    return [new DOMRect(this.startOffset * 10, top, 10, 20)] as unknown as DOMRectList;
  };
  return node;
}

const original = Range.prototype.getClientRects;
const place = (x: number, y: number) => {
  const spot = nearestSpot(field(), x, y);
  return spot && [spot.node.data, spot.offset, spot.level];
};

describe("the cursor in a text", () => {
  afterEach(() => {
    Range.prototype.getClientRects = original;
    document.body.replaceChildren();
  });

  it("goes between the letters nearest to a tap", () => {
    vi.stubGlobal(
      "DOMRect",
      class {
        left: number;
        right: number;
        top: number;
        bottom: number;
        constructor(x: number, y: number, w: number, h: number) {
          [this.left, this.right, this.top, this.bottom] = [x, x + w, y, y + h];
        }
      },
    );
    expect(place(22, 10)).toEqual(["plant\n", 2, true]);
    expect(place(27, 10)).toEqual(["plant\n", 3, true]);
    expect(place(12, 45)).toEqual(["figs", 1, true]);
    // Above, below and beside the writing.
    expect(place(22, -15)).toEqual(["plant\n", 2, false]);
    expect(place(12, 70)).toEqual(["figs", 1, false]);
    expect(place(300, 45)).toEqual(["figs", 4, true]);
    // After the first line, and not after its line break.
    expect(place(300, 10)).toEqual(["plant\n", 5, true]);

    const node = field();
    putCursor(node, 12, 70);
    const selection = window.getSelection();
    expect([selection?.anchorNode, selection?.anchorOffset]).toEqual([node.lastChild, 1]);
    vi.unstubAllGlobals();
  });

  it("has nowhere to go in an empty text", () => {
    expect(nearestSpot(document.createElement("span"), 5, 5)).toBeNull();
  });

  it("only writes over what the app put there", () => {
    expect(isUntouched(createText("a").text)).toBe(true);
    const [title] = createInitialBoard().elements;
    expect(title?.type === "text" && isUntouched(title.text)).toBe(true);
    expect(isUntouched("Plant figs")).toBe(false);
  });
});
