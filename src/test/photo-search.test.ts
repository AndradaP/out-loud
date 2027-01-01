import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { PhotoUrls } from "@/lib/boards/photo-urls";
import { fetchFoundPhoto, readPixabay, searchDirectly } from "@/lib/photo-search/pixabay";
import { fetchPixabayPhoto, searchPixabay } from "@/lib/photo-search/pixabay.server";

const photo = (id: number, change: Record<string, unknown> = {}) => ({
  id,
  pageURL: `https://pixabay.com/photos/sea-${id}/`,
  tags: "sea, waves",
  webformatURL: `https://pixabay.com/get/${id}_640.jpg`,
  webformatWidth: 640,
  webformatHeight: 480,
  largeImageURL: `https://pixabay.com/get/${id}_1280.jpg`,
  user: "Ana Pop",
  ...change,
});

describe("reading search results", () => {
  it("keeps the photo and who took it", () => {
    const { photos } = readPixabay({ totalHits: 1, hits: [photo(1)] }, 1);
    expect(photos[0]).toMatchObject({
      id: 1,
      src: "https://pixabay.com/get/1_1280.jpg",
      credit: { name: "Ana Pop", url: "https://pixabay.com/photos/sea-1/" },
    });
  });

  it("knows whether there are more pages", () => {
    expect(readPixabay({ totalHits: 25, hits: [photo(1)] }, 1).more).toBe(true);
    expect(readPixabay({ totalHits: 25, hits: [photo(1)] }, 2).more).toBe(false);
  });

  it("leaves out photos with addresses from anywhere else", () => {
    const { photos } = readPixabay(
      {
        totalHits: 4,
        hits: [
          photo(1, { pageURL: "javascript:alert(1)" }),
          photo(2, { largeImageURL: "https://evil.example/a" }),
          photo(3, { webformatURL: "https://pixabay.com.evil.example/get/a" }),
          photo(4),
        ],
      },
      1,
    );
    expect(photos.map(({ id }) => id)).toEqual([4]);
  });
});

describe("asking Pixabay", () => {
  const fetchMock = vi.fn<typeof fetch>();
  beforeEach(() => vi.stubGlobal("fetch", fetchMock));
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
    fetchMock.mockReset();
  });

  it("says search is off without a key", async () => {
    vi.stubEnv("PIXABAY_API_KEY", "");
    expect(await searchPixabay("sea", 1)).toEqual({ result: { status: "off" }, seconds: 0 });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("asks once for the same search", async () => {
    vi.stubEnv("PIXABAY_API_KEY", "key");
    fetchMock.mockImplementation(async () => Response.json({ totalHits: 1, hits: [photo(1)] }));
    await searchPixabay("Beach", 1);
    expect((await searchPixabay("beach", 1)).result.status).toBe("ok");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("knows the limit from other problems, and remembers neither", async () => {
    vi.stubEnv("PIXABAY_API_KEY", "key");
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    const usedUp = { status: 429, headers: { "X-RateLimit-Remaining": "0" } };
    fetchMock.mockResolvedValueOnce(new Response(null, usedUp));
    expect(await searchPixabay("home", 1)).toMatchObject({ result: { status: "limit" } });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    fetchMock.mockResolvedValueOnce(new Response(null, { status: 500 }));
    expect(await searchPixabay("home", 1)).toMatchObject({ result: { status: "failed" } });
    fetchMock.mockResolvedValueOnce(Response.json({ totalHits: 0, hits: [] }));
    expect((await searchPixabay("home", 1)).result.status).toBe("ok");
  });
});

describe("searching straight from the browser", () => {
  const fetchMock = vi.fn<typeof fetch>();
  beforeEach(() => vi.stubGlobal("fetch", fetchMock));
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    fetchMock.mockReset();
  });

  it("finds photos, and asks once for the same search", async () => {
    fetchMock.mockImplementation(async () => Response.json({ totalHits: 1, hits: [photo(1)] }));
    expect(await searchDirectly("key", "Lake & hills", 1)).toMatchObject({ status: "ok" });
    await searchDirectly("key", "lake & hills", 1);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const url = new URL(String(fetchMock.mock.calls[0]?.[0]));
    expect(url.origin + url.pathname).toBe("https://pixabay.com/api/");
    expect(url.searchParams.get("q")).toBe("Lake & hills");
    expect(url.searchParams.get("safesearch")).toBe("true");
  });

  it("leaves it to the server when that doesn't work, and doesn't log the key", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    fetchMock.mockRejectedValueOnce(new TypeError("https://pixabay.com/api/?key=my-key"));
    expect(await searchDirectly("my-key", "storm", 1)).toBeNull();
    fetchMock.mockResolvedValueOnce(new Response(null, { status: 429 }));
    expect(await searchDirectly("my-key", "storm", 1)).toBeNull();
    expect(JSON.stringify(warn.mock.calls)).not.toContain("my-key");
  });
});

describe("when Pixabay refuses at random", () => {
  const fetchMock = vi.fn<typeof fetch>();
  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal("fetch", fetchMock);
    vi.stubEnv("PIXABAY_API_KEY", "key");
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
    fetchMock.mockReset();
  });
  const refused = () => new Response(null, { status: 429 });

  it("asks again, and gives up after three times", async () => {
    fetchMock.mockResolvedValueOnce(refused()).mockResolvedValueOnce(refused());
    fetchMock.mockResolvedValueOnce(Response.json({ totalHits: 1, hits: [photo(1)] }));
    const found = searchPixabay("cabin", 1);
    await vi.runAllTimersAsync();
    expect((await found).result.status).toBe("ok");

    fetchMock.mockReset();
    fetchMock.mockImplementation(async () => refused());
    const none = searchPixabay("piano", 1);
    await vi.runAllTimersAsync();
    expect((await none).result.status).toBe("limit");
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });
});

describe("keeping a searched photo", () => {
  const fetchMock = vi.fn<typeof fetch>();
  beforeEach(() => vi.stubGlobal("fetch", fetchMock));
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
    fetchMock.mockReset();
  });

  const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0]);
  const found = (id: number) => {
    const [first] = readPixabay({ totalHits: 1, hits: [photo(id)] }, 1).photos;
    if (!first) throw new Error("no photo");
    return first;
  };

  const image = () => new Response(jpeg, { headers: { "content-type": "binary/octet-stream" } });
  const addresses = () => fetchMock.mock.calls.map(([address]) => address);

  it("fetches a chosen photo straight from Pixabay, without asking the app", async () => {
    fetchMock.mockResolvedValueOnce(image());
    expect((await fetchFoundPhoto(found(1))).type).toBe("image/jpeg");
    expect(addresses()).toEqual(["https://pixabay.com/get/1_1280.jpg"]);
  });

  it("goes through the app when the browser can't read it", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    fetchMock.mockRejectedValueOnce(new TypeError("blocked"));
    fetchMock.mockResolvedValueOnce(image());
    expect((await fetchFoundPhoto(found(1))).type).toBe("image/jpeg");
    expect(addresses()[1]).toBe("/api/photo/1");
  });

  it("settles for the medium photo, and says why when nothing works", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const refused = () =>
      new Response("find: find 429", { status: 404, headers: { "content-type": "text/plain" } });
    fetchMock.mockResolvedValueOnce(new Response("<html>"));
    fetchMock.mockResolvedValueOnce(refused());
    fetchMock.mockResolvedValueOnce(image());
    expect((await fetchFoundPhoto(found(1))).type).toBe("image/jpeg");
    expect(addresses()[2]).toBe("https://pixabay.com/get/1_640.jpg");

    fetchMock.mockRejectedValueOnce(new TypeError("blocked"));
    fetchMock.mockResolvedValueOnce(refused());
    fetchMock.mockResolvedValueOnce(new Response(null, { status: 403 }));
    await expect(fetchFoundPhoto(found(1))).rejects.toMatchObject({
      code: "direct: TypeError, app: 404 find: find 429, medium: 403",
    });
  });

  it("looks a photo up by its number, and doesn't rely on its label", async () => {
    vi.stubEnv("PIXABAY_API_KEY", "secret-key");
    fetchMock.mockResolvedValueOnce(Response.json({ totalHits: 1, hits: [photo(501)] }));
    fetchMock.mockResolvedValueOnce(
      new Response(jpeg, { headers: { "content-type": "binary/octet-stream" } }),
    );
    const { photo: kept } = await fetchPixabayPhoto(501);
    expect(kept?.type).toBe("image/jpeg");
    expect(fetchMock.mock.calls[1]?.[0]).toBe("https://pixabay.com/get/501_1280.jpg");
  });

  it("falls back to the medium photo, and never gives away the key or an address", async () => {
    vi.stubEnv("PIXABAY_API_KEY", "secret-key");
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    const lookUp = () => Response.json({ totalHits: 1, hits: [photo(502)] });
    fetchMock.mockResolvedValueOnce(lookUp());
    fetchMock.mockResolvedValueOnce(new Response(null, { status: 403 }));
    fetchMock.mockResolvedValueOnce(new Response(jpeg));
    expect((await fetchPixabayPhoto(502)).photo?.type).toBe("image/jpeg");
    expect(fetchMock.mock.calls[2]?.[0]).toBe("https://pixabay.com/get/502_640.jpg");

    fetchMock.mockResolvedValueOnce(lookUp());
    fetchMock.mockResolvedValueOnce(new Response(null, { status: 403 }));
    fetchMock.mockResolvedValueOnce(new Response("<html>"));
    expect(await fetchPixabayPhoto(502)).toEqual({
      problem: "large: 403, medium: not a photo",
    });

    fetchMock.mockRejectedValueOnce(new TypeError("https://pixabay.com/api/?key=secret-key"));
    expect(await fetchPixabayPhoto(503)).toEqual({ problem: "find: TypeError" });
  });

  it("never loads a board's photo from another site", async () => {
    const unused = () => {
      throw new Error("not needed");
    };
    const urls = new PhotoUrls("board", null, unused, unused);
    await expect(urls.load("https://pixabay.com/get/1_1280.jpg")).rejects.toThrow();
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
