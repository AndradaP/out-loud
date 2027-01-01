import type { ReactNode } from "react";

/** A page with only a few words on it, for when there is no board to show. */
export function Message({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="mx-auto max-w-md px-5 py-24 text-center">
      <h1 className="font-display text-3xl font-medium text-foreground">{title}</h1>
      {children}
    </div>
  );
}
