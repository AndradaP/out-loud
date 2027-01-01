import { useState, type ReactNode } from "react";

import type { Board } from "@/lib/board/types";

import { BoardPreview } from "./board-preview";
import { NoteLayer, type ReadableNotes } from "./note-layer";

type Props = {
  title: string;
  board: Board;
  notes: ReadableNotes;
  start: ReactNode;
  end: ReactNode;
  /** Small print under the board. */
  below?: ReactNode;
  /** Changes when another board takes this one's place, so no photo stays turned over. */
  shownId?: string | undefined;
};

function BoardWithNotes({ board, notes }: Pick<Props, "board" | "notes">) {
  const [turnedId, setTurnedId] = useState<string | null>(null);
  return (
    <>
      <BoardPreview board={board} readable turnedId={turnedId} />
      <NoteLayer board={board} notes={notes} turnedId={turnedId} onTurn={setTurnedId} />
    </>
  );
}

/** One board filling the page, with a quiet row of buttons above it. */
export function CleanLayout({ title, board, notes, start, end, below, shownId }: Props) {
  return (
    <div className="flex h-[calc(100svh-73px)] flex-col sm:h-[calc(100svh-81px)]">
      <h1 className="sr-only">{title}</h1>
      <div className="flex items-center gap-2 px-3 pt-3 sm:px-5 sm:pt-4">
        {start}
        <div className="ml-auto flex shrink-0 items-center gap-2">{end}</div>
      </div>
      <div
        className="flex min-h-0 flex-1 items-center justify-center px-3 pb-5 pt-3 sm:px-5 sm:pb-6"
        style={{ containerType: "size" }}
      >
        <div
          data-testid="clean-board"
          className="relative animate-in fade-in duration-200"
          style={{ width: "min(100cqw, 80cqh)" }}
        >
          <BoardWithNotes key={shownId} board={board} notes={notes} />
        </div>
      </div>
      {below && (
        <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 px-3 pb-5 text-base text-soft-ink">
          {below}
        </div>
      )}
    </div>
  );
}
