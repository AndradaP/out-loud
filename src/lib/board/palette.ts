import type { FontKey, ShapeKind } from "./types";

// Board content stores plain hex values so a saved board always looks the same.
export type Swatch = { name: string; hex: string };

const PAPER = "#FBF9F6";
const BLUSH = "#F6DDD9";
const BUTTER = "#F8EBC4";
const SAGE = "#DCE5D5";
const SKY = "#D9E6F0";
const LILAC = "#EAE2F3";
const CLAY = "#D9A58F";
const MIDNIGHT = "#2B2540";
const INK = "#33263F";
const PLUM = "#6B4A86";
const WHITE = "#FFFFFF";

export const DEFAULT_BACKGROUND = PAPER;
export const DEFAULT_TEXT_COLOR = INK;
export const DEFAULT_SHAPE_FILL = LILAC;

export const BOARD_COLORS: Swatch[] = [
  { name: "Paper", hex: PAPER },
  { name: "Blush", hex: BLUSH },
  { name: "Butter", hex: BUTTER },
  { name: "Sage", hex: SAGE },
  { name: "Sky", hex: SKY },
  { name: "Lilac", hex: LILAC },
  { name: "Clay", hex: CLAY },
  { name: "Midnight", hex: MIDNIGHT },
];

export const TEXT_COLORS: Swatch[] = [
  { name: "Ink", hex: INK },
  { name: "Midnight", hex: MIDNIGHT },
  { name: "Plum", hex: PLUM },
  { name: "Clay", hex: CLAY },
  { name: "White", hex: WHITE },
  { name: "Blush", hex: BLUSH },
  { name: "Butter", hex: BUTTER },
  { name: "Sky", hex: SKY },
];

const DARK_BACKGROUNDS = new Set([MIDNIGHT]);
const DARK_TEXTS = new Set([INK, MIDNIGHT]);

const isDark = (background: string) => DARK_BACKGROUNDS.has(background);

/** The color new writing starts with, so it can always be read on the board. */
export const textColorOn = (background: string) => (isDark(background) ? WHITE : INK);

/** Dark writing turns white on a dark board, and white writing turns dark on a light one. */
export function readableTextColor(color: string, from: string, to: string): string {
  if (isDark(from) === isDark(to)) return color;
  if (isDark(to)) return DARK_TEXTS.has(color) ? WHITE : color;
  return color === WHITE ? INK : color;
}

export const BOARD_FONTS: Record<FontKey, { label: string; family: string; weight: number }> = {
  serif: { label: "Classic", family: '"Lora", Georgia, serif', weight: 500 },
  clean: { label: "Clean", family: '"Figtree", ui-sans-serif, system-ui, sans-serif', weight: 600 },
  handwritten: { label: "Handwritten", family: '"Caveat", cursive', weight: 600 },
  headline: { label: "Bold", family: '"Anton", Impact, sans-serif', weight: 400 },
};

export const FONT_KEYS: FontKey[] = ["serif", "clean", "handwritten", "headline"];

export const SHAPES: { kind: ShapeKind; label: string }[] = [
  { kind: "circle", label: "Circle" },
  { kind: "rectangle", label: "Rectangle" },
  { kind: "pill", label: "Pill" },
  { kind: "heart", label: "Heart" },
  { kind: "star", label: "Star" },
  { kind: "bubble", label: "Speech bubble" },
];
