import { describe, expect, it } from "vitest";

import { lightest } from "@/lib/boards/preview";

/** Stands in for a browser whose files are `full` bytes at quality 1. */
const browser = (full: number) => {
  const tried: number[] = [];
  const encode = (quality: number) => {
    tried.push(quality);
    return Promise.resolve(new Blob([new Uint8Array(Math.round(full * quality))]));
  };
  return { tried, encode };
};

describe("lightest", () => {
  it("keeps the best quality when that is light enough", async () => {
    const { tried, encode } = browser(90_000);
    expect((await lightest(encode)).size).toBe(73_800);
    expect(tried).toEqual([0.82]);
  });

  it("lowers the quality only as far as needed", async () => {
    const { tried, encode } = browser(115_000);
    expect((await lightest(encode)).size).toBeLessThanOrEqual(80_000);
    expect(tried).toEqual([0.82, 0.74, 0.66]);
  });

  it("settles for the lightest one when none is light enough", async () => {
    const { encode } = browser(400_000);
    expect((await lightest(encode)).size).toBe(200_000);
  });
});
