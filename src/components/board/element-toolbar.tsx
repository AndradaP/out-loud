import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Ban,
  BringToFront,
  Check,
  Crop,
  FlipHorizontal2,
  Heart,
  ImageIcon,
  NotebookPen,
  PenLine,
  Highlighter,
  PaintBucket,
  Palette,
  RotateCw,
  SendToBack,
  Trash2,
  Type,
  type LucideIcon,
} from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { framePath, framePhoto, isCropped, showWholePhoto } from "@/lib/board/crop";
import {
  BOARD_COLORS,
  BOARD_FONTS,
  FONT_KEYS,
  TEXT_COLORS,
  type Swatch,
} from "@/lib/board/palette";
import { flipPhoto, quarterTurn } from "@/lib/board/rotate";
import {
  alignOf,
  type Align,
  type BoardElement,
  type ElementPatch,
  type PhotoElement,
  type PhotoFrame,
} from "@/lib/board/types";
import { isPixabayPage } from "@/lib/photo-search/pixabay";
import { cn } from "@/lib/utils";

import { SizePicker } from "./size-picker";
import { ToolButton } from "./tool-button";

function SwatchPicker({
  icon,
  label,
  swatches,
  value,
  onPick,
  allowNone = false,
}: {
  icon: LucideIcon;
  label: string;
  swatches: Swatch[];
  value: string | null;
  onPick: (hex: string | null) => void;
  allowNone?: boolean;
}) {
  const swatchClass =
    "flex size-9 cursor-pointer items-center justify-center rounded-full border border-border transition-shadow duration-200 ease-out focus-visible:outline-hidden focus-visible:ring-3 focus-visible:ring-ring aria-pressed:ring-2 aria-pressed:ring-ring aria-pressed:ring-offset-2 aria-pressed:ring-offset-popover";
  return (
    <Popover>
      <PopoverTrigger asChild>
        <ToolButton icon={icon} label={label} />
      </PopoverTrigger>
      <PopoverContent className="w-auto rounded-2xl p-3 shadow-soft">
        <div className="grid grid-cols-4 gap-2.5" role="group" aria-label={label}>
          {allowNone && (
            <button
              type="button"
              title="None"
              aria-label="None"
              aria-pressed={value === null}
              className={cn(swatchClass, "bg-card text-muted-foreground")}
              onClick={() => onPick(null)}
            >
              <Ban className="size-4" aria-hidden="true" />
            </button>
          )}
          {swatches.map((swatch) => (
            <button
              key={swatch.hex}
              type="button"
              title={swatch.name}
              aria-label={swatch.name}
              aria-pressed={value === swatch.hex}
              className={swatchClass}
              style={{ backgroundColor: swatch.hex }}
              onClick={() => onPick(swatch.hex)}
            />
          ))}
        </div>
      </PopoverContent>
    </Popover>
  );
}

const FRAMES: { frame: PhotoFrame | null; label: string }[] = [
  { frame: null, label: "Plain" },
  { frame: "rounded", label: "Rounded" },
  { frame: "circle", label: "Circle" },
  { frame: "heart", label: "Heart" },
  { frame: "arch", label: "Arch" },
];

function FramePicker({
  photo,
  onChange,
}: {
  photo: PhotoElement;
  onChange: (patch: ElementPatch) => void;
}) {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <ToolButton icon={Heart} label="Shape" />
      </PopoverTrigger>
      <PopoverContent className="w-auto rounded-2xl p-2 shadow-soft">
        <div className="flex" role="group" aria-label="Photo shape">
          {FRAMES.map(({ frame, label }) => {
            const [w, h] = frame === "arch" ? [21, 28] : [28, 28];
            return (
              <button
                key={label}
                type="button"
                aria-pressed={(photo.frame ?? null) === frame}
                className="flex h-16 w-15 cursor-pointer flex-col items-center justify-center gap-1.5 rounded-xl text-xs font-medium text-muted-foreground transition-colors duration-200 ease-out hover:bg-accent focus-visible:outline-hidden focus-visible:ring-3 focus-visible:ring-ring aria-pressed:bg-accent aria-pressed:text-accent-foreground"
                onClick={() => onChange(framePhoto(photo, frame))}
              >
                <svg width={w} height={h} aria-hidden="true">
                  <path d={framePath(frame, w, h) ?? `M0 0H${w}V${h}H0Z`} fill="var(--plum)" />
                </svg>
                {label}
              </button>
            );
          })}
        </div>
      </PopoverContent>
    </Popover>
  );
}

type Props = {
  element: BoardElement;
  editing: boolean;
  cropping: boolean;
  onCrop: (cropping: boolean) => void;
  /** Showing the back of the photo. */
  turned: boolean;
  hasNote: boolean;
  onWrite: () => void;
  onTurnBack: () => void;
  canMoveForward: boolean;
  canMoveBackward: boolean;
  /** `continued` goes on with the change just made, as one step to undo. */
  onChange: (patch: ElementPatch, continued?: boolean) => void;
  onLayer: (direction: "forward" | "backward") => void;
  onDelete: () => void;
};

const ALIGN_ICONS = { left: AlignLeft, center: AlignCenter, right: AlignRight };
const NEXT_ALIGN: Record<Align, Align> = { center: "left", left: "right", right: "center" };

export function ElementToolbar({
  element,
  editing,
  cropping,
  onCrop,
  turned,
  hasNote,
  onWrite,
  onTurnBack,
  canMoveForward,
  canMoveBackward,
  onChange,
  onLayer,
  onDelete,
}: Props) {
  const hasWriting =
    element.type === "text" || (element.type === "shape" && (element.text !== "" || editing));

  const bar =
    "flex max-w-full items-center overflow-x-auto rounded-2xl border border-border bg-card px-1 sm:gap-0.5 sm:px-1.5 shadow-soft animate-in fade-in duration-200";

  if (turned)
    return (
      <div role="toolbar" aria-label="Back of the photo" className={bar}>
        <ToolButton icon={Check} label="Finish" onClick={onTurnBack} />
      </div>
    );

  if (cropping && element.type === "photo") {
    return (
      <div role="toolbar" aria-label="Crop" className={bar}>
        <ToolButton
          icon={ImageIcon}
          label="Whole photo"
          disabled={!isCropped(element)}
          onClick={() => onChange(showWholePhoto(element))}
        />
        <ToolButton icon={Check} label="Finish" onClick={() => onCrop(false)} />
      </div>
    );
  }

  return (
    <div role="toolbar" aria-label="Selected item" className={bar}>
      {element.type === "shape" && (
        <SwatchPicker
          icon={PaintBucket}
          label="Fill"
          swatches={BOARD_COLORS}
          value={element.fill}
          onPick={(hex) => hex && onChange({ fill: hex })}
        />
      )}

      {hasWriting && (
        <>
          <Popover>
            <PopoverTrigger asChild>
              <ToolButton icon={Type} label="Font" />
            </PopoverTrigger>
            <PopoverContent className="w-52 rounded-2xl p-2 shadow-soft">
              <div className="flex flex-col gap-1" role="group" aria-label="Font">
                {FONT_KEYS.map((key) => {
                  const font = BOARD_FONTS[key];
                  return (
                    <button
                      key={key}
                      type="button"
                      aria-pressed={element.font === key}
                      className="cursor-pointer rounded-xl px-3 py-2 text-left text-xl text-foreground transition-colors duration-200 ease-out hover:bg-accent focus-visible:outline-hidden focus-visible:ring-3 focus-visible:ring-ring aria-pressed:bg-accent aria-pressed:text-accent-foreground"
                      style={{ fontFamily: font.family, fontWeight: font.weight }}
                      onClick={() => onChange({ font: key })}
                    >
                      {font.label}
                    </button>
                  );
                })}
              </div>
            </PopoverContent>
          </Popover>
          <SizePicker
            element={element}
            onSize={(size, continued) => onChange({ size }, continued)}
          />
          <ToolButton
            icon={ALIGN_ICONS[alignOf(element)]}
            label="Align"
            title={`Aligned ${alignOf(element)}`}
            onClick={() => onChange({ align: NEXT_ALIGN[alignOf(element)] })}
          />
          <SwatchPicker
            icon={Palette}
            label="Color"
            swatches={TEXT_COLORS}
            value={element.color}
            onPick={(hex) => hex && onChange({ color: hex })}
          />
        </>
      )}

      {element.type === "text" && (
        <SwatchPicker
          icon={Highlighter}
          label="Highlight"
          swatches={BOARD_COLORS}
          value={element.highlight}
          onPick={(hex) => onChange({ highlight: hex })}
          allowNone
        />
      )}

      {element.type === "photo" && element.credit && isPixabayPage(element.credit.url) && (
        <a
          href={element.credit.url}
          target="_blank"
          rel="noreferrer"
          title={`Photo by ${element.credit.name} on Pixabay`}
          className="hidden max-w-40 shrink truncate rounded-xl px-2.5 py-2 text-sm text-muted-foreground underline-offset-4 hover:underline focus-visible:outline-hidden focus-visible:ring-3 focus-visible:ring-ring sm:block"
        >
          Photo by {element.credit.name}
        </a>
      )}

      {element.type === "photo" && (
        <>
          <ToolButton icon={Crop} label="Crop" onClick={() => onCrop(true)} />
          <FramePicker photo={element} onChange={onChange} />
        </>
      )}

      <ToolButton icon={RotateCw} label="Rotate" onClick={() => onChange(quarterTurn(element))} />

      {element.type === "photo" && (
        <>
          <ToolButton
            icon={FlipHorizontal2}
            label="Flip"
            onClick={() => onChange(flipPhoto(element))}
          />
          <ToolButton
            icon={hasNote ? NotebookPen : PenLine}
            label="Write on the back"
            className="w-14 leading-tight sm:w-auto sm:whitespace-nowrap"
            onClick={onWrite}
          />
        </>
      )}

      <ToolButton
        icon={BringToFront}
        label="Forward"
        disabled={!canMoveForward}
        onClick={() => onLayer("forward")}
      />
      <ToolButton
        icon={SendToBack}
        label="Back"
        disabled={!canMoveBackward}
        onClick={() => onLayer("backward")}
      />
      <ToolButton
        icon={Trash2}
        label="Delete"
        className="text-destructive hover:bg-destructive/10 hover:text-destructive"
        onClick={onDelete}
      />
    </div>
  );
}
