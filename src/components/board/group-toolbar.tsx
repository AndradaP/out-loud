import { Check, Trash2 } from "lucide-react";

import { ToolButton } from "./tool-button";

type Props = { count: number; onDelete: () => void; onFinish: () => void };

export function GroupToolbar({ count, onDelete, onFinish }: Props) {
  return (
    <div
      role="toolbar"
      aria-label="Selected items"
      className="flex max-w-full items-center gap-1 rounded-2xl border border-border bg-card pl-4 pr-1 shadow-soft animate-in fade-in duration-200"
    >
      <p aria-live="polite" className="py-4 pr-2 text-base text-foreground">
        {count < 2 ? "Tap what belongs together" : `${count} selected`}
      </p>
      {count > 1 && (
        <ToolButton
          icon={Trash2}
          label="Delete"
          className="text-destructive hover:bg-destructive/10 hover:text-destructive"
          onClick={onDelete}
        />
      )}
      <ToolButton icon={Check} label="Finish" onClick={onFinish} />
    </div>
  );
}
