import { afterEach, describe, expect, it, vi } from "vitest";

import {
  canReadCopied,
  offersPasteButton,
  pastedPictures,
  readCopiedPictures,
} from "@/lib/board/paste";

const file = (type: string) => new File(["x"], "x", { type });
const files = (...all: File[]) => ({
  files: all as unknown as FileList,
  items: [] as unknown as DataTransferItemList,
});

function browser({ coarse, read }: { coarse: boolean; read?: () => Promise<unknown> }) {
  vi.stubGlobal("matchMedia", () => ({ matches: coarse }));
  Object.defineProperty(navigator, "clipboard", { value: { read }, configurable: true });
}

afterEach(() => {
  vi.unstubAllGlobals();
  Reflect.deleteProperty(navigator, "clipboard");
});

describe("pasting pictures", () => {
  it("keeps pictures and leaves everything else", () => {
    const picture = file("image/png");
    expect(pastedPictures(files(picture, file("application/pdf")))).toEqual([picture]);
    expect(pastedPictures(files())).toEqual([]);
    expect(pastedPictures(null)).toEqual([]);
  });

  it("finds a picture that is only listed among the items", () => {
    const picture = file("image/jpeg");
    const items = [
      { kind: "string", getAsFile: () => null },
      { kind: "file", getAsFile: () => picture },
    ] as unknown as DataTransferItemList;
    expect(pastedPictures({ files: [] as unknown as FileList, items })).toEqual([picture]);
  });

  it("offers the button only on touch screens", () => {
    browser({ coarse: true });
    expect(offersPasteButton()).toBe(true);
    browser({ coarse: false });
    expect(offersPasteButton()).toBe(false);
  });

  it("leaves reading to the phone's own paste on an iPhone", () => {
    const read = async () => [];
    browser({ coarse: true, read });
    expect(canReadCopied()).toBe(true);
    const agent = vi.spyOn(navigator, "userAgent", "get");
    agent.mockReturnValue("Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X)");
    expect(canReadCopied()).toBe(false);
    agent.mockRestore();
    browser({ coarse: true });
    expect(canReadCopied()).toBe(false);
  });

  it("reads a copied picture, even when an address was copied with it", async () => {
    const getType = vi.fn(async (type: string) => new Blob(["x"], { type }));
    browser({
      coarse: true,
      read: async () => [
        { types: ["text/uri-list", "image/png"], getType },
        { types: ["text/plain"], getType },
      ],
    });
    const found = await readCopiedPictures();
    expect(found.map(({ name, type }) => [name, type])).toEqual([["pasted.png", "image/png"]]);
    expect(getType).toHaveBeenCalledTimes(1);
  });
});
