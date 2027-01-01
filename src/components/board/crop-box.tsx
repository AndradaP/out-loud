import { framePath, wholePhotoBox, type CropHandle } from "@/lib/board/crop";
import { angleOf, handleCursor } from "@/lib/board/rotate";
import type { PhotoElement } from "@/lib/board/types";

import { PhotoView } from "./photo-view";

const HANDLES: { handle: CropHandle; name: string }[] = [
  { handle: "n", name: "Crop the top" },
  { handle: "s", name: "Crop the bottom" },
  { handle: "w", name: "Crop the left side" },
  { handle: "e", name: "Crop the right side" },
  { handle: "nw", name: "Crop from the top left" },
  { handle: "se", name: "Crop from the bottom right" },
  { handle: "ne", name: "Crop from the top right" },
  { handle: "sw", name: "Crop from the bottom left" },
];

/** The whole photo, faded where it will be hidden, with edges to drag. */
export function CropBox({ photo, scale }: { photo: PhotoElement; scale: number }) {
  const px = 1 / scale;
  const hit = 34 * px;
  const angle = angleOf(photo);
  const { crop: _crop, frame: _frame, ...plain } = photo;
  const whole = { ...plain, ...wholePhotoBox(photo) };
  const { w, h, frame } = photo;
  const outline = framePath(frame, w, h);

  return (
    <div
      className="absolute left-0 top-0"
      data-testid="crop"
      style={{
        transform: `rotate(${angle}deg)`,
        transformOrigin: `${photo.x + w / 2}px ${photo.y + h / 2}px`,
      }}
    >
      <div
        data-crop-around="true"
        className="pointer-events-auto absolute left-0 top-0 opacity-35"
        style={{
          width: whole.w,
          height: whole.h,
          transform: `translate3d(${whole.x}px, ${whole.y}px, 0)`,
        }}
      >
        <PhotoView photo={whole} still />
      </div>
      <div
        data-crop-handle="move"
        className="pointer-events-auto absolute left-0 top-0 cursor-move"
        style={{
          width: w,
          height: h,
          transform: `translate3d(${photo.x}px, ${photo.y}px, 0)`,
          outline: `${1.5 * px}px solid var(--plum)`,
        }}
      >
        <PhotoView photo={photo} still />
        {outline && (
          <svg
            className="pointer-events-none absolute inset-0 size-full overflow-visible"
            aria-hidden="true"
          >
            <path d={outline} fill="none" stroke="var(--plum)" strokeWidth={1.5 * px} />
          </svg>
        )}
        {HANDLES.map(({ handle, name }) => {
          const corner = handle.length === 2;
          const upright = handle === "e" || handle === "w";
          const long = corner ? 13 : 22;
          const short = corner ? 13 : 7;
          return (
            <div
              key={handle}
              data-crop-handle={handle}
              title={name}
              className="absolute flex items-center justify-center"
              style={{
                left: (handle.includes("w") ? 0 : handle.includes("e") ? w : w / 2) - hit / 2,
                top: (handle.includes("n") ? 0 : handle.includes("s") ? h : h / 2) - hit / 2,
                width: hit,
                height: hit,
                cursor: handleCursor(handle, angle),
              }}
            >
              <div
                className="rounded-full bg-card"
                style={{
                  width: (upright ? short : long) * px,
                  height: (upright ? long : short) * px,
                  border: `${1.5 * px}px solid var(--plum)`,
                }}
              />
            </div>
          );
        })}
      </div>
    </div>
  );
}
