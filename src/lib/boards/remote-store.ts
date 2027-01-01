// Boards and photos online. The database itself decides who may see or change what;
// nothing here is relied on for privacy.
import type { SupabaseClient } from "@supabase/supabase-js";

import { supabase } from "@/integrations/supabase/client";
import type { Database, Tables } from "@/integrations/supabase/types";
import { hasWords, type Notes } from "@/lib/board/notes";

import { fromContent, toContent } from "./content";
import type { BoardDetails, RemoteBoard, RemoteStore } from "./types";

const TABLE = "boards";
const BUCKET = "board-photos";
const DETAILS =
  "visibility, link_on, maker_name, preview_file, copied, inspired_by, version_number" as const;
const COLUMNS = `id, owner_id, name, content, revision, updated_at, ${DETAILS}` as const;
const LINK_SECONDS = 60 * 60;
const DUPLICATE_ROW = "23505";

type DetailsRow = Pick<
  Tables<"boards">,
  | "visibility"
  | "link_on"
  | "maker_name"
  | "preview_file"
  | "copied"
  | "inspired_by"
  | "version_number"
>;
type Row = DetailsRow &
  Pick<Tables<"boards">, "id" | "owner_id" | "name" | "content" | "revision" | "updated_at">;

const toDetails = (row: DetailsRow): BoardDetails => ({
  isPublic: row.visibility === "public",
  linkOn: row.link_on,
  makerName: row.maker_name,
  previewFile: row.preview_file,
  copied: row.copied,
  inspiredBy: row.inspired_by,
  version: row.version_number,
});

const path = (ownerId: string, boardId: string, file: string) => `${ownerId}/${boardId}/${file}`;

function toRemoteBoard(row: Row): RemoteBoard | null {
  const content = fromContent(row.content);
  if (!content) return null;
  return {
    id: row.id,
    ownerId: row.owner_id,
    name: row.name,
    ...content,
    revision: row.revision,
    updatedAt: row.updated_at,
    details: toDetails(row),
  };
}

const alreadyThere = (error: { message: string }) =>
  /already exists|duplicate/i.test(error.message);

export function createRemoteStore(client: SupabaseClient<Database>): RemoteStore {
  const files = () => client.storage.from(BUCKET);
  return {
    async list(ownerId) {
      const { data, error } = await client
        .from(TABLE)
        .select(COLUMNS)
        .eq("owner_id", ownerId)
        .order("updated_at", { ascending: false });
      if (error) throw error;
      return data.flatMap((row) => toRemoteBoard(row) ?? []);
    },
    async get(id) {
      const { data, error } = await client.from(TABLE).select(COLUMNS).eq("id", id).maybeSingle();
      if (error) throw error;
      return data ? toRemoteBoard(data) : null;
    },
    async notes(boardId) {
      const { data, error } = await client
        .from("board_notes")
        .select("photo_id, body, shown")
        .eq("board_id", boardId);
      if (error) throw error;
      return Object.fromEntries(data.map(({ photo_id, ...note }) => [photo_id, note]));
    },
    async saveNote(ownerId, boardId, photoId, { body, shown }) {
      const notes = client.from("board_notes");
      const { error } = hasWords({ body })
        ? await notes.upsert(
            { board_id: boardId, photo_id: photoId, owner_id: ownerId, body, shown },
            { onConflict: "board_id,photo_id" },
          )
        : await notes.delete().eq("board_id", boardId).eq("photo_id", photoId);
      if (error) throw error;
    },
    async insert(id, ownerId, { name, board, savedBy }) {
      const { data, error } = await client
        .from(TABLE)
        .insert({ id, owner_id: ownerId, name, content: toContent(board, savedBy) })
        .select("revision")
        .single();
      if (error?.code === DUPLICATE_ROW) return null;
      if (error) throw error;
      return data.revision;
    },
    async update(id, revision, { name, board, savedBy }) {
      const { data, error } = await client
        .from(TABLE)
        .update({ name, content: toContent(board, savedBy) })
        .eq("id", id)
        .eq("revision", revision)
        .select("revision")
        .maybeSingle();
      if (error) throw error;
      return data ? data.revision : null;
    },
    async rename(id, name) {
      const { data, error } = await client
        .from(TABLE)
        .update({ name })
        .eq("id", id)
        .select("revision")
        .maybeSingle();
      if (error) throw error;
      return data ? data.revision : null;
    },
    async setSharing(id, { isPublic, linkOn, makerName, previewFile }, revision) {
      const change = client
        .from(TABLE)
        .update({
          ...(isPublic !== undefined && { visibility: isPublic ? "public" : "private" }),
          ...(linkOn !== undefined && { link_on: linkOn }),
          ...(makerName !== undefined && { maker_name: makerName }),
          ...(previewFile !== undefined && { preview_file: previewFile }),
        })
        .eq("id", id);
      const { data, error } = await (
        revision === undefined ? change : change.eq("revision", revision)
      )
        .select(`revision, ${DETAILS}`)
        .maybeSingle();
      if (error) throw error;
      return data ? { details: toDetails(data), revision: data.revision } : null;
    },
    async takedowns() {
      const { data, error } = await client
        .from("hidden_boards")
        .select("board_id, reported, reason, asked_at, kept_down_at");
      if (error) throw error;
      return data.map((row) => ({
        boardId: row.board_id,
        reported: row.reported,
        reason: row.reason,
        asked: row.asked_at !== null,
        keptDown: row.kept_down_at !== null,
      }));
    },
    async askForAnotherLook(boardId, message) {
      const { error } = await client.rpc("ask_for_another_look", {
        p_board: boardId,
        p_message: message,
      });
      if (error) throw error;
    },
    async sharingOff() {
      const { data, error } = await client.from("sharing_blocks").select("id");
      if (error) throw error;
      return data.length > 0;
    },
    async versions(boardId) {
      const { data, error } = await client
        .from("board_versions")
        .select("id, number, name, content, notes, created_at")
        .eq("board_id", boardId)
        .order("number", { ascending: true });
      if (error) throw error;
      return data.flatMap(({ id, number, name, content, notes, created_at }) => {
        const kept = fromContent(content);
        // The database writes these notes itself, always in this shape.
        return kept
          ? [{ id, number, name, board: kept.board, notes: notes as Notes, keptAt: created_at }]
          : [];
      });
    },
    async startNewVersion(boardId) {
      const { data, error } = await client.rpc("start_new_version", { p_board: boardId });
      if (error) throw error;
      return data;
    },
    async removeVersion(id) {
      const { error } = await client.from("board_versions").delete().eq("id", id);
      if (error) throw error;
    },
    async remove(id, ownerId) {
      const { error } = await client.from(TABLE).delete().eq("id", id);
      if (error) throw error;
      // The board is gone at this point. Its photos are private either way, so a
      // failure to clear them is not worth an error message.
      const folder = `${ownerId}/${id}`;
      for (;;) {
        const { data } = await files().list(folder, { limit: 100 });
        if (!data?.length) return;
        const removed = await files().remove(data.map((file) => `${folder}/${file.name}`));
        if (removed.error || !removed.data.length) return;
      }
    },
    async uploadPhoto(ownerId, boardId, file, blob) {
      const { error } = await files().upload(path(ownerId, boardId, file), blob, {
        contentType: blob.type,
        cacheControl: "31536000",
      });
      if (error && !alreadyThere(error)) throw error;
    },
    async removeFile(ownerId, boardId, file) {
      const { error } = await files().remove([path(ownerId, boardId, file)]);
      if (error) throw error;
    },
    async copyPhoto(ownerId, fromBoard, toBoard, file) {
      const { error } = await files().copy(
        path(ownerId, fromBoard, file),
        path(ownerId, toBoard, file),
      );
      if (error && !alreadyThere(error)) throw error;
    },
    async photoUrl(ownerId, boardId, file) {
      const { data, error } = await files().createSignedUrl(
        path(ownerId, boardId, file),
        LINK_SECONDS,
      );
      if (error) throw error;
      return data.signedUrl;
    },
  };
}

let store: RemoteStore | undefined;

export function remoteStore(): RemoteStore {
  store ??= createRemoteStore(supabase);
  return store;
}
