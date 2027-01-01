import { ImageOff } from "lucide-react";
import type { CSSProperties } from "react";

import { cropOf, framePath } from "@/lib/board/crop";
import type { PhotoElement } from "@/lib/board/types";
import { usePhotoUrl } from "@/lib/boards/photo-urls";
import { cn } from "@/lib/utils";

type Props = {
  photo: PhotoElement;
  /** Without the gentle arrival, for a second copy of a photo that is already showing. */
  still?: boolean;
};

export function PhotoView({ photo, still = false }: Props) {
  const { url, retry, missing } = usePhotoUrl(photo.src);
  const { w, h } = photo;
  const crop = cropOf(photo);
  const outline = framePath(photo.frame, w, h);
  const window: CSSProperties = outline ? { clipPath: `path("${outline}")` } : {};
  if (missing)
    return (
      <div
        role="img"
        aria-label="This photo can't be shown"
        className="pointer-events-none flex size-full flex-col items-center justify-center gap-4 overflow-hidden bg-lilac p-4 text-center font-sans text-soft-ink"
        // Sizes are in board units, which are smaller on screen.
        style={{ ...window, fontSize: Math.min(36, w / 10) }}
      >
        <ImageOff className="size-[2em] shrink-0" aria-hidden="true" />
        <span className="leading-tight">This photo can't be shown</span>
      </div>
    );
  if (!url) return null;
  return (
    <div className="pointer-events-none size-full overflow-hidden" style={window}>
      <img
        src={url}
        alt="Your photo"
        draggable={false}
        onError={retry}
        className={cn("block max-w-none object-cover", !still && "photo-settle")}
        style={{
          width: w / crop.w,
          height: h / crop.h,
          // Kept apart from `transform`, which the gentle arrival uses.
          scale: photo.flip ? "-1 1" : undefined,
          marginLeft: (-crop.x * w) / crop.w,
          marginTop: (-crop.y * h) / crop.h,
        }}
      />
    </div>
  );
}
