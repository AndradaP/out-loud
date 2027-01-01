import type { LucideIcon } from "lucide-react";
import { forwardRef, type ButtonHTMLAttributes } from "react";

import { cn } from "@/lib/utils";

type ToolButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  icon: LucideIcon;
  label: string;
};

export const ToolButton = forwardRef<HTMLButtonElement, ToolButtonProps>(
  ({ icon: Icon, label, className, ...props }, ref) => (
    <button
      ref={ref}
      type="button"
      className={cn(
        "flex h-14 min-w-9 shrink-0 cursor-pointer flex-col items-center justify-center gap-1 rounded-2xl px-0.5 text-[11px] font-medium sm:min-w-[3.25rem] sm:px-1.5 sm:text-xs text-muted-foreground transition-colors duration-200 ease-out hover:bg-accent hover:text-accent-foreground focus-visible:outline-hidden focus-visible:ring-3 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-40",
        className,
      )}
      {...props}
    >
      <Icon className="size-5" strokeWidth={1.75} aria-hidden="true" />
      <span>{label}</span>
    </button>
  ),
);
ToolButton.displayName = "ToolButton";
