import { handleCursor } from "@/lib/board/rotate";
import type { Handle } from "@/lib/board/types";

const HANDLE_NAMES: Record<Handle, string> = {
  nw: "Resize from the top left",
  ne: "Resize from the top right",
  sw: "Resize from the bottom left",
  se: "Resize from the bottom right",
  w: "Make narrower or wider from the left",
  e: "Make narrower or wider from the right",
};

const HIT = 32;

/**
 * A dot to resize with. It stays the same size on the page, whatever size the board is. What it
 * sits on is `width` by `height`: on something small it takes less of the inside, which is there
 * to move it, and more of the outside.
 */
export function HandleDot({
  handle,
  left,
  top,
  width,
  height,
  scale,
  angle = 0,
}: {
  handle: Handle;
  left: number;
  top: number;
  width: number;
  height: number;
  scale: number;
  angle?: number;
}) {
  const px = 1 / scale;
  const hit = HIT * px;
  const out = (length: number) => Math.max(0, hit / 2 - length / 4);
  const right = handle.includes("w") ? -out(width) : out(width);
  const down = handle.length === 1 ? 0 : handle.includes("n") ? -out(height) : out(height);
  return (
    <div
      data-handle={handle}
      title={HANDLE_NAMES[handle]}
      className="pointer-events-auto absolute flex items-center justify-center"
      style={{
        left: left + right - hit / 2,
        top: top + down - hit / 2,
        width: hit,
        height: hit,
        cursor: handleCursor(handle, angle),
      }}
    >
      <div
        className="rounded-full bg-card"
        style={{
          width: 13 * px,
          height: 13 * px,
          border: `${1.5 * px}px solid var(--plum)`,
          transform: `translate(${-right}px, ${-down}px)`,
        }}
      />
    </div>
  );
}
