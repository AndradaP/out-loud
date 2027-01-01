import { supabase } from "@/integrations/supabase/client";

export type GalleryBoard = {
  id: string;
  name: string;
  makerName: string | null;
  previewFile: string;
  publishedAt: string;
};

const PAGE = 24;

/** Public boards, newest first. Pass the last one to get those after it. */
export async function listGallery(
  after?: GalleryBoard,
): Promise<{ boards: GalleryBoard[]; more: boolean }> {
  const { data, error } = await supabase.rpc("gallery_boards", {
    p_limit: PAGE,
    ...(after && { p_before: after.publishedAt, p_before_id: after.id }),
  });
  if (error) throw error;
  return {
    more: data.length === PAGE,
    boards: data.map((row) => ({
      id: row.id,
      name: row.name,
      makerName: row.maker_name || null,
      previewFile: row.preview_file,
      publishedAt: row.published_at,
    })),
  };
}

/** No account needed. Nothing says so if the same person reports a board twice. */
export async function reportBoard(id: string, reason: string): Promise<void> {
  const { error } = await supabase.rpc("report_board", {
    p_board: id,
    ...(reason && { p_reason: reason }),
  });
  if (error) throw error;
}
