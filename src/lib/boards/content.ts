import type { Board, BoardElement } from "@/lib/board/types";

const CONTENT_VERSION = 1;
const UPLOAD_PREFIX = "upload:";

/** Uploaded photos are saved by file name. Where the file lives depends on the board. */
export const uploadRef = (file: string) => `${UPLOAD_PREFIX}${file}`;

export const uploadFile = (src: string) =>
  src.startsWith(UPLOAD_PREFIX) ? src.slice(UPLOAD_PREFIX.length) : null;

export function uploadsIn(board: Board): string[] {
  const files = board.elements.flatMap((element) => {
    const file = element.type === "photo" ? uploadFile(element.src) : null;
    return file ? [file] : [];
  });
  return [...new Set(files)];
}

/** Marks each save with the device it came from, so a lost answer isn't taken for a conflict. */
export const newStamp = (device: string) => `${device}:${crypto.randomUUID()}`;

export const stampedBy = (stamp: string | null, device: string) =>
  stamp?.startsWith(`${device}:`) ?? false;

export type StoredContent = Board & { version: number; savedBy: string };

export function toContent(board: Board, savedBy: string): StoredContent {
  return { version: CONTENT_VERSION, savedBy, ...board };
}

const KNOWN_TYPES = new Set(["text", "shape", "photo"]);

/**
 * Reads a saved board. Element details this version doesn't know, such as a photo's
 * crop, are passed through untouched, so an older open tab can't strip them on save.
 */
export function fromContent(content: unknown): { board: Board; savedBy: string | null } | null {
  if (typeof content !== "object" || content === null) return null;
  const { background, elements, savedBy } = content as Record<string, unknown>;
  if (typeof background !== "string" || !Array.isArray(elements)) return null;
  const known = elements.filter(
    (element): element is BoardElement =>
      typeof element === "object" && element !== null && KNOWN_TYPES.has(element.type),
  );
  return {
    board: { background, elements: known },
    savedBy: typeof savedBy === "string" ? savedBy : null,
  };
}
