import { describe, expect, it } from "vitest";

import {
  clampMove,
  groupBox,
  moveGroup,
  pickInside,
  resizeGroup,
  scaleGroup,
  type GroupItem,
} from "@/lib/board/group";

const photo = (id: string, x: number, y: number, w = 200, h = 100, angle = 0): GroupItem => ({
  id,
  type: "photo",
  box: { x, y, w, h },
  size: 0,
  angle,
});
const pair = [photo("a", 100, 100), photo("b", 400, 300)];

describe("a group", () => {
  it("has one box around it, also around something tilted", () => {
    expect(groupBox(pair)).toEqual({ x: 100, y: 100, w: 500, h: 300 });
    const turned = groupBox([photo("a", 100, 100, 200, 100, 90)]);
    expect(turned.w).toBeCloseTo(100);
    expect(turned.h).toBeCloseTo(200);
  });

  it("keeps the opposite corner in place while it is resized", () => {
    const patches = resizeGroup(pair, "se", 250, 150);
    expect(patches["a"]).toMatchObject({ x: 100, y: 100, w: 300, h: 150 });
    expect(patches["b"]).toMatchObject({ x: 550, y: 400, w: 300, h: 150 });
    const back = resizeGroup(pair, "nw", 250, 150);
    expect(back["b"]!.x! + back["b"]!.w!).toBeCloseTo(600);
    expect(back["b"]!.y! + back["b"]!.h!).toBeCloseTo(400);
  });

  it("scales writing too, and stops together when one thing can't get smaller", () => {
    const text: GroupItem = {
      id: "t",
      type: "text",
      box: { x: 100, y: 500, w: 400, h: 80 },
      size: 36,
      angle: 0,
    };
    const patches = scaleGroup([...pair, text], { x: 0, y: 0 }, 0.01);
    expect(patches["t"]!.size).toBe(18);
    expect(patches["a"]!.w).toBe(100);
  });

  it("stays on the board", () => {
    const move = clampMove(pair, 5000, -5000);
    expect(move).toEqual({ x: 580, y: -150 });
    expect(moveGroup(pair, move.x, move.y)["b"]).toEqual({ x: 980, y: 150 });
    const patches = scaleGroup(pair, { x: 100, y: 100 }, 50);
    expect(patches["b"]!.x! + patches["b"]!.w! / 2).toBeLessThanOrEqual(1080.001);
  });

  it("picks up what has its middle in the box, drawn in any direction", () => {
    expect(pickInside(pair, { x: 300, y: 260 }, { x: 0, y: 0 })).toEqual(["a"]);
    expect(pickInside(pair, { x: 0, y: 0 }, { x: 1080, y: 1350 })).toEqual(["a", "b"]);
  });
});
