import { ChevronDown } from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";

import { NoteCard } from "@/components/board/note-card";
import { foldPlace, hasWords, photoOnPage } from "@/lib/board/notes";
import { angleOf } from "@/lib/board/rotate";
import type { Board, PhotoElement } from "@/lib/board/types";
import { cn } from "@/lib/utils";

/** `shown` is only known to the owner. Others are only ever sent notes meant for them. */
export type ReadableNotes = Record<string, { body: string; shown?: boolean }>;

const FOLD = 22;

/** Looks like the corner of the photo is folded over, showing the paper behind it. */
function Fold({ background }: { background: string }) {
  return (
    <svg width={FOLD} height={FOLD} viewBox="0 0 22 22" aria-hidden="true">
      <path d="M22 0V22H0Z" fill={background} />
      <path d="M22 0L0 22V4Q0 0 4 0Z" fill="var(--card)" stroke="var(--line)" />
    </svg>
  );
}

type ReaderProps = {
  body: string;
  /** For the owner: whether others see this note too. */
  shown: boolean | undefined;
  expanded: boolean;
  onExpand: (height: number) => void;
  onClose: () => void;
};

function NoteReader({ body, shown, expanded, onExpand, onClose }: ReaderProps) {
  const words = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const [more, setMore] = useState(false);
  useLayoutEffect(() => {
    const node = words.current;
    if (node) setMore(node.scrollHeight > node.clientHeight + 1);
  }, [body, expanded]);
  useEffect(() => button.current?.focus({ preventScroll: true }), []);
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => event.key === "Escape" && onClose();
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  return (
    <div className="flex min-h-0 flex-1 cursor-pointer flex-col" onClick={onClose}>
      <button ref={button} type="button" className="sr-only">
        Turn the photo back
      </button>
      <div
        ref={words}
        className="min-h-0 flex-1 whitespace-pre-wrap break-words px-4 pt-3.5 text-base leading-snug text-foreground"
        style={{ overflowY: expanded ? "auto" : "hidden" }}
      >
        {body}
      </div>
      <div className="flex min-h-10 shrink-0 items-center px-4 pb-2 pt-1">
        {shown !== undefined && (
          <p className="text-sm text-soft-ink">
            {shown ? "Others can see this" : "Only you can see this"}
          </p>
        )}
        {more && !expanded && (
          <button
            type="button"
            aria-label="Show the whole note"
            title="Show the whole note"
            className={cn(
              "flex size-9 cursor-pointer items-center justify-center rounded-full text-primary transition-colors duration-200 ease-out hover:bg-accent focus-visible:outline-hidden focus-visible:ring-3 focus-visible:ring-ring",
              shown === undefined ? "mx-auto" : "ml-auto",
            )}
            onClick={(event) => {
              event.stopPropagation();
              const node = words.current;
              if (node) onExpand(node.scrollHeight + 56);
            }}
          >
            <ChevronDown className="size-5" aria-hidden="true" />
          </button>
        )}
      </div>
    </div>
  );
}

type Props = {
  board: Board;
  notes: ReadableNotes;
  turnedId: string | null;
  onTurn: (id: string | null) => void;
};

/** Lets people turn over the photos that have something on the back. */
export function NoteLayer({ board, notes, turnedId, onTurn }: Props) {
  const layer = useRef<HTMLDivElement>(null);
  const [stage, setStage] = useState({ width: 0, height: 0 });
  const [open, setOpen] = useState(true);
  const [needed, setNeeded] = useState(0);

  useEffect(() => {
    const node = layer.current;
    if (!node) return;
    const measure = () => setStage({ width: node.clientWidth, height: node.clientHeight });
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  const photos = board.elements.filter(
    (element): element is PhotoElement => element.type === "photo" && hasWords(notes[element.id]),
  );
  const turned = photos.find((photo) => photo.id === turnedId);
  const note = turned && notes[turned.id];
  const close = () => setOpen(false);

  return (
    <div ref={layer} className="absolute inset-0 overflow-hidden rounded-[3px]">
      {stage.width > 0 &&
        photos.map((photo) => {
          if (photo.id === turnedId) return null;
          const front = photoOnPage(photo, stage);
          const fold = foldPlace(photo, front, stage, FOLD);
          return (
            <button
              key={photo.id}
              type="button"
              aria-label="Turn over the photo to read its note"
              title="Turn over"
              className="absolute cursor-pointer rounded-[3px] focus-visible:outline-hidden focus-visible:ring-3 focus-visible:ring-ring"
              style={{
                left: front.x,
                top: front.y,
                width: front.w,
                height: front.h,
                transform: `rotate(${angleOf(photo)}deg)`,
              }}
              onClick={() => {
                setNeeded(0);
                setOpen(true);
                onTurn(photo.id);
              }}
            >
              <span
                className="absolute"
                style={{ left: fold.x - front.x - FOLD / 2, top: fold.y - front.y - FOLD / 2 }}
              >
                <Fold background={board.background} />
              </span>
            </button>
          );
        })}
      {turned && note && stage.width > 0 && (
        <NoteCard
          key={turned.id}
          photo={turned}
          stage={stage}
          open={open}
          needed={needed}
          onAway={close}
          onGone={() => onTurn(null)}
        >
          <NoteReader
            body={note.body}
            shown={note.shown}
            expanded={needed > 0}
            onExpand={setNeeded}
            onClose={close}
          />
        </NoteCard>
      )}
    </div>
  );
}
