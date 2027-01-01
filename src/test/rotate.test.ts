import { describe, expect, it } from "vitest";

import { dragCrop, framePhoto, showWholePhoto, wholePhotoBox } from "@/lib/board/crop";
import { foldPlace } from "@/lib/board/notes";
import {
  angleOf,
  flipPhoto,
  handleCursor,
  placeTurned,
  quarterTurn,
  settleAngle,
  straightLine,
  turnVector,
} from "@/lib/board/rotate";
import { newGrip } from "@/lib/board/settle";
import type { Box, PhotoElement } from "@/lib/board/types";

const photo: PhotoElement = { id: "p", type: "photo", x: 100, y: 200, w: 600, h: 400, src: "s" };

/** Where a point of a box ends up on the board once the photo is turned. */
function seen(turned: PhotoElement, box: Box, across: number, down: number) {
  const middle = { x: turned.x + turned.w / 2, y: turned.y + turned.h / 2 };
  const at = turnVector(
    box.x + box.w * across - middle.x,
    box.y + box.h * down - middle.y,
    angleOf(turned),
  );
  return { x: middle.x + at.x, y: middle.y + at.y };
}
const near = (a: { x: number; y: number }, b: { x: number; y: number }) => {
  expect(a.x).toBeCloseTo(b.x, 6);
  expect(a.y).toBeCloseTo(b.y, 6);
};

describe("rotating", () => {
  it("comes back to upright after four quarter turns", () => {
    let turned = photo;
    const angles = [1, 2, 3, 4].map(() => {
      turned = { ...turned, ...quarterTurn(turned) };
      return turned.angle;
    });
    expect(angles).toEqual([90, 180, -90, 0]);
  });

  it("settles when straight, and in steps when asked", () => {
    expect(settleAngle(3, newGrip())).toBe(0);
    expect(settleAngle(-87, newGrip())).toBe(-90);
    expect(settleAngle(12, newGrip())).toBe(12);
    expect(settleAngle(22, newGrip(), true)).toBe(15);
  });

  it("shows the line a straight photo lies along", () => {
    expect(straightLine(photo, 0)).toEqual({ y: 400 });
    expect(straightLine(photo, 180)).toEqual({ y: 400 });
    expect(straightLine(photo, -90)).toEqual({ x: 400 });
    expect(straightLine(photo, 12)).toEqual({});
  });

  it("makes a tilted photo straight with the button", () => {
    const next = (angle: number) => quarterTurn({ ...photo, angle }).angle;
    expect([0, 90, 180, -90].map(next)).toEqual([90, 180, -90, 0]);
    expect([12, -3, 91, -179].map(next)).toEqual([90, 0, 180, -90]);
  });

  it("ignores an angle that makes no sense", () => {
    expect(angleOf({ angle: Number.NaN })).toBe(0);
    expect(angleOf({ angle: "x" as unknown as number })).toBe(0);
  });

  it("keeps the opposite corner in place while a turned photo is resized", () => {
    const turned = { ...photo, angle: 30 };
    const next = { ...turned, ...placeTurned(photo, { x: 100, y: 200, w: 900, h: 600 }, 30) };
    near(seen(next, next, 0, 0), seen(turned, turned, 0, 0));
  });

  it("points resize arrows the right way", () => {
    expect(handleCursor("nw")).toBe("nwse-resize");
    expect(handleCursor("nw", 90)).toBe("nesw-resize");
    expect(handleCursor("e", -90)).toBe("ns-resize");
  });
});

describe("rotating and cropping", () => {
  it.each([30, 90, 180, -135])(
    "doesn't move the photo while it is cropped at %i degrees",
    (angle) => {
      const turned = { ...photo, angle };
      // Pulls the photo's own left side inwards, whichever way that is on the board.
      const pull = turnVector(150, 0, angle);
      const cropped = { ...turned, ...dragCrop(turned, "w", pull.x, pull.y) };
      expect(cropped.crop?.x).toBeCloseTo(0.25);
      expect(cropped.crop?.w).toBeCloseTo(0.75);
      for (const corner of [0, 1])
        near(
          seen(cropped, wholePhotoBox(cropped), corner, corner),
          seen(turned, turned, corner, corner),
        );
      const whole = { ...cropped, ...showWholePhoto(cropped) };
      near(whole, turned);
    },
  );

  it("gives a turned photo an outline without moving it", () => {
    const turned = { ...photo, angle: 40 };
    const round = { ...turned, ...framePhoto(turned, "circle") };
    near(seen(round, wholePhotoBox(round), 0, 0), seen(turned, turned, 0, 0));
  });
});

describe("flipping", () => {
  it("mirrors the crop, and flipping again brings everything back", () => {
    const cropped = { ...photo, crop: { x: 0.1, y: 0.2, w: 0.5, h: 0.6 } };
    const flipped = { ...cropped, ...flipPhoto(cropped) };
    expect(flipped.flip).toBe(true);
    expect(flipped.crop.x).toBeCloseTo(0.4);
    const back = { ...flipped, ...flipPhoto(flipped) };
    expect(back.flip).toBe(false);
    expect(back.crop.x).toBeCloseTo(0.1);
  });

  it("mirrors left to right as seen on a photo lying on its side, and keeps a tilt", () => {
    expect(flipPhoto({ ...photo, angle: 90 }).angle).toBe(-90);
    expect(flipPhoto({ ...photo, angle: 10 }).angle).toBe(10);
    expect(flipPhoto({ ...photo, angle: 180 }).angle).toBe(180);
  });
});

it("keeps the folded corner of a turned photo on the board", () => {
  const stage = { width: 400, height: 500 };
  const front = { x: 250, y: 350, w: 140, h: 140 };
  const turned = { ...photo, ...front, angle: -45 };
  const at = foldPlace(turned, front, stage, 22);
  const corner = seen(turned, { ...at, w: 0, h: 0 }, 0, 0);
  expect(corner.x).toBeLessThanOrEqual(389.001);
  expect(corner.y).toBeLessThanOrEqual(489.001);
});
