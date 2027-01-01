import { useRouter } from "@tanstack/react-router";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { takeDown } from "@/lib/boards/admin";
import { MAX_MESSAGE } from "@/lib/boards/types";

import { ConfirmDialog } from "./confirm-dialog";

type Props = { boardId: string; onChanged: () => void };

/** For the admin only. */
export function TakeDownButton({ boardId, onChanged }: Props) {
  const router = useRouter();
  const [asking, setAsking] = useState(false);
  const [reason, setReason] = useState("");

  return (
    <>
      <Button type="button" variant="secondary" size="sm" onClick={() => setAsking(true)}>
        Take down
      </Button>
      {asking && (
        <ConfirmDialog
          title="Take this board down?"
          confirm="Take down"
          cancel="Leave it up"
          destructive
          onConfirm={async () => {
            await takeDown(boardId, reason.trim());
            // The Gallery may still be remembered with this board.
            router.clearCache();
            onChanged();
          }}
          onClose={() => setAsking(false)}
        >
          <p>
            It leaves the Gallery and its link stops working. Its owner can still edit it and ask
            for it back.
          </p>
          <Textarea
            aria-label="Why? Optional. The owner will see this"
            placeholder="Optional: Why? The owner will see this."
            value={reason}
            maxLength={MAX_MESSAGE}
            rows={3}
            className="mt-2 rounded-2xl px-4 py-3 text-base text-foreground md:text-base"
            onChange={(event) => setReason(event.target.value)}
          />
        </ConfirmDialog>
      )}
    </>
  );
}
