// Boards that other people have shared. The database decides which ones may be seen, and
// never says who owns them.
import { supabase } from "@/integrations/supabase/client";
import type { Board } from "@/lib/board/types";

import { fromContent } from "./content";

export type SharedBoard = {
  id: string;
  name: string;
  makerName: string | null;
  isPublic: boolean;
  /** Taken down. Only the admin still gets to see it. */
  hidden: boolean;
  mine: boolean;
  copied: boolean;
  inspiredBy: string | null;
  previewFile: string | null;
  board: Board;
  /** Only the ones their owner chose to show. */
  notes: Record<string, { body: string }>;
};

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const textOrNull = (value: unknown) => (typeof value === "string" && value ? value : null);

function readNotes(notes: unknown): SharedBoard["notes"] {
  if (typeof notes !== "object" || notes === null) return {};
  return Object.fromEntries(
    Object.entries(notes).flatMap(([id, body]) =>
      typeof body === "string" ? [[id, { body }]] : [],
    ),
  );
}

export function readSharedBoard(answer: unknown): SharedBoard | null {
  if (typeof answer !== "object" || answer === null) return null;
  const found = answer as Record<string, unknown>;
  const content = fromContent(found["content"]);
  const id = textOrNull(found["id"]);
  if (!content || !id) return null;
  return {
    id,
    name: textOrNull(found["name"]) ?? "Vision board",
    makerName: textOrNull(found["maker_name"]),
    isPublic: found["is_public"] === true,
    hidden: found["hidden"] === true,
    mine: found["mine"] === true,
    copied: found["copied"] === true,
    inspiredBy: textOrNull(found["inspired_by"]),
    previewFile: textOrNull(found["preview_file"]),
    board: content.board,
    notes: readNotes(found["notes"]),
  };
}

/** Null when there is no such board, or it isn't shared. The two look the same on purpose. */
export async function getSharedBoard(id: string): Promise<SharedBoard | null> {
  if (!UUID.test(id)) return null;
  const { data, error } = await supabase.rpc("shared_board", { p_board: id });
  if (error) throw error;
  return readSharedBoard(data);
}

export const sharedPath = (id: string) => `/shared/${id}`;

/** The credit on a copied board. */
export const inspiredByLine = (name: string | null) =>
  name ? `Inspired by ${name}` : "Inspired by a board in the Gallery";
