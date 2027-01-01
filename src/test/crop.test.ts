import { describe, expect, it } from "vitest";

import { createPhoto, updateElement } from "@/lib/board/board";
import {
  cropOf,
  dragCrop,
  framePath,
  framePhoto,
  isCropped,
  showWholePhoto,
  wholePhotoBox,
} from "@/lib/board/crop";
import type { PhotoElement } from "@/lib/board/types";

const photo: PhotoElement = { id: "p", type: "photo", x: 100, y: 200, w: 600, h: 400, src: "s" };
const box = ({ x, y, w, h }: PhotoElement) => ({ x, y, w, h });

describe("cropping", () => {
  it("hides one side and leaves the photo where it is", () => {
    const cropped = { ...photo, ...dragCrop(photo, "w", 150, 0) };
    expect(box(cropped)).toEqual({ x: 250, y: 200, w: 450, h: 400 });
    expect(cropped.crop).toEqual({ x: 0.25, y: 0, w: 0.75, h: 1 });
    expect(wholePhotoBox(cropped)).toEqual(box(photo));
  });

  it("can't go past the photo or shrink to nothing", () => {
    expect(dragCrop(photo, "se", 900, 900)).toMatchObject(box(photo));
    expect(dragCrop(photo, "nw", 900, 900)).toMatchObject({ w: 48, h: 48, x: 652, y: 552 });
  });

  it("slides over the photo without changing size", () => {
    const cropped = { ...photo, ...dragCrop(photo, "e", -300, 0) };
    expect(dragCrop(cropped, "move", 1000, 50)).toMatchObject({ x: 400, y: 200, w: 300, h: 400 });
  });

  it("keeps its crop when the photo is made bigger", () => {
    const cropped = { ...photo, ...dragCrop(photo, "e", -300, 0) };
    const bigger = { ...cropped, w: 600, h: 800 };
    expect(wholePhotoBox(bigger)).toEqual({ x: 100, y: 200, w: 1200, h: 800 });
  });

  it("brings the whole photo back", () => {
    const cropped = { ...photo, ...dragCrop(photo, "nw", 120, 80) };
    expect(isCropped(cropped)).toBe(true);
    const whole = { ...cropped, ...showWholePhoto(cropped) };
    expect(isCropped(whole)).toBe(false);
    expect(box(whole).w).toBeCloseTo(600);
  });

  it("ignores a crop that makes no sense", () => {
    expect(cropOf({ crop: { x: 0.5, y: 0, w: 2, h: 1 } })).toEqual({ x: 0, y: 0, w: 1, h: 1 });
    expect(cropOf({ crop: { x: 0, y: 0, w: 0, h: Number.NaN } }).w).toBe(1);
  });
});

describe("photo shapes", () => {
  it("makes a round circle from the middle of a wide photo", () => {
    const round = { ...photo, ...framePhoto(photo, "circle") };
    expect(round.w).toBeCloseTo(round.h);
    expect(round.x + round.w / 2).toBeCloseTo(400);
    expect(wholePhotoBox(round).w).toBeCloseTo(600);
  });

  it("doesn't shrink the photo while shapes are tried out", () => {
    let tried: PhotoElement = { ...photo, ...framePhoto(photo, "circle") };
    const first = tried.w;
    for (const frame of ["arch", "heart", "circle", "arch", "circle"] as const)
      tried = { ...tried, ...framePhoto(tried, frame) };
    expect(tried.w).toBeGreaterThan(first * 0.8);
  });

  it("changes nothing else for a plain or rounded photo", () => {
    expect(framePhoto(photo, "rounded")).toEqual({ frame: "rounded" });
    expect(framePhoto(photo, null)).toEqual({ frame: null });
    expect(framePath(null, 10, 10)).toBeNull();
  });

  it("fits the outline to the photo", () => {
    expect(framePath("heart", 200, 100)).toMatch(/^M100 96 C36 72/);
  });

  it("is one step to undo", () => {
    const board = { background: "#fff", elements: [createPhoto("p", "s", 300, 200)] };
    const next = updateElement(board, "p", { frame: "arch" });
    expect(next.elements[0]).toMatchObject({ frame: "arch" });
  });
});
