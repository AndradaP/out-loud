import { useId, useState, type FormEvent } from "react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { boardLibrary } from "@/lib/boards/library";
import { MAX_MESSAGE, type Takedown } from "@/lib/boards/types";

import { PROBLEM } from "./confirm-dialog";

type Props = {
  takedown: Takedown;
  /** Public, so it was in the Gallery. Otherwise it was only shared by link. */
  inGallery: boolean;
  onAsked: (takedown: Takedown) => void;
};

/** Tells the owner what happened, and lets them ask the admin to look again. */
export function TakenDown({ takedown, inGallery, onAsked }: Props) {
  const { boardId, reported, reason, asked, keptDown } = takedown;
  const [message, setMessage] = useState("");
  const [state, setState] = useState<"writing" | "sending" | "failed">("writing");
  const id = useId();

  const ask = async (event: FormEvent) => {
    event.preventDefault();
    setState("sending");
    try {
      await boardLibrary().askForAnotherLook(boardId, message.trim());
      setState("writing");
      onAsked({ ...takedown, asked: true, keptDown: false });
    } catch (error) {
      console.error(error);
      setState("failed");
    }
  };

  const from = inGallery ? " from the Gallery" : "";
  return (
    <section className="grid gap-4 text-base text-foreground" aria-label="Taken down">
      <div className="grid gap-2 rounded-2xl bg-blush px-4 py-3">
        <p>
          {reported
            ? `Someone reported this board, and the admin took it down${from}.`
            : `The admin took this board down${from}.`}{" "}
          Others can't see it.
        </p>
        {reason && <p className="break-words">Why: {reason}</p>}
      </div>
      <p>You can keep and edit this board for yourself either way.</p>
      <div className="grid gap-3 border-t border-border pt-4">
        <h3 className="font-semibold">
          {inGallery ? "Want it back in the Gallery?" : "Want to share it again?"}
        </h3>
        {asked ? (
          <p role="status">You've asked. The admin will look at the board as it is now.</p>
        ) : (
          <form className="grid gap-3" onSubmit={(event) => void ask(event)}>
            <p id={id}>
              {keptDown
                ? "The admin looked again and left it down. If you've changed it since, you can ask again."
                : `If ${reported ? "the report" : "this"} was a mistake, or you've changed what was wrong, the admin can look again.`}
            </p>
            <Textarea
              aria-label="Message to the admin. Optional"
              aria-describedby={id}
              placeholder="Optional: Add a message"
              value={message}
              maxLength={MAX_MESSAGE}
              rows={3}
              className="rounded-2xl px-4 py-3 text-base md:text-base"
              onChange={(event) => setMessage(event.target.value)}
            />
            {state === "failed" && (
              <p role="alert" className="text-alert">
                {PROBLEM}
              </p>
            )}
            <Button type="submit" disabled={state === "sending"}>
              {inGallery ? "Ask to put it back in the Gallery" : "Ask to share it again"}
            </Button>
          </form>
        )}
      </div>
    </section>
  );
}

export function TakenDownDialog({ onClose, ...props }: Props & { onClose: () => void }) {
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[calc(100svh-2rem)] w-[calc(100%-2rem)] overflow-y-auto rounded-2xl outline-hidden sm:max-w-[440px]">
        <DialogHeader>
          <DialogTitle className="font-display text-2xl font-medium">Taken down</DialogTitle>
          <DialogDescription className="sr-only">
            What happened, and how to ask for it back.
          </DialogDescription>
        </DialogHeader>
        <TakenDown {...props} />
      </DialogContent>
    </Dialog>
  );
}

/** For someone the admin has stopped from sharing. */
export const SharingOff = () => (
  <p className="rounded-2xl bg-blush px-4 py-3 text-base text-foreground">
    The admin turned off sharing for your account, so only you can see your boards. They're still
    yours to keep and edit.
  </p>
);
