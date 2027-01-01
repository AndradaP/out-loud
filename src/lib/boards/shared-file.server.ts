import { createClient } from "@supabase/supabase-js";

import { supabaseAdmin } from "@/integrations/supabase/client.server";
import type { Database } from "@/integrations/supabase/types";

const TYPES: Record<string, string> = {
  jpg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
};
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
// Kept only briefly, so a photo stops showing soon after sharing is turned off.
const CACHE = "private, max-age=300";

const notFound = () =>
  new Response("Not found", { status: 404, headers: { "Cache-Control": "no-store" } });

/** Asks the database, as the person who sent the request, whether they are the admin. */
async function isAdmin(authorization: string | null): Promise<boolean> {
  const url = process.env["SUPABASE_URL"];
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"];
  if (!authorization?.startsWith("Bearer ") || !url || !key) return false;
  const client = createClient<Database>(url, key, {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data, error } = await client.rpc("is_admin");
  return !error && data === true;
}

export async function sharedFile(
  boardId: string,
  file: string,
  authorization: string | null,
): Promise<Response> {
  const type = TYPES[file.split(".").at(-1) ?? ""];
  if (!type || !UUID.test(boardId)) return notFound();

  const admin = await isAdmin(authorization);
  const { data: path, error } = await supabaseAdmin.rpc("shared_file_path", {
    p_board: boardId,
    p_file: file,
    p_include_hidden: admin,
  });
  if (error) throw error;
  if (!path) return notFound();

  const { data: photo, error: missing } = await supabaseAdmin.storage
    .from("board-photos")
    .download(path);
  if (missing) return notFound();
  return new Response(photo, {
    headers: {
      "Content-Type": type,
      "Cache-Control": admin ? "no-store" : CACHE,
      "X-Content-Type-Options": "nosniff",
    },
  });
}
