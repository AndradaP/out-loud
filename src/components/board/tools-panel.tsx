import { useState } from "react";

import { Button } from "@/components/ui/button";
import type { PhotoSearch } from "@/hooks/use-photo-search";
import { SHAPES } from "@/lib/board/palette";
import type { ShapeKind } from "@/lib/board/types";
import type { FoundPhoto } from "@/lib/photo-search/pixabay";
import { cn } from "@/lib/utils";

import { usePasteTool } from "./paste-tool";
import { PhotoResults, PhotoSearchField } from "./photo-search";
import { ShapeArt } from "./shape-art";
import { Spark } from "./spark";

type Props = {
  search: PhotoSearch;
  onPickPhoto: (photo: FoundPhoto) => void;
  onUpload: () => void;
  /** Only where there are no paste keys to press. */
  onPaste: ((pictures: File[]) => void) | null;
  onAddText: () => void;
  onAddShape: (shape: ShapeKind) => void;
};

export function ToolsPanel({
  search,
  onPickPhoto,
  onUpload,
  onPaste,
  onAddText,
  onAddShape,
}: Props) {
  const [shapesOpen, setShapesOpen] = useState(false);
  const paste = usePasteTool((pictures) => onPaste?.(pictures));

  return (
    <div>
      <PhotoSearchField search={search} />
      <div className={cn("grid gap-2 pt-3", onPaste ? "grid-cols-2" : "grid-cols-3")}>
        <Button type="button" variant="secondary" className="px-0 font-semibold" onClick={onUpload}>
          Upload
        </Button>
        {onPaste && paste.button}
        <Button
          type="button"
          variant="secondary"
          className="px-0 font-semibold"
          onClick={onAddText}
        >
          Text
        </Button>
        <Button
          type="button"
          variant="secondary"
          className="px-0 font-semibold"
          aria-expanded={shapesOpen}
          onClick={() => setShapesOpen((open) => !open)}
        >
          Shape
        </Button>
      </div>
      {onPaste && paste.field}

      <div
        className={cn(
          "grid transition-[grid-template-rows,opacity] duration-200 ease-out",
          shapesOpen ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0",
        )}
        inert={!shapesOpen}
      >
        <div className="overflow-hidden">
          <div className="grid grid-cols-3 gap-2 pt-4" role="group" aria-label="Shapes">
            {SHAPES.map(({ kind, label }) => (
              <button
                key={kind}
                type="button"
                title={label}
                aria-label={label}
                className="flex aspect-[4/3] cursor-pointer items-center justify-center rounded-2xl border border-border bg-card transition-colors duration-200 ease-out hover:bg-accent focus-visible:outline-hidden focus-visible:ring-3 focus-visible:ring-ring"
                onClick={() => {
                  onAddShape(kind);
                  setShapesOpen(false);
                }}
              >
                <span
                  className={cn(
                    "relative block",
                    kind === "pill" ? "h-5 w-11" : kind === "rectangle" ? "h-7 w-10" : "size-9",
                  )}
                >
                  <ShapeArt shape={kind} fill="var(--plum)" />
                </span>
              </button>
            ))}
          </div>
        </div>
      </div>
      {search.found ? <PhotoResults search={search} onPick={onPickPhoto} /> : <Spark />}
    </div>
  );
}
