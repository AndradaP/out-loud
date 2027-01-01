import type { PhotoCredit } from "@/lib/board/types";

/** A photo from search, with only what the app uses. */
export type FoundPhoto = {
  id: number;
  width: number;
  height: number;
  alt: string;
  thumb: string;
  /** Works for a day. A chosen photo is copied to the board, never linked to. */
  src: string;
  credit: PhotoCredit;
};

export type SearchResult =
  | { status: "ok"; photos: FoundPhoto[]; more: boolean }
  /** `limit`: too many searches for now. `off`: search isn't set up. */
  | { status: "limit" | "off" | "failed" };

export const PIXABAY_HOME = "https://pixabay.com/";
export const PER_PAGE = 24;

/** Boards can be copied from other people, so web addresses on them are never just trusted. */
export const isPixabayImage = (src: string) =>
  src.startsWith(`${PIXABAY_HOME}get/`) || src.startsWith("https://cdn.pixabay.com/");
export const isPixabayPage = (url: string) => url.startsWith(PIXABAY_HOME);

const text = (value: unknown) => (typeof value === "string" ? value : "");

/** Reads Pixabay's answer and leaves out anything that isn't a usable photo. */
export function readPixabay(
  answer: unknown,
  page: number,
): { photos: FoundPhoto[]; more: boolean } {
  const { hits, totalHits } = (answer ?? {}) as { hits?: unknown; totalHits?: unknown };
  if (!Array.isArray(hits)) throw new Error("Unexpected answer from photo search");
  return {
    more: page * PER_PAGE < Number(totalHits),
    photos: hits.flatMap((photo: Record<string, unknown>) => {
      const found: FoundPhoto = {
        id: Number(photo["id"]),
        width: Number(photo["webformatWidth"]),
        height: Number(photo["webformatHeight"]),
        alt: text(photo["tags"]).slice(0, 200),
        thumb: text(photo["webformatURL"]),
        src: text(photo["largeImageURL"]),
        credit: { name: text(photo["user"]).slice(0, 100), url: text(photo["pageURL"]) },
      };
      const usable =
        found.id > 0 &&
        found.width > 0 &&
        found.height > 0 &&
        isPixabayImage(found.thumb) &&
        isPixabayImage(found.src) &&
        isPixabayPage(found.credit.url);
      return usable ? [found] : [];
    }),
  };
}

export const searchParams = (key: string, query: string, page: number) => ({
  key,
  q: query,
  image_type: "photo",
  safesearch: "true",
  page: String(page),
  per_page: String(PER_PAGE),
});

export const pixabayUrl = (params: Record<string, string>) =>
  `${PIXABAY_HOME}api/?${new URLSearchParams(params)}`;

// Pixabay asks for searches to be kept for a day, which is also how long its photo addresses work.
export const CACHE_MS = 24 * 60 * 60 * 1000;

const asked = new Map<string, { result: SearchResult; expires: number }>();

/**
 * Searches straight from the browser, so that everyone asks from their own connection. Nothing
 * comes back if that didn't work, and the app's server can still be asked.
 */
export async function searchDirectly(
  key: string,
  query: string,
  page: number,
): Promise<SearchResult | null> {
  const name = `${page}:${query.toLowerCase()}`;
  const known = asked.get(name);
  if (known && known.expires > Date.now()) return known.result;
  try {
    const response = await fetch(pixabayUrl(searchParams(key, query, page)), {
      credentials: "omit",
      signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) throw new Error(`Pixabay answered ${response.status}`);
    const result: SearchResult = { status: "ok", ...readPixabay(await response.json(), page) };
    asked.set(name, { result, expires: Date.now() + CACHE_MS });
    return result;
  } catch (error) {
    console.warn("Searching directly failed", reasonFor(error));
    return null;
  }
}

export class FetchPhotoError extends Error {
  constructor(public code: string) {
    super(`The photo couldn't be fetched (${code})`);
  }
}

/** Goes by the photo's first bytes, because its label can be missing or wrong. */
export function imageType(bytes: Uint8Array): string | null {
  const starts = (...first: number[]) => first.every((byte, index) => bytes[index] === byte);
  if (starts(0xff, 0xd8, 0xff)) return "image/jpeg";
  if (starts(0x89, 0x50, 0x4e, 0x47)) return "image/png";
  const text = String.fromCharCode(...bytes.subarray(0, 12));
  return text.startsWith("RIFF") && text.endsWith("WEBP") ? "image/webp" : null;
}

const reasonFor = (error: unknown) =>
  !(error instanceof Error) ? "unknown" : error.name === "Error" ? error.message : error.name;

/**
 * Fetches a chosen photo, so it can be kept with the board. Straight from Pixabay first: the
 * app's server shares its address with others, so Pixabay often tells it to come back later.
 */
export async function fetchFoundPhoto({ id, src, thumb }: FoundPhoto): Promise<File> {
  const problems: string[] = [];
  const read = async (address: string, options: RequestInit) => {
    const response = await fetch(address, { ...options, signal: AbortSignal.timeout(20_000) });
    if (!response.ok) {
      const plain = response.headers.get("content-type")?.startsWith("text/plain");
      const reason = plain && address.startsWith("/") ? (await response.text()).slice(0, 80) : "";
      throw new Error(`${response.status} ${reason}`.trim());
    }
    const bytes = await response.arrayBuffer();
    const type = imageType(new Uint8Array(bytes));
    if (!type) throw new Error("not a photo");
    return new File([bytes], String(id), { type });
  };
  const direct: RequestInit = { credentials: "omit" };
  const ways: [string, string, RequestInit][] = [
    ["direct", src, direct],
    ["app", `/api/photo/${id}`, {}],
    // Already on screen in the results, and a browser may refuse to read that copy.
    ["medium", thumb, { ...direct, cache: "reload" }],
  ];
  for (const [step, address, options] of ways) {
    try {
      return await read(address, options);
    } catch (error) {
      console.warn(`Photo ${id}: ${step} failed`, error);
      problems.push(`${step}: ${reasonFor(error)}`);
    }
  }
  throw new FetchPhotoError(problems.join(", "));
}
