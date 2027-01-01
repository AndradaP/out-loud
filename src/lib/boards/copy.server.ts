// Copying needs the server, because a board's photos can only be read by their owner.
import { supabaseAdmin } from "@/integrations/supabase/client.server";

import { newStamp, toContent, uploadsIn } from "./content";
import { readSharedBoard } from "./shared";

const AT_ONCE = 6;

/** Null when the board isn't public anymore. */
export async function copyBoardFor(userId: string, boardId: string): Promise<string | null> {
  const found = await supabaseAdmin.rpc("shared_board", { p_board: boardId });
  if (found.error) throw found.error;
  // Its notes are left behind: only the board's contents go into the copy below.
  const original = readSharedBoard(found.data);
  if (!original?.isPublic || original.hidden) return null;

  const id = crypto.randomUUID();
  const storage = supabaseAdmin.storage.from("board-photos");
  const files = uploadsIn(original.board);
  const copied: string[] = [];
  const copyFile = async (file: string) => {
    const from = await supabaseAdmin.rpc("shared_file_path", { p_board: boardId, p_file: file });
    if (from.error) throw from.error;
    if (!from.data) throw new Error("A photo is no longer shared");
    const to = `${userId}/${id}/${file}`;
    const { error } = await storage.copy(from.data, to);
    if (error) throw error;
    copied.push(to);
  };

  try {
    for (let index = 0; index < files.length; index += AT_ONCE) {
      const results = await Promise.allSettled(files.slice(index, index + AT_ONCE).map(copyFile));
      const problem = results.find((result) => result.status === "rejected");
      if (problem) throw problem.reason;
    }
    const { error } = await supabaseAdmin.from("boards").insert({
      id,
      owner_id: userId,
      name: original.name,
      content: toContent(original.board, newStamp("copy")),
      copied: true,
      inspired_by: original.makerName,
    });
    if (error) throw error;
  } catch (error) {
    if (copied.length > 0) await storage.remove(copied);
    throw error;
  }
  return id;
}
