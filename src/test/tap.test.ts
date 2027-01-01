import { describe, expect, it } from "vitest";

import { pickTapped, type Tappable } from "@/lib/board/tap";

const FINGER = 130;
const photo: Tappable = { id: "photo", angle: 0, box: { x: 100, y: 100, w: 800, h: 600 } };
/** Its box is much wider than its words. */
const words: Tappable = {
  id: "words",
  angle: 0,
  box: { x: 200, y: 300, w: 600, h: 70 },
  shows: { x: 400, y: 305, w: 200, h: 60 },
};
const pick = (items: Tappable[], x: number, y: number) => pickTapped(items, { x, y }, FINGER);

describe("what a tap is meant for", () => {
  it("is what lies under the finger, in front", () => {
    expect(pick([photo, words], 500, 330)).toBe("words");
    expect(pick([words, photo], 500, 330)).toBe("photo");
    expect(pick([photo, words], 500, 600)).toBe("photo");
    expect(pick([photo, words], 950, 900)).toBeUndefined();
  });

  it("is small writing when it is just beside it, on a photo or on the board", () => {
    expect(pick([photo, words], 500, 290)).toBe("words");
    expect(pick([words], 500, 390)).toBe("words");
    expect(pick([photo, words], 500, 420)).toBe("photo");
  });

  it("goes through the empty part of a text to what is behind it", () => {
    expect(pick([photo, words], 230, 330)).toBe("photo");
    // With nothing behind it, the text is still meant.
    expect(pick([words], 230, 330)).toBe("words");
  });

  it("is the nearer one of two small things", () => {
    const below: Tappable = { id: "below", angle: 0, box: { x: 400, y: 385, w: 200, h: 60 } };
    expect(pick([words, below], 500, 370)).toBe("words");
    expect(pick([words, below], 500, 381)).toBe("below");
  });

  it("keeps to a small thing under the finger, and to a photo beside a text", () => {
    const small: Tappable = { id: "small", angle: 0, box: { x: 400, y: 366, w: 150, h: 150 } };
    expect(pick([small, words], 500, 370)).toBe("small");
    const beside: Tappable = { id: "beside", angle: 0, box: { x: 100, y: 370, w: 800, h: 600 } };
    expect(pick([beside, words], 500, 375)).toBe("beside");
  });

  it("follows something tilted", () => {
    const upright: Tappable = { ...words, angle: 90 };
    expect(pick([upright], 500, 420)).toBe("words");
    expect(pick([photo, upright], 420, 335)).toBe("photo");
  });
});
