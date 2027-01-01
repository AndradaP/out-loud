// Turns a board into a picture. The browser lays the board out as usual, then each part is
// drawn where the browser put it, so the picture matches the screen in every browser.
import { framePath, wholePhotoBox } from "./crop";
import { BOARD_FONTS } from "./palette";
import { angleOf } from "./rotate";
import { SHAPE_PATHS, shapeStroke } from "./shapes";
import {
  BOARD_HEIGHT,
  BOARD_WIDTH,
  type Board,
  type BoardElement,
  type PhotoElement,
  type ShapeElement,
  type TextElement,
} from "./types";

type Loader = (src: string) => Promise<Blob>;
type Line = { text: string; left: number; top: number };

const fontOf = (element: TextElement | ShapeElement, size: number) => {
  const { family, weight } = BOARD_FONTS[element.font];
  return `${weight} ${size}px ${family}`;
};

/** Makes sure every font is ready, including the parts that hold accented letters. */
export async function loadBoardFonts(board: Board): Promise<void> {
  await Promise.all(
    board.elements.map((element) =>
      element.type === "photo" || element.text === ""
        ? undefined
        : document.fonts.load(fontOf(element, 40), element.text),
    ),
  );
  await document.fonts.ready;
}

/** Reads back where the browser broke the text into lines. */
function linesOf(node: HTMLElement, origin: DOMRect): Line[] {
  const lines: Line[] = [];
  const range = document.createRange();
  const walker = document.createTreeWalker(node, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const text = walker.currentNode as Text;
    let start = 0;
    // By whole characters, so emoji and other long ones stay in one piece.
    for (const character of text.data) {
      const end = start + character.length;
      range.setStart(text, start);
      range.setEnd(text, end);
      start = end;
      const rect = range.getClientRects()[0];
      if (!rect || character === "\n") continue;
      const left = rect.left - origin.left;
      const top = rect.top - origin.top;
      const line = lines.at(-1);
      if (line && Math.abs(line.top - top) < rect.height / 2) {
        line.text += character;
        line.left = Math.min(line.left, left);
      } else {
        lines.push({ text: character, left, top });
      }
    }
  }
  return lines;
}

function drawLines(
  context: CanvasRenderingContext2D,
  element: TextElement | ShapeElement,
  node: HTMLElement,
  origin: DOMRect,
) {
  context.font = fontOf(element, parseFloat(getComputedStyle(node).fontSize));
  context.fillStyle = element.color;
  context.textAlign = "left";
  context.textBaseline = "alphabetic";
  const { fontBoundingBoxAscent } = context.measureText("x");
  for (const line of linesOf(node, origin))
    context.fillText(line.text.trimEnd(), line.left, line.top + fontBoundingBoxAscent);
}

function drawText(
  context: CanvasRenderingContext2D,
  element: TextElement,
  node: HTMLElement,
  origin: DOMRect,
) {
  const words = node.querySelector("span");
  if (!words) return;
  if (element.highlight) {
    context.fillStyle = element.highlight;
    for (const rect of words.getClientRects()) {
      context.beginPath();
      context.roundRect(
        rect.left - origin.left,
        rect.top - origin.top,
        rect.width,
        rect.height,
        element.size * 0.12,
      );
      context.fill();
    }
  }
  drawLines(context, element, words, origin);
}

function drawShape(
  context: CanvasRenderingContext2D,
  element: ShapeElement,
  node: HTMLElement,
  origin: DOMRect,
) {
  const { x, y, w, h, shape, fill } = element;
  context.fillStyle = fill;
  const path = SHAPE_PATHS[shape];
  if (path) {
    context.save();
    context.translate(x, y);
    context.scale(w / 100, h / 100);
    const outline = new Path2D(path);
    context.fill(outline);
    if (shapeStroke(shape)) {
      context.strokeStyle = fill;
      context.lineJoin = "round";
      context.lineWidth = shapeStroke(shape);
      context.stroke(outline);
    }
    context.restore();
  } else {
    context.beginPath();
    if (shape === "circle") context.ellipse(x + w / 2, y + h / 2, w / 2, h / 2, 0, 0, Math.PI * 2);
    else context.roundRect(x, y, w, h, shape === "pill" ? Math.min(w, h) / 2 : 0);
    context.fill();
  }

  const words = node.querySelector<HTMLElement>("[data-shape-text]");
  const area = words?.parentElement?.getBoundingClientRect();
  if (!words || !area || element.text === "") return;
  context.save();
  context.beginPath();
  context.rect(area.left - origin.left, area.top - origin.top, area.width, area.height);
  context.clip();
  drawLines(context, element, words, origin);
  context.restore();
}

async function decode(blob: Blob): Promise<HTMLImageElement> {
  const url = URL.createObjectURL(blob);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    return image;
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** Draws something as if it were upright, turned around its middle. */
function drawTurned(
  context: CanvasRenderingContext2D,
  element: BoardElement,
  height: number,
  draw: () => void,
) {
  const middle = { x: element.x + element.w / 2, y: element.y + height / 2 };
  context.save();
  context.translate(middle.x, middle.y);
  context.rotate((angleOf(element) * Math.PI) / 180);
  context.translate(-middle.x, -middle.y);
  draw();
  context.restore();
}

function drawPhoto(
  context: CanvasRenderingContext2D,
  photo: PhotoElement,
  image: HTMLImageElement,
) {
  const { x, y, w, h } = photo;
  const { naturalWidth, naturalHeight } = image;
  const whole = wholePhotoBox(photo);
  const scale = Math.max(whole.w / naturalWidth, whole.h / naturalHeight);
  const left = (naturalWidth - whole.w / scale) / 2 + (x - whole.x) / scale;
  const top = (naturalHeight - whole.h / scale) / 2 + (y - whole.y) / scale;
  context.save();
  context.translate(x, y);
  const outline = framePath(photo.frame, w, h);
  if (outline) context.clip(new Path2D(outline));
  if (photo.flip) {
    context.translate(w, 0);
    context.scale(-1, 1);
  }
  const from = photo.flip ? naturalWidth - left - w / scale : left;
  context.drawImage(image, from, top, w / scale, h / scale, 0, 0, w, h);
  context.restore();
}

/**
 * `layout` is the board shown at its full 1080 x 1350 size, on or off the screen.
 * Fails if any photo can't be loaded, rather than leaving it out without a word.
 */
export async function drawBoardPicture(
  board: Board,
  layout: HTMLElement,
  load: Loader,
): Promise<HTMLCanvasElement> {
  const photos = new Map(
    await Promise.all(
      board.elements
        .filter((element) => element.type === "photo")
        .map(async (element) => [element.id, await decode(await load(element.src))] as const),
    ),
  );

  const canvas = document.createElement("canvas");
  canvas.width = BOARD_WIDTH;
  canvas.height = BOARD_HEIGHT;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("This browser can't draw the picture");
  context.imageSmoothingQuality = "high";
  context.fillStyle = board.background;
  context.fillRect(0, 0, BOARD_WIDTH, BOARD_HEIGHT);

  const origin = layout.getBoundingClientRect();
  for (const element of board.elements) {
    if (element.type === "photo") {
      const image = photos.get(element.id);
      if (image) drawTurned(context, element, element.h, () => drawPhoto(context, element, image));
      continue;
    }
    const node = layout.querySelector<HTMLElement>(`[data-el-id="${CSS.escape(element.id)}"]`);
    if (!node) continue;
    // Words can only be read back line by line while they are upright.
    const { transform } = node.style;
    node.style.transform = `translate(${element.x}px, ${element.y}px)`;
    drawTurned(context, element, node.offsetHeight, () => {
      if (element.type === "text") drawText(context, element, node, origin);
      else drawShape(context, element, node, origin);
    });
    node.style.transform = transform;
  }
  return canvas;
}

export function canvasBlob(
  canvas: HTMLCanvasElement,
  type: "image/png" | "image/jpeg",
  quality = 0.88,
): Promise<Blob> {
  return new Promise((resolve, reject) =>
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error("The picture couldn't be made"))),
      type,
      quality,
    ),
  );
}

export function pictureFileName(name: string): string {
  const safe = [...name]
    .filter((character) => character >= " " && !'\\/:*?"<>|'.includes(character))
    .join("")
    .trim()
    .replace(/^\.+/, "");
  return `${safe || "Vision board"}.png`;
}
