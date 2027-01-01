import { Lightbulb, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { TIPS } from "@/content/inspiration";
import { cn } from "@/lib/utils";

type ButtonProps = { open: boolean; onToggle: () => void; className?: string };

export function TipsButton({ open, onToggle, className }: ButtonProps) {
  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      aria-label="Tips"
      title="Tips"
      aria-expanded={open}
      className={cn("[&_svg]:size-5", className)}
      onClick={onToggle}
    >
      <Lightbulb aria-hidden="true" />
    </Button>
  );
}

export function TipsCard({ onClose, className }: { onClose: () => void; className?: string }) {
  return (
    <aside
      aria-label="Tips"
      className={cn(
        "w-72 max-w-[calc(100%-1.5rem)] rounded-2xl border border-border bg-card p-5 shadow-soft animate-in fade-in duration-200",
        className,
      )}
    >
      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        aria-label="Close tips"
        title="Close"
        className="absolute right-2 top-2"
        onClick={onClose}
      >
        <X aria-hidden="true" />
      </Button>
      <dl className="grid gap-3 text-base text-muted-foreground">
        {TIPS.map((tip) => (
          <div key={tip.title}>
            <dt className="font-semibold text-foreground">{tip.title}</dt>
            <dd>{tip.text}</dd>
          </div>
        ))}
      </dl>
    </aside>
  );
}
