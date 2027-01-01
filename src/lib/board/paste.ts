// Pictures copied elsewhere and pasted onto the board.
import { isApple } from "./save-picture";

const EXTENSIONS: Record<string, string> = { "image/jpeg": "jpg", "image/svg+xml": "svg" };
const PICTURE = /\.(jpe?g|png|webp|hei[cf])$/i;

const isPicture = (file: File) => file.type.startsWith("image/") || PICTURE.test(file.name);

/** The pictures among what was pasted. Words, and other kinds of files, are left out. */
export function pastedPictures(data: Pick<DataTransfer, "files" | "items"> | null): File[] {
  const files = Array.from(data?.files ?? []);
  // Some browsers only list a copied picture among the items.
  const listed = files.length
    ? files
    : Array.from(data?.items ?? []).flatMap((item) =>
        item.kind === "file" ? (item.getAsFile() ?? []) : [],
      );
  return listed.filter(isPicture);
}

/** Phones have no paste keys, so they get a button. */
export function offersPasteButton(): boolean {
  return typeof window !== "undefined" && window.matchMedia("(pointer: coarse)").matches;
}

/**
 * Whether a page may read copied pictures by itself. An iPhone only hands a page PNG pictures
 * that way, and most photos aren't, so there the phone's own paste is used instead.
 */
export function canReadCopied(): boolean {
  const { userAgent, maxTouchPoints } = navigator;
  return (
    typeof navigator.clipboard?.read === "function" &&
    !isApple({ userAgent, touchPoints: maxTouchPoints })
  );
}

/** Asks for the phone's own paste into what has the focus. True if something was pasted. */
export function askForPaste(): boolean {
  try {
    return document.execCommand("paste");
  } catch {
    return false;
  }
}

/**
 * Reads copied pictures after a tap. Browsers only allow it straight after one, and may ask
 * the person first. Saying no there is an error here.
 */
export async function readCopiedPictures(): Promise<File[]> {
  const items = await navigator.clipboard.read();
  const pictures = await Promise.all(
    items.map(async (item) => {
      const type = item.types.find((each) => each.startsWith("image/"));
      if (!type) return [];
      const extension = EXTENSIONS[type] ?? type.slice("image/".length);
      return [new File([await item.getType(type)], `pasted.${extension}`, { type })];
    }),
  );
  return pictures.flat();
}
