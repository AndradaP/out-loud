import { MAX_TEXT_SIZE } from "./geometry";

/** Whether the writing stays inside the part of a shape that is meant for it. */
export const writingFits = (words: HTMLElement, area: HTMLElement) =>
  words.scrollHeight <= area.clientHeight && words.scrollWidth <= area.clientWidth;

/** The size the writing shows at, and the biggest that fits without breaking words apart. */
export function writingRoom(id: string): { shown: number; most: number } | null {
  const words = document.querySelector<HTMLElement>(
    `[data-testid="board"] [data-el-id="${CSS.escape(id)}"] [data-shape-text]`,
  );
  const area = words?.parentElement;
  if (!words || !area) return null;
  const { fontSize, overflowWrap } = words.style;
  const shown = parseFloat(getComputedStyle(words).fontSize);
  words.style.overflowWrap = "normal";
  let [fits, tooBig] = [shown, MAX_TEXT_SIZE];
  while (tooBig - fits > 0.5) {
    const size = (fits + tooBig) / 2;
    words.style.fontSize = `${size}px`;
    if (writingFits(words, area)) fits = size;
    else tooBig = size;
  }
  words.style.fontSize = fontSize;
  words.style.overflowWrap = overflowWrap;
  return { shown, most: fits };
}
