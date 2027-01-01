// What only the admin can do. Every one of these is refused by the database for anyone else.
import { supabase } from "@/integrations/supabase/client";

import { forgetReported } from "./reported";

export type ReportedBoard = {
  id: string;
  name: string;
  makerName: string | null;
  previewFile: string | null;
  hidden: boolean;
  reports: number;
  reasons: string[];
  /** What the admin told the owner when taking it down. */
  takedownReason: string | null;
  /** Its owner has asked for it back. */
  asked: boolean;
  message: string | null;
  /** The person who made it can't share anything for now. */
  blocked: boolean;
  /** Never the case for an admin's own boards. */
  canBlock: boolean;
};

/** Someone who can't share, known only by the board it was about. */
export type SharingBlock = { id: string; boardName: string };

const listeners = new Set<() => void>();

/** Calls back after a board is taken down, put back or found to be fine. Returns how to stop. */
export function onReportsChanged(listener: () => void): () => void {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

const changed = () => listeners.forEach((listener) => listener());

export async function isAdmin(): Promise<boolean> {
  const { data, error } = await supabase.rpc("is_admin");
  if (error) throw error;
  return data === true;
}

export async function listReported(): Promise<ReportedBoard[]> {
  const { data, error } = await supabase.rpc("admin_boards");
  if (error) throw error;
  return data.map((row) => ({
    id: row.id,
    name: row.name,
    makerName: row.maker_name || null,
    previewFile: row.preview_file || null,
    hidden: row.hidden,
    reports: Number(row.reports),
    reasons: row.reasons ?? [],
    takedownReason: row.takedown_reason || null,
    asked: row.asked,
    message: row.message || null,
    blocked: row.blocked,
    canBlock: row.can_block,
  }));
}

/** Takes a board down for everyone but its owner, who is shown the reason. */
export async function takeDown(id: string, reason: string): Promise<void> {
  const { error } = await supabase.rpc("admin_hide_board", {
    p_board: id,
    p_hidden: true,
    p_reason: reason,
  });
  if (error) throw error;
  changed();
}

/** Puts a board back. Its reports are cleared with it. */
export async function putBack(id: string): Promise<void> {
  const { error } = await supabase.rpc("admin_hide_board", { p_board: id, p_hidden: false });
  if (error) throw error;
  forgetReported(id);
  changed();
}

export async function clearReports(id: string): Promise<void> {
  const { error } = await supabase.rpc("admin_clear_reports", { p_board: id });
  if (error) throw error;
  forgetReported(id);
  changed();
}

/** Answers an owner who asked for their board back with no. */
export async function keepDown(id: string): Promise<void> {
  const { error } = await supabase.rpc("admin_keep_down", { p_board: id });
  if (error) throw error;
  changed();
}

/** Stops the person who made this board from sharing any board. */
export async function blockSharing(boardId: string): Promise<void> {
  const { error } = await supabase.rpc("admin_block_sharing", { p_board: boardId });
  if (error) throw error;
}

export async function unblockSharing(blockId: string): Promise<void> {
  const { error } = await supabase.rpc("admin_unblock_sharing", { p_block: blockId });
  if (error) throw error;
}

export async function listBlocks(): Promise<SharingBlock[]> {
  const { data, error } = await supabase.rpc("admin_sharing_blocks");
  if (error) throw error;
  return data.map((row) => ({ id: row.id, boardName: row.board_name }));
}
