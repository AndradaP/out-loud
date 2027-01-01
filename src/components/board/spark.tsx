import { ChevronRight } from "lucide-react";
import { useId, useState } from "react";

import { SPARK_SUBTITLE, SPARK_TITLE, THEMES, type Theme } from "@/content/inspiration";
import { cn } from "@/lib/utils";

function ThemeSection({ theme, startOpen }: { theme: Theme; startOpen: boolean }) {
  const [open, setOpen] = useState(startOpen);
  const id = useId();
  return (
    <li className="border-t border-border">
      <h3>
        <button
          type="button"
          aria-expanded={open}
          aria-controls={id}
          className="flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg px-1 py-2.5 text-left text-base font-medium text-foreground transition-colors duration-200 ease-out hover:text-primary focus-visible:outline-hidden focus-visible:ring-3 focus-visible:ring-ring"
          onClick={() => setOpen((current) => !current)}
        >
          {theme.title}
          <ChevronRight
            aria-hidden="true"
            className={cn(
              "size-5 shrink-0 text-muted-foreground transition-transform duration-200 ease-out",
              open && "rotate-90",
            )}
          />
        </button>
      </h3>
      <div
        id={id}
        inert={!open}
        className={cn(
          "grid transition-[grid-template-rows,opacity] duration-200 ease-out",
          open ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0",
        )}
      >
        <ul className="overflow-hidden px-1 text-base text-muted-foreground">
          {theme.questions.map((question) => (
            <li key={question} className="pb-2 last:pb-3">
              {question}
            </li>
          ))}
        </ul>
      </div>
    </li>
  );
}

/** Questions to think about. They are only for reading; nothing here needs an answer. */
export function Spark() {
  return (
    <section className="mt-6">
      <h2 className="font-display text-xl font-medium text-foreground">{SPARK_TITLE}</h2>
      <p className="mb-3 mt-1 text-base text-muted-foreground">{SPARK_SUBTITLE}</p>
      <ul>
        {THEMES.map((theme, index) => (
          <ThemeSection key={theme.title} theme={theme} startOpen={index === 0} />
        ))}
      </ul>
    </section>
  );
}
