import { useEffect, useRef } from "react";

import type { Board } from "@/lib/board/types";
import { shortDate, type BoardVersion } from "@/lib/boards/versions";
import { cn } from "@/lib/utils";

import { BoardPreview } from "./board-preview";

type Props = {
  versions: BoardVersion[];
  newest: { board: Board; number: number };
  /** Null while the newest one is showing. */
  shownId: string | null;
  onShow: (id: string | null) => void;
};

/** Every version of a board, oldest to newest. */
export function VersionRow({ versions, newest, shownId, onShow }: Props) {
  const row = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const node = row.current;
    if (node) node.scrollLeft = node.scrollWidth;
  }, [versions.length]);

  const all = [
    ...versions.map(({ id, number, board, keptAt }) => ({
      id,
      number,
      board,
      when: shortDate(keptAt),
    })),
    { id: null, number: newest.number, board: newest.board, when: "Now" },
  ];

  return (
    <nav ref={row} aria-label="Versions" className="w-full overflow-x-auto">
      <ul className="mx-auto flex w-max gap-3 px-1.5 pt-1.5">
        {all.map(({ id, number, board, when }) => (
          <li key={id ?? "newest"}>
            <button
              type="button"
              aria-current={id === shownId}
              className="group block w-16 cursor-pointer rounded-[3px] text-center text-sm focus-visible:outline-hidden focus-visible:ring-3 focus-visible:ring-ring"
              onClick={() => onShow(id)}
            >
              <span
                className={cn(
                  "mx-auto block w-13 rounded-[3px] ring-offset-2 ring-offset-background transition-shadow duration-200 ease-out",
                  id === shownId
                    ? "ring-2 ring-primary"
                    : "group-hover:ring-2 group-hover:ring-input",
                )}
              >
                <BoardPreview board={board} />
              </span>
              <span className="mt-1.5 block font-semibold leading-tight text-foreground">
                v{number}
              </span>
              <span className="block truncate leading-tight text-soft-ink">{when}</span>
            </button>
          </li>
        ))}
      </ul>
    </nav>
  );
}
