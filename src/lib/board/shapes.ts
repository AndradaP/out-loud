import type { ShapeKind } from "./types";

/** Drawn in a 100 by 100 box and stretched to fit. The rest are plain rounded boxes. */
export const SHAPE_PATHS: Partial<Record<ShapeKind, string>> = {
  heart:
    "M50 96 C18 72 2 52 2 31 C2 15 14 3 28 3 C38 3 46 9 50 18 C54 9 62 3 72 3 C86 3 98 15 98 31 C98 52 82 72 50 96 Z",
  star: "M50 4 L61.5 37 L96.5 37.8 L68.6 58.9 L78.7 92.4 L50 72.4 L21.3 92.4 L31.4 58.9 L3.5 37.8 L38.5 37 Z",
  bubble:
    "M14 0 H86 A14 14 0 0 1 100 14 V62 A14 14 0 0 1 86 76 H44 L20 100 L25 76 H14 A14 14 0 0 1 0 62 V14 A14 14 0 0 1 14 0 Z",
};

/** Softens the star's points. */
export const shapeStroke = (shape: ShapeKind) => (shape === "star" ? 3 : 0);
