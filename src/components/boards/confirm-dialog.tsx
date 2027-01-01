import { useState, type ReactNode } from "react";

import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";

export const PROBLEM = "That didn't work. Check your connection and try again.";

type Props = {
  title: string;
  children: ReactNode;
  confirm: string;
  cancel: string;
  destructive?: boolean;
  onConfirm: () => Promise<void>;
  onClose: () => void;
};

/** Asks before doing something, and stays open to say so if it didn't work. */
export function ConfirmDialog(props: Props) {
  const { title, children, confirm, cancel, destructive = false, onConfirm, onClose } = props;
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  const run = async () => {
    setBusy(true);
    setFailed(false);
    try {
      await onConfirm();
      onClose();
    } catch (error) {
      console.error(error);
      setFailed(true);
      setBusy(false);
    }
  };

  return (
    <AlertDialog open onOpenChange={(open) => !open && !busy && onClose()}>
      <AlertDialogContent className="w-[calc(100%-2rem)] rounded-2xl sm:max-w-[400px]">
        <AlertDialogHeader>
          <AlertDialogTitle className="font-display text-2xl font-medium">{title}</AlertDialogTitle>
          <AlertDialogDescription asChild className="text-base">
            <div className="grid gap-2">{children}</div>
          </AlertDialogDescription>
        </AlertDialogHeader>
        {failed && (
          <p role="alert" className="text-base text-alert">
            {PROBLEM}
          </p>
        )}
        <AlertDialogFooter className="gap-2 sm:space-x-0">
          <AlertDialogCancel disabled={busy}>{cancel}</AlertDialogCancel>
          <Button
            type="button"
            variant={destructive ? "destructive" : "default"}
            disabled={busy}
            onClick={() => void run()}
          >
            {confirm}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
