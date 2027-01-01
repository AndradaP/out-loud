export const BOARD_WIDTH = 1080;
export const BOARD_HEIGHT = 1350;

export type FontKey = "serif" | "clean" | "handwritten" | "headline";
export type Align = "left" | "center" | "right";
export type ShapeKind = "circle" | "rectangle" | "pill" | "heart" | "star" | "bubble";

type ElementBase = {
  id: string;
  x: number;
  y: number;
  /** Degrees clockwise, around its middle. */
  angle?: number;
};

export type TextElement = ElementBase & {
  type: "text";
  w: number;
  text: string;
  font: FontKey;
  size: number;
  color: string;
  highlight: string | null;
  align?: Align;
};

export type ShapeElement = ElementBase & {
  type: "shape";
  shape: ShapeKind;
  w: number;
  h: number;
  fill: string;
  text: string;
  font: FontKey;
  size: number;
  color: string;
  align?: Align;
};

/** A part of a photo, in fractions of its width and height. */
export type Crop = { x: number; y: number; w: number; h: number };
/** The outline of a photo. None is a plain rectangle. */
export type PhotoFrame = "rounded" | "circle" | "heart" | "arch";

export type PhotoCredit = { name: string; url: string };

export type PhotoElement = ElementBase & {
  type: "photo";
  w: number;
  h: number;
  /** `upload:<file>`, a photo kept with the board. */
  src: string;
  /** Who took a photo from search, and its page on Pixabay. */
  credit?: PhotoCredit;
  /** The part of the photo that shows. The photo itself is always kept whole. */
  crop?: Crop;
  frame?: PhotoFrame | null;
  /** Mirrored left to right. */
  flip?: boolean;
};

/** Writing is in the middle unless someone chose otherwise. */
export const alignOf = ({ align }: { align?: Align }): Align =>
  align === "left" || align === "right" ? align : "center";

export type BoardElement = TextElement | ShapeElement | PhotoElement;

export type Board = { background: string; elements: BoardElement[] };

export type ElementPatch = Partial<{
  x: number;
  y: number;
  w: number;
  h: number;
  size: number;
  text: string;
  font: FontKey;
  color: string;
  highlight: string | null;
  fill: string;
  crop: Crop;
  frame: PhotoFrame | null;
  angle: number;
  flip: boolean;
  align: Align;
}>;

export type Box = { x: number; y: number; w: number; h: number };
export type Handle = "nw" | "ne" | "sw" | "se" | "e" | "w";
