import {
  DEFAULT_BACKGROUND,
  DEFAULT_SHAPE_FILL,
  DEFAULT_TEXT_COLOR,
  readableTextColor,
  textColorOn,
} from "./palette";
import {
  BOARD_HEIGHT,
  BOARD_WIDTH,
  type Board,
  type BoardElement,
  type ElementPatch,
  type PhotoElement,
  type ShapeElement,
  type ShapeKind,
  type TextElement,
} from "./types";

export const STARTING_TEXT = "Vision board";
const NEW_TEXT = "Your words";

/** Whether a text still says what the app put there, for someone to write over. */
export const isUntouched = (text: string) => text === STARTING_TEXT || text === NEW_TEXT;

export function createInitialBoard(): Board {
  return {
    background: DEFAULT_BACKGROUND,
    elements: [
      {
        id: "title",
        type: "text",
        x: 140,
        y: 600,
        w: 800,
        text: STARTING_TEXT,
        font: "serif",
        size: 104,
        color: DEFAULT_TEXT_COLOR,
        highlight: null,
      },
    ],
  };
}

export function createText(id: string, background = DEFAULT_BACKGROUND): TextElement {
  const w = 620;
  return {
    id,
    type: "text",
    x: (BOARD_WIDTH - w) / 2,
    y: BOARD_HEIGHT / 2 - 50,
    w,
    text: NEW_TEXT,
    font: "clean",
    size: 56,
    color: textColorOn(background),
    highlight: null,
  };
}

const SHAPE_SIZES: Record<ShapeKind, { w: number; h: number }> = {
  circle: { w: 320, h: 320 },
  rectangle: { w: 400, h: 280 },
  pill: { w: 440, h: 200 },
  heart: { w: 340, h: 320 },
  star: { w: 340, h: 340 },
  bubble: { w: 420, h: 340 },
};

export function createShape(id: string, shape: ShapeKind): ShapeElement {
  const { w, h } = SHAPE_SIZES[shape];
  return {
    id,
    type: "shape",
    shape,
    x: (BOARD_WIDTH - w) / 2,
    y: (BOARD_HEIGHT - h) / 2,
    w,
    h,
    fill: DEFAULT_SHAPE_FILL,
    text: "",
    font: "clean",
    size: 44,
    color: DEFAULT_TEXT_COLOR,
  };
}

const PHOTO_FIT = 560;

/** A new photo lands in the middle; `stagger` nudges each one so a batch doesn't stack exactly. */
export function createPhoto(
  id: string,
  src: string,
  naturalWidth: number,
  naturalHeight: number,
  stagger = 0,
): PhotoElement {
  const fit = Math.min(PHOTO_FIT / naturalWidth, PHOTO_FIT / naturalHeight);
  const w = Math.round(naturalWidth * fit);
  const h = Math.round(naturalHeight * fit);
  const offset = (stagger % 5) * 28;
  return {
    id,
    type: "photo",
    x: (BOARD_WIDTH - w) / 2 + offset,
    y: (BOARD_HEIGHT - h) / 2 + offset,
    w,
    h,
    src,
  };
}

export function addElement(board: Board, element: BoardElement): Board {
  return { ...board, elements: [...board.elements, element] };
}

export function updateElement(board: Board, id: string, patch: ElementPatch): Board {
  let changed = false;
  const elements = board.elements.map((element) => {
    if (element.id !== id) return element;
    const next = { ...element, ...patch } as BoardElement;
    const keys = Object.keys(patch) as (keyof ElementPatch)[];
    const current = element as unknown as Record<string, unknown>;
    if (keys.some((key) => current[key] !== patch[key])) {
      changed = true;
      return next;
    }
    return element;
  });
  return changed ? { ...board, elements } : board;
}

export function removeElement(board: Board, id: string): Board {
  const elements = board.elements.filter((element) => element.id !== id);
  return elements.length === board.elements.length ? board : { ...board, elements };
}

/** Elements later in the list sit on top. Moves one step at a time. */
export function moveLayer(board: Board, id: string, direction: "forward" | "backward"): Board {
  const index = board.elements.findIndex((element) => element.id === id);
  const target = direction === "forward" ? index + 1 : index - 1;
  const element = board.elements[index];
  const swap = board.elements[target];
  if (!element || !swap) return board;
  const elements = [...board.elements];
  elements[index] = swap;
  elements[target] = element;
  return { ...board, elements };
}

export function setBackground(board: Board, background: string): Board {
  if (board.background === background) return board;
  const elements = board.elements.map((element) => {
    // Writing inside a shape or on a highlight doesn't sit on the background.
    if (element.type !== "text" || element.highlight) return element;
    const color = readableTextColor(element.color, board.background, background);
    return color === element.color ? element : { ...element, color };
  });
  return { ...board, background, elements };
}
