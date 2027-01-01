// Cropping never touches the photo itself. A board remembers which part of the photo to
// show and what outline to give it, so both can be changed or removed later.
import { MIN_SIZE } from "./geometry";
import { angleOf, placeTurned, turnVector } from "./rotate";
import { SHAPE_PATHS } from "./shapes";
import type { Box, Crop, PhotoElement, PhotoFrame } from "./types";

export type CropHandle = "n" | "s" | "e" | "w" | "nw" | "ne" | "sw" | "se" | "move";

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

export const WHOLE: Crop = { x: 0, y: 0, w: 1, h: 1 };

/** The part of the photo that shows. Anything that makes no sense counts as no crop. */
export function cropOf({ crop }: Pick<PhotoElement, "crop">): Crop {
  if (!crop) return WHOLE;
  const { x, y, w, h } = crop;
  const sound =
    [x, y, w, h].every(Number.isFinite) &&
    x >= 0 &&
    y >= 0 &&
    w > 0.001 &&
    h > 0.001 &&
    x + w <= 1.001 &&
    y + h <= 1.001;
  return sound ? { x, y, w, h } : WHOLE;
}

/** Where the whole photo would sit on the board if none of it were hidden or turned. */
export function wholePhotoBox(photo: PhotoElement): Box {
  const crop = cropOf(photo);
  const w = photo.w / crop.w;
  const h = photo.h / crop.h;
  return { x: photo.x - crop.x * w, y: photo.y - crop.y * h, w, h };
}

export type CropPatch = Box & { crop: Crop };

function showPart(whole: Box, part: Box): CropPatch {
  return {
    ...part,
    crop: {
      x: (part.x - whole.x) / whole.w,
      y: (part.y - whole.y) / whole.h,
      w: part.w / whole.w,
      h: part.h / whole.h,
    },
  };
}

/** Drags one edge, corner or the middle of the crop. The photo stays where it is. */
export function dragCrop(photo: PhotoElement, handle: CropHandle, right: number, down: number) {
  const angle = angleOf(photo);
  const { x, y } = turnVector(right, down, -angle);
  return placeTurned(photo, dragUpright(photo, handle, x, y), angle);
}

function dragUpright(photo: PhotoElement, handle: CropHandle, dx: number, dy: number) {
  const whole = wholePhotoBox(photo);
  const right = whole.x + whole.w;
  const bottom = whole.y + whole.h;
  const part = { x: photo.x, y: photo.y, w: photo.w, h: photo.h };
  if (handle === "move") {
    part.x = clamp(part.x + dx, whole.x, right - part.w);
    part.y = clamp(part.y + dy, whole.y, bottom - part.h);
    return showPart(whole, part);
  }
  const minW = Math.min(MIN_SIZE, photo.w);
  const minH = Math.min(MIN_SIZE, photo.h);
  if (handle.includes("w")) {
    const x = clamp(part.x + dx, whole.x, part.x + part.w - minW);
    part.w += part.x - x;
    part.x = x;
  }
  if (handle.includes("e")) part.w = clamp(part.w + dx, minW, right - part.x);
  if (handle.includes("n")) {
    const y = clamp(part.y + dy, whole.y, part.y + part.h - minH);
    part.h += part.y - y;
    part.y = y;
  }
  if (handle.includes("s")) part.h = clamp(part.h + dy, minH, bottom - part.y);
  return showPart(whole, part);
}

/** Width over height that suits each outline. The others follow the crop as it is. */
const FRAME_RATIOS: Partial<Record<PhotoFrame, number>> = { circle: 1, heart: 1, arch: 0.75 };

/** Gives a photo an outline, cropping it around the same middle when the outline needs it. */
export function framePhoto(photo: PhotoElement, frame: PhotoFrame | null) {
  const ratio = frame ? FRAME_RATIOS[frame] : undefined;
  if (!ratio) return { frame };
  const whole = wholePhotoBox(photo);
  const area = Math.sqrt(photo.w * photo.h * ratio);
  const w = Math.min(area, whole.w, whole.h * ratio);
  const h = w / ratio;
  const part = {
    x: clamp(photo.x + (photo.w - w) / 2, whole.x, whole.x + whole.w - w),
    y: clamp(photo.y + (photo.h - h) / 2, whole.y, whole.y + whole.h - h),
    w,
    h,
  };
  return { frame, ...placeTurned(photo, showPart(whole, part), angleOf(photo)) };
}

/** Shows all of the photo again. Outlines that would stretch out of shape are removed. */
export function showWholePhoto(photo: PhotoElement) {
  const frame = photo.frame && FRAME_RATIOS[photo.frame] ? null : (photo.frame ?? null);
  const whole = wholePhotoBox(photo);
  return { frame, ...placeTurned(photo, showPart(whole, whole), angleOf(photo)) };
}

export const isCropped = (photo: PhotoElement) => {
  const { w, h } = cropOf(photo);
  return w < 0.999 || h < 0.999;
};

const round = (value: number) => Math.round(value * 100) / 100;

/** The outline as a path `w` by `h` big, or null for a plain photo. */
export function framePath(frame: PhotoFrame | null | undefined, w: number, h: number) {
  const [W, H] = [round(w), round(h)];
  if (frame === "rounded") {
    const r = round(Math.min(w, h) * 0.1);
    return `M${r} 0H${round(w - r)}A${r} ${r} 0 0 1 ${W} ${r}V${round(h - r)}A${r} ${r} 0 0 1 ${round(w - r)} ${H}H${r}A${r} ${r} 0 0 1 0 ${round(h - r)}V${r}A${r} ${r} 0 0 1 ${r} 0Z`;
  }
  if (frame === "circle") {
    const [rx, ry] = [round(w / 2), round(h / 2)];
    return `M0 ${ry}A${rx} ${ry} 0 0 1 ${W} ${ry}A${rx} ${ry} 0 0 1 0 ${ry}Z`;
  }
  if (frame === "arch") {
    const rx = round(w / 2);
    const ry = round(Math.min(w / 2, h));
    return `M0 ${H}V${ry}A${rx} ${ry} 0 0 1 ${W} ${ry}V${H}Z`;
  }
  if (frame === "heart") {
    let across = false;
    // The heart is drawn from pairs of numbers, x then y, in a 100 by 100 box.
    return (SHAPE_PATHS.heart ?? "").replace(/[\d.]+/g, (number) => {
      across = !across;
      return String(round((Number(number) * (across ? w : h)) / 100));
    });
  }
  return null;
}
