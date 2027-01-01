// Talks to Pixabay from the app's server, for when a browser can't reach it by itself.
import {
  CACHE_MS,
  imageType,
  isPixabayImage,
  pixabayUrl,
  readPixabay,
  searchParams,
  type FoundPhoto,
  type SearchResult,
} from "./pixabay";

const CACHE_SIZE = 300;

const cache = new Map<string, { result: SearchResult; expires: number }>();

/** `seconds` is how much longer the result may be reused. */
type Answer = { result: SearchResult; seconds: number };

/** Pixabay's own hosts may refuse a request that doesn't say what is asking. */
const HEADERS = { "User-Agent": "vision-board-app/1.0", Accept: "image/jpeg,image/png,image/*" };
const MAX_PHOTO_BYTES = 15 * 1024 * 1024;

const once = (status: "limit" | "off" | "failed"): Answer => ({ result: { status }, seconds: 0 });

// Pixabay refuses many requests from a shared server, seemingly at random, long before our
// own allowance is used up. The next try often works.
const PAUSES_MS = [250, 700];

/** Asks Pixabay, and asks again when it refuses for no reason of ours. */
async function ask(params: Record<string, string>): Promise<Response> {
  const url = pixabayUrl(params);
  const once = () => fetch(url, { signal: AbortSignal.timeout(10_000) });
  let response = await once();
  for (const pause of PAUSES_MS) {
    const usedUp = response.headers.get("X-RateLimit-Remaining") === "0";
    if (response.status !== 429 || usedUp) break;
    await new Promise((resolve) => setTimeout(resolve, pause));
    response = await once();
  }
  return response;
}

/** Missing until it is entered in Lovable. */
export const pixabayKey = () => process.env["PIXABAY_API_KEY"]?.trim() || null;

export async function searchPixabay(query: string, page: number): Promise<Answer> {
  const key = pixabayKey();
  if (!key) return once("off");

  const name = `${page}:${query.toLowerCase()}`;
  const known = cache.get(name);
  const left = known ? known.expires - Date.now() : 0;
  if (known && left > 0) return { result: known.result, seconds: Math.floor(left / 1000) };

  try {
    const response = await ask(searchParams(key, query, page));
    if (response.status === 429) return once("limit");
    if (!response.ok) throw new Error(`Pixabay answered ${response.status}`);
    const result: SearchResult = { status: "ok", ...readPixabay(await response.json(), page) };
    cache.delete(name);
    cache.set(name, { result, expires: Date.now() + CACHE_MS });
    const [oldest] = cache.keys();
    if (cache.size > CACHE_SIZE && oldest !== undefined) cache.delete(oldest);
    return { result, seconds: CACHE_MS / 1000 };
  } catch (error) {
    console.error("Photo search failed", error);
    return once("failed");
  }
}

/** A photo's current addresses, from an earlier search if there was one. */
async function findPhoto(id: number): Promise<FoundPhoto | undefined> {
  const now = Date.now();
  for (const { result, expires } of cache.values()) {
    if (result.status !== "ok" || expires <= now) continue;
    const known = result.photos.find((photo) => photo.id === id);
    if (known) return known;
  }
  const key = pixabayKey();
  if (!key) throw new Error("off");
  const response = await ask({ key, id: String(id) });
  if (!response.ok) throw new Error(`find ${response.status}`);
  return readPixabay(await response.json(), 1).photos[0];
}

type Photo = { bytes: ArrayBuffer; type: string };

async function download(src: string): Promise<Photo> {
  const response = await fetch(src, { headers: HEADERS, signal: AbortSignal.timeout(15_000) });
  if (!response.ok) throw new Error(String(response.status));
  if (!isPixabayImage(response.url || src)) throw new Error("moved");
  const bytes = await response.arrayBuffer();
  const type = imageType(new Uint8Array(bytes));
  if (!type || bytes.byteLength > MAX_PHOTO_BYTES) throw new Error("not a photo");
  return { bytes, type };
}

/**
 * Fetches a chosen photo: the large one, or the medium one if that doesn't work.
 * `problem` says in a few characters what went wrong, without any addresses in it.
 */
export async function fetchPixabayPhoto(id: number): Promise<{ photo?: Photo; problem: string }> {
  const problems: string[] = [];
  const note = (step: string, error: unknown) => {
    console.error(`Photo ${id}: ${step} failed`, error);
    // Only our own short messages are passed on.
    const { name, message } = error instanceof Error ? error : new Error("unknown");
    problems.push(`${step}: ${name === "Error" ? message : name}`);
  };
  let found: FoundPhoto | undefined;
  try {
    found = await findPhoto(id);
  } catch (error) {
    note("find", error);
  }
  if (!found) return { problem: problems[0] ?? "find: gone" };
  for (const [step, src] of [
    ["large", found.src],
    ["medium", found.thumb],
  ] as const) {
    try {
      return { photo: await download(src), problem: "" };
    } catch (error) {
      note(step, error);
    }
  }
  return { problem: problems.join(", ") };
}
