// Prepares photos from the device for the board. Everything here runs in the browser,
// and only inside functions, so the module is safe to import during server rendering.

export const MAX_UPLOAD_BYTES = 25 * 1024 * 1024;
const MAX_EDGE = 2000;

export type PhotoProblem = "type" | "size" | "unreadable";

export class PhotoError extends Error {
  problem: PhotoProblem;
  constructor(problem: PhotoProblem) {
    super(problem);
    this.problem = problem;
  }
}

export type PreparedPhoto = {
  blob: Blob;
  extension: "jpg" | "png";
  width: number;
  height: number;
};

type Kind = "jpeg" | "png" | "webp" | "heic";

function kindOf(file: File): Kind | null {
  const type = file.type.toLowerCase();
  const name = file.name.toLowerCase();
  if (type === "image/jpeg" || /\.jpe?g$/.test(name)) return "jpeg";
  if (type === "image/png" || name.endsWith(".png")) return "png";
  if (type === "image/webp" || name.endsWith(".webp")) return "webp";
  if (type === "image/heic" || type === "image/heif" || /\.hei[cf]$/.test(name)) return "heic";
  return null;
}

type Drawable = { source: CanvasImageSource; width: number; height: number; release: () => void };

async function decode(blob: Blob): Promise<Drawable> {
  if (typeof createImageBitmap === "function") {
    try {
      const bitmap = await createImageBitmap(blob, { imageOrientation: "from-image" });
      return {
        source: bitmap,
        width: bitmap.width,
        height: bitmap.height,
        release: () => bitmap.close(),
      };
    } catch {
      // Fall through to the image element, which can open some files this cannot.
    }
  }
  const url = URL.createObjectURL(blob);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    return {
      source: image,
      width: image.naturalWidth,
      height: image.naturalHeight,
      release: () => URL.revokeObjectURL(url),
    };
  } catch (error) {
    URL.revokeObjectURL(url);
    throw error;
  }
}

function isSeeThrough(context: CanvasRenderingContext2D, width: number, height: number) {
  const { data } = context.getImageData(0, 0, width, height);
  for (let alpha = 3; alpha < data.length; alpha += 4) if (data[alpha] !== 255) return true;
  return false;
}

/**
 * Turns a chosen file into a picture the board can show. The photo is redrawn, which
 * keeps only its pixels: hidden details such as where it was taken are left behind.
 *
 * Browsers copy every picture as a PNG, which makes a photo many times bigger than it
 * needs to be, so a pasted one stays a PNG only if some of it is see-through.
 */
export async function preparePhoto(file: File, pasted = false): Promise<PreparedPhoto> {
  const kind = kindOf(file);
  if (!kind) throw new PhotoError("type");
  if (file.size > MAX_UPLOAD_BYTES) throw new PhotoError("size");

  try {
    let blob: Blob = file;
    if (kind === "heic") {
      const { default: heic2any } = await import("heic2any");
      const converted = await heic2any({ blob: file, toType: "image/jpeg", quality: 0.92 });
      const first = Array.isArray(converted) ? converted[0] : converted;
      if (!first) throw new PhotoError("unreadable");
      blob = first;
    }

    const drawable = await decode(blob);
    try {
      const fit = Math.min(1, MAX_EDGE / Math.max(drawable.width, drawable.height));
      const width = Math.max(1, Math.round(drawable.width * fit));
      const height = Math.max(1, Math.round(drawable.height * fit));
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const context = canvas.getContext("2d");
      if (!context) throw new PhotoError("unreadable");
      context.drawImage(drawable.source, 0, 0, width, height);

      const keepsTransparency =
        (kind === "png" || kind === "webp") && !(pasted && !isSeeThrough(context, width, height));
      const output = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, keepsTransparency ? "image/png" : "image/jpeg", 0.9),
      );
      if (!output) throw new PhotoError("unreadable");
      return { blob: output, extension: keepsTransparency ? "png" : "jpg", width, height };
    } finally {
      drawable.release();
    }
  } catch (error) {
    if (error instanceof PhotoError) throw error;
    throw new PhotoError("unreadable");
  }
}

export const PHOTO_ACCEPT = "image/jpeg,image/png,image/webp,image/heic,image/heif,.heic,.heif";
