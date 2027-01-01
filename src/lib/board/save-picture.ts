// Browsers and phones differ in how a picture gets into someone's photos.
export type SaveWay = "share" | "download" | "elsewhere";

export type Phone = { userAgent: string; touchPoints: number; canShare: boolean };

export const isApple = ({ userAgent, touchPoints }: Omit<Phone, "canShare">) =>
  // iPads say they are Macs, but no Mac has a touchscreen.
  /iPhone|iPad|iPod/.test(userAgent) || (userAgent.includes("Macintosh") && touchPoints > 1);

/** Another Android app's own built-in browser, such as Instagram's. */
const isInsideAndroidApp = ({ userAgent }: Phone) => /; wv\)|FBAN|FBAV|Instagram/.test(userAgent);

/**
 * - iPhone and iPad: the share sheet has "Save Image". Without it, a download can replace the
 *   whole page with the picture and save nothing, so people are sent to Safari instead.
 * - Android: a download shows up in the phone's photos, while its share sheet has no "save".
 *   Built-in browsers inside other apps often ignore downloads.
 */
export function saveWay(phone: Phone): SaveWay {
  if (isApple(phone)) return phone.canShare ? "share" : "elsewhere";
  return isInsideAndroidApp(phone) ? "elsewhere" : "download";
}

export function canShareFile(file: File): boolean {
  return typeof navigator.canShare === "function" && navigator.canShare({ files: [file] });
}
