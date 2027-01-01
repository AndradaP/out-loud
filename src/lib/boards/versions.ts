import type { Notes } from "@/lib/board/notes";
import type { Board } from "@/lib/board/types";

import type { BoardRecord } from "./types";

/** A board as it was when a newer version was started. It never changes. */
export type BoardVersion = {
  id: string;
  number: number;
  name: string;
  board: Board;
  notes: Notes;
  /** When it was kept. */
  keptAt: string;
};

export const versionOf = ({ details }: Pick<BoardRecord, "details">) => details?.version ?? 1;

/** "Board 1 v4", or only the name for a board that never had another version. */
export function numberedName(record: Pick<BoardRecord, "name" | "details">) {
  const version = versionOf(record);
  return version > 1 ? `${record.name} v${version}` : record.name;
}

export function shortDate(iso: string, now = new Date()) {
  const date = new Date(iso);
  return date.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    ...(date.getFullYear() !== now.getFullYear() && { year: "numeric" }),
  });
}
