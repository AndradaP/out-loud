import { SHAPE_PATHS, shapeStroke } from "@/lib/board/shapes";
import type { ShapeKind } from "@/lib/board/types";

/** Where writing may sit inside each shape, as percentages from each edge. */
export const SHAPE_TEXT_INSET: Record<ShapeKind, string> = {
  circle: "15%",
  rectangle: "7%",
  pill: "10% 13%",
  heart: "20% 20% 36%",
  star: "39% 31% 30%",
  bubble: "8% 9% 30%",
};

export function ShapeArt({ shape, fill }: { shape: ShapeKind; fill: string }) {
  const path = SHAPE_PATHS[shape];
  if (path) {
    return (
      <svg
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
        aria-hidden="true"
        className="absolute inset-0 size-full"
      >
        <path
          d={path}
          fill={fill}
          stroke={fill}
          strokeWidth={shapeStroke(shape)}
          strokeLinejoin="round"
        />
      </svg>
    );
  }
  return (
    <div
      aria-hidden="true"
      className="absolute inset-0"
      style={{
        backgroundColor: fill,
        borderRadius: shape === "circle" ? "50%" : shape === "pill" ? 9999 : 0,
      }}
    />
  );
}
