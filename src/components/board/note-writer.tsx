import { useEffect, useId, useRef } from "react";

import { Switch } from "@/components/ui/switch";
import { MAX_NOTE_LENGTH, type Note } from "@/lib/board/notes";

type Props = { note: Note; onChange: (note: Note) => void; onDone: () => void };

/** The back of a photo while writing on it. Saved as it is typed. */
export function NoteWriter({ note, onChange, onDone }: Props) {
  const words = useRef<HTMLTextAreaElement>(null);
  const id = useId();
  useEffect(() => {
    const node = words.current;
    if (!node) return;
    node.focus({ preventScroll: true });
    node.setSelectionRange(node.value.length, node.value.length);
  }, []);
  const left = MAX_NOTE_LENGTH - note.body.length;

  return (
    <div
      className="flex min-h-0 flex-1 flex-col"
      onKeyDown={(event) => {
        event.stopPropagation();
        if (event.key === "Escape") onDone();
      }}
    >
      <textarea
        ref={words}
        value={note.body}
        maxLength={MAX_NOTE_LENGTH}
        placeholder="Write on the back"
        aria-label="Note on the back of the photo"
        className="min-h-0 w-full flex-1 resize-none select-text bg-transparent px-4 pt-3.5 text-base leading-snug text-foreground outline-hidden placeholder:text-muted-foreground"
        onChange={(event) => onChange({ ...note, body: event.target.value })}
      />
      <div className="flex shrink-0 items-center gap-2.5 px-4 pb-3 pt-2">
        <Switch
          id={id}
          checked={note.shown}
          onCheckedChange={(shown) => onChange({ ...note, shown })}
        />
        <label htmlFor={id} className="cursor-pointer text-base text-soft-ink">
          Show to others
        </label>
        {left <= 50 && (
          <span className="ml-auto text-sm text-soft-ink" aria-live="polite">
            {left} left
          </span>
        )}
      </div>
    </div>
  );
}
