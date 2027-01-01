import { useState, type FormEvent } from "react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { reportBoard } from "@/lib/boards/gallery";
import { rememberReported } from "@/lib/boards/reported";

type Props = { boardId: string; inGallery: boolean; onClose: () => void };

export function ReportDialog({ boardId, inGallery, onClose }: Props) {
  const [reason, setReason] = useState("");
  const [state, setState] = useState<"writing" | "sending" | "sent" | "failed">("writing");

  const send = async (event: FormEvent) => {
    event.preventDefault();
    setState("sending");
    try {
      await reportBoard(boardId, reason.trim());
      rememberReported(boardId);
      setState("sent");
    } catch (error) {
      console.error(error);
      setState("failed");
    }
  };

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="w-[calc(100%-2rem)] rounded-2xl outline-hidden sm:max-w-[400px]">
        <DialogHeader>
          <DialogTitle className="font-display text-2xl font-medium">
            {state === "sent" ? "Thank you" : "Report this board"}
          </DialogTitle>
          <DialogDescription className="text-base text-soft-ink">
            {state === "sent"
              ? `We'll take a look.${inGallery ? " You won't see this board in the Gallery anymore." : ""}`
              : "If something here isn't okay, let us know. The person who made it won't see who reported it."}
          </DialogDescription>
        </DialogHeader>
        {state === "sent" ? (
          <Button type="button" onClick={onClose}>
            Close
          </Button>
        ) : (
          <form className="grid gap-4" onSubmit={(event) => void send(event)}>
            <Textarea
              aria-label="What's wrong? Optional"
              placeholder="Optional: What's wrong?"
              value={reason}
              maxLength={500}
              rows={4}
              className="rounded-2xl px-4 py-3 text-base md:text-base"
              onChange={(event) => setReason(event.target.value)}
            />
            {state === "failed" && (
              <p role="alert" className="text-base text-alert">
                That didn't work. Check your connection and try again.
              </p>
            )}
            <Button type="submit" disabled={state === "sending"}>
              Send report
            </Button>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
