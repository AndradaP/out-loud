import { useEffect, useState, type ReactNode } from "react";

import { noteBox, photoOnPage } from "@/lib/board/notes";
import { angleOf } from "@/lib/board/rotate";
import type { PhotoElement } from "@/lib/board/types";
import { cn } from "@/lib/utils";

import { PhotoView } from "./photo-view";

const TURN_MS = 250;

type Props = {
  photo: PhotoElement;
  /** The board's size on the page. */
  stage: { width: number; height: number };
  /** Set to false to turn the photo face up again. */
  open: boolean;
  /** The height a long note needs. */
  needed?: number;
  /** Tapped anywhere but the card. */
  onAway: () => void;
  /** Face up again, so this can be removed. */
  onGone: () => void;
  children: ReactNode;
};

/** A photo that turns over in place to show its back. */
export function NoteCard({ photo, stage, open, needed, onAway, onGone, children }: Props) {
  const [turned, setTurned] = useState(false);
  useEffect(() => {
    // Shown face up for a moment first, so there is something to turn over.
    const frame = requestAnimationFrame(() => requestAnimationFrame(() => setTurned(open)));
    return () => cancelAnimationFrame(frame);
  }, [open]);
  useEffect(() => {
    if (open) return;
    const timer = window.setTimeout(onGone, TURN_MS);
    return () => window.clearTimeout(timer);
  }, [open, onGone]);

  const front = photoOnPage(photo, stage);
  const card = noteBox(front, stage, needed);
  const sx = front.w / card.w;
  const sy = front.h / card.h;
  const right = front.x + front.w / 2 - card.x - card.w / 2;
  const down = front.y + front.h / 2 - card.y - card.h / 2;
  const shift = `translate(${right}px, ${down}px) rotate(${angleOf(photo)}deg) scale(${sx}, ${sy})`;

  return (
    <div
      className="absolute inset-0 z-10 touch-auto"
      onPointerDown={(event) => event.stopPropagation()}
      onClick={(event) => {
        event.stopPropagation();
        if (event.target === event.currentTarget) onAway();
      }}
    >
      <div
        className="absolute transition-transform duration-250 ease-out"
        style={{
          left: card.x,
          top: card.y,
          width: card.w,
          height: card.h,
          transform: turned ? "none" : shift,
          perspective: 1200,
        }}
      >
        <div
          className="relative size-full transition-transform duration-250 ease-out transform-3d"
          style={{ transform: turned ? "rotateY(180deg)" : "none" }}
        >
          <div
            className="absolute left-0 top-0 origin-top-left backface-hidden"
            style={{ width: front.w, height: front.h, transform: `scale(${1 / sx}, ${1 / sy})` }}
          >
            <PhotoView photo={{ ...photo, w: front.w, h: front.h }} still />
          </div>
          <div
            data-testid="note"
            inert={!open}
            className={cn(
              "absolute inset-0 flex flex-col rounded-[3px] border border-border bg-card text-left shadow-soft backface-hidden",
              turned && "motion-reduce:note-fade",
            )}
            style={{ transform: "rotateY(180deg)" }}
          >
            {children}
          </div>
        </div>
      </div>
    </div>
  );
}
