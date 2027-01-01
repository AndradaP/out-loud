import { useRef, useState, type ClipboardEvent } from "react";

import { Button } from "@/components/ui/button";
import { askForPaste, canReadCopied, pastedPictures, readCopiedPictures } from "@/lib/board/paste";
import { cn } from "@/lib/utils";

/**
 * The Paste button, and a box to paste into the way people do anywhere else on their phone,
 * for when the button isn't allowed to do it. `onPaste` gets no pictures if none were copied.
 */
export function usePasteTool(onPaste: (pictures: File[]) => void) {
  const box = useRef<HTMLDivElement>(null);
  const arrived = useRef(false);
  const [open, setOpen] = useState(false);

  const finish = (pictures: File[]) => {
    setOpen(false);
    box.current?.blur();
    onPaste(pictures);
  };

  const receive = (event: ClipboardEvent) => {
    event.preventDefault();
    event.stopPropagation();
    arrived.current = true;
    finish(pastedPictures(event.clipboardData));
  };

  const start = async () => {
    // All of this has to be asked for straight away: browsers only allow it right after a tap.
    if (canReadCopied()) {
      const pictures = await readCopiedPictures().catch((error: unknown) => {
        console.warn("The copied picture couldn't be read", error);
        return null;
      });
      if (pictures) finish(pictures);
      else setOpen(true);
      return;
    }
    arrived.current = false;
    box.current?.focus({ preventScroll: true });
    askForPaste();
    if (!arrived.current) setOpen(true);
  };

  const button = (
    <Button
      type="button"
      variant="secondary"
      className="px-0 font-semibold"
      onClick={() => void start()}
    >
      Paste
    </Button>
  );

  // Always there, because the button needs it at once. Out of sight until it is needed.
  const field = (
    <div className={cn("relative", open && "pt-3")}>
      <div
        ref={box}
        role="textbox"
        aria-label="Paste here"
        aria-hidden={!open}
        tabIndex={open ? 0 : -1}
        contentEditable
        suppressContentEditableWarning
        inputMode="none"
        data-vaul-no-drag
        className={cn(
          "select-text overflow-hidden text-base caret-primary outline-hidden",
          open
            ? "h-20 rounded-2xl border-2 border-dashed border-border bg-background px-4 pt-11 focus-visible:border-ring"
            : "pointer-events-none absolute left-0 top-0 size-px opacity-0",
        )}
        onPaste={receive}
        onInput={(event) => {
          event.currentTarget.textContent = "";
        }}
      />
      {open && (
        <p className="pointer-events-none absolute inset-x-0 top-6 text-center text-base text-soft-ink">
          Press and hold here, then tap Paste.
        </p>
      )}
    </div>
  );

  return { button, field };
}
