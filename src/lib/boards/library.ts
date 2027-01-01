// Everything the screens need to open, list, rename and delete boards, whether a board
// lives only on this device or online. Runs in the browser only.
import type { Notes } from "@/lib/board/notes";
import { createInitialBoard } from "@/lib/board/board";

import { uploadsIn } from "./content";
import { deviceId, openLocalStore } from "./local-store";
import { previewName } from "./preview";
import { PreviewKeeper } from "./preview-keeper";
import { remoteStore } from "./remote-store";
import { BoardSaver } from "./saver";
import { withTimeout } from "./timeout";
import {
  DEFAULT_BOARD_NAME,
  isUnsaved,
  MAX_NAME_LENGTH,
  NEW_BOARD_DETAILS,
  type BoardRecord,
  type LocalStore,
  type RemoteBoard,
  type RemoteStore,
  type SharingPatch,
  type Takedown,
} from "./types";
import { versionOf, type BoardVersion } from "./versions";

type Environment = {
  local: () => Promise<LocalStore>;
  remote: () => RemoteStore;
  device: string;
  /** Told whenever something about a board changes. */
  onEvent?: (saver: BoardSaver) => void;
};

export type OpenResult =
  | { state: "open"; saver: BoardSaver }
  /** Doesn't exist, or belongs to someone else. The two look the same on purpose. */
  | { state: "missing" }
  | { state: "signed-out" }
  | { state: "offline" };

export type BoardList = { boards: BoardRecord[]; online: boolean };

const ONLINE_CHECK_MS = 6000;
const DAY_MS = 24 * 60 * 60 * 1000;

const fromRemote = (online: RemoteBoard & { notes?: Notes }): BoardRecord => ({
  ...online,
  dirty: false,
  pristine: false,
});

export class BoardLibrary {
  /** One saver per board, so two parts of the app never save the same board at once. */
  private savers = new Map<string, BoardSaver>();
  private notices = new Map<string, string>();

  constructor(private env: Environment) {}

  /** Starts a new board. It isn't listed or saved until something on it changes. */
  async create(ownerId: string | null): Promise<string> {
    const local = await this.env.local();
    const now = new Date();
    for (const old of await local.listBoards()) {
      const untouched = old.pristine && !this.savers.has(old.id);
      if (untouched && now.getTime() - Date.parse(old.updatedAt) > DAY_MS)
        await local.removeBoard(old.id);
    }
    const record: BoardRecord = {
      id: crypto.randomUUID(),
      ownerId,
      name: DEFAULT_BOARD_NAME,
      board: createInitialBoard(),
      revision: 0,
      savedBy: null,
      dirty: false,
      pristine: true,
      updatedAt: now.toISOString(),
    };
    await local.putBoard(record);
    return record.id;
  }

  async open(id: string, userId: string | null): Promise<OpenResult> {
    const running = this.savers.get(id);
    if (running && (running.record.ownerId === null || running.record.ownerId === userId)) {
      if (userId) running.claim(userId);
      return { state: "open", saver: running };
    }

    const local = await this.env.local();
    const kept = await local.getBoard(id);
    if (kept && kept.ownerId === null) {
      const saver = await this.saverFor(kept);
      if (userId) saver.claim(userId);
      return { state: "open", saver };
    }
    if (!userId) return { state: "signed-out" };

    const mine = kept?.ownerId === userId ? kept : undefined;
    if (mine && (isUnsaved(mine) || mine.revision === 0))
      return { state: "open", saver: await this.saverFor(mine) };

    try {
      const online = await withTimeout(this.getOnline(id), ONLINE_CHECK_MS);
      if (!online) {
        if (mine) await local.removeBoard(id);
        return { state: "missing" };
      }
      const record = fromRemote(online);
      await local.putBoard(record);
      return { state: "open", saver: await this.saverFor(record) };
    } catch (error) {
      console.warn("Couldn't check for a newer version of the board", error);
      return mine ? { state: "open", saver: await this.saverFor(mine) } : { state: "offline" };
    }
  }

  private async getOnline(id: string) {
    const remote = this.env.remote();
    const [board, notes] = await Promise.all([remote.get(id), remote.notes(id)]);
    return board && { ...board, notes };
  }

  /** Call when a screen stops showing a board. Saving carries on until it is done. */
  async release(saver: BoardSaver) {
    if (saver.watched) return;
    await saver.flush();
    if (!saver.watched && !saver.pending && this.savers.get(saver.record.id) === saver)
      this.savers.delete(saver.record.id);
  }

  /** Looks for changes made on another device. Returns true if there were any. */
  async refresh(saver: BoardSaver): Promise<boolean> {
    const before = saver.record;
    const { id, ownerId, revision } = before;
    if (!ownerId || isUnsaved(before) || revision === 0) return false;
    try {
      const online = await this.getOnline(id);
      // Anything changed here in the meantime is newer than this answer.
      return online && saver.record === before ? saver.replace(online) : false;
    } catch {
      return false;
    }
  }

  async list(userId: string | null): Promise<BoardList> {
    const local = await this.env.local();
    const kept = (await local.listBoards()).filter((record) => !record.pristine);
    const drafts = kept.filter((record) => record.ownerId === null);
    if (!userId) return { boards: newestFirst(drafts), online: true };

    const mine = kept.filter((record) => record.ownerId === userId);
    const unsaved = mine.filter(isUnsaved);
    for (const record of unsaved) {
      const saver = await this.saverFor(record);
      void this.release(saver);
    }
    try {
      const online = (await withTimeout(this.env.remote().list(userId), 15_000)).map(fromRemote);
      const waiting = new Set(unsaved.map((record) => record.id));
      const saved = online.filter((record) => !waiting.has(record.id));
      return { boards: newestFirst([...drafts, ...unsaved, ...saved]), online: true };
    } catch (error) {
      console.warn("Couldn't reach the saved boards", error);
      return { boards: newestFirst([...drafts, ...mine]), online: false };
    }
  }

  async rename(record: BoardRecord, name: string): Promise<void> {
    const local = await this.env.local();
    const saver = this.savers.get(record.id);
    // Whatever is on its way goes first, so the new name isn't taken for someone else's change.
    if (saver?.watched) await saver.flush();
    if ((saver?.record ?? record).revision > 0) {
      const revision = await this.env.remote().rename(record.id, name);
      if (revision === null) throw new Error("The board is gone");
      const kept = await local.getBoard(record.id);
      if (saver) saver.renamed(name, revision);
      else if (kept && !kept.dirty) await local.putBoard({ ...kept, name, revision });
      return;
    }
    const draft = saver ?? (await this.saverFor((await local.getBoard(record.id)) ?? record));
    draft.rename(name);
    await this.release(draft);
  }

  /** Changes who can see a board, once everything on it is saved. */
  async share(saver: BoardSaver, patch: SharingPatch): Promise<void> {
    await saver.flush();
    const { id, dirty, revision } = saver.record;
    if (dirty || revision === 0) throw new Error("The board isn't saved yet");
    const stored = await this.env.remote().setSharing(id, patch);
    if (!stored) throw new Error("The board is gone");
    saver.describe(stored.details, stored.revision);
  }

  /** Puts a new picture of the board online, for link previews and the Gallery. */
  async savePreview(saver: BoardSaver, file: string, picture: Blob): Promise<void> {
    const { id, ownerId, details } = saver.record;
    if (!ownerId) return;
    const remote = this.env.remote();
    await remote.uploadPhoto(ownerId, id, file, picture);
    await saver.flush();
    if (saver.record.id !== id) throw new Error("The board is now a separate copy");
    const store = (revision: number) => remote.setSharing(id, { previewFile: file }, revision);
    let stored = await store(saver.record.revision);
    for (let tries = 0; !stored && tries < 3; tries++) {
      // Something else was saved meanwhile. That is fine if it was only a name, but if
      // another tab or device changed the board itself, its own picture has to stay.
      const online = await remote.get(id);
      if (!online || (await previewName(online.board)) !== file) break;
      stored = await store(online.revision);
    }
    if (!stored) throw new Error("The board has changed elsewhere");
    saver.describe(stored.details, stored.revision);
    const old = details?.previewFile;
    if (old && old !== file)
      await remote
        .removeFile(ownerId, id, old)
        .catch((error: unknown) => console.warn("An old preview is still stored", error));
  }

  async takedowns(): Promise<Takedown[]> {
    return this.env.remote().takedowns();
  }

  async askForAnotherLook(boardId: string, message: string): Promise<void> {
    await this.env.remote().askForAnotherLook(boardId, message);
  }

  async sharingOff(): Promise<boolean> {
    return this.env.remote().sharingOff();
  }

  async versions(boardId: string): Promise<BoardVersion[]> {
    return this.env.remote().versions(boardId);
  }

  async removeVersion(version: BoardVersion): Promise<void> {
    return this.env.remote().removeVersion(version.id);
  }

  /** Keeps a board as it is now, and carries on as its next version. */
  async startNewVersion(record: BoardRecord): Promise<void> {
    const remote = this.env.remote();
    const { id } = record;
    const saver = this.savers.get(id) ?? (isUnsaved(record) ? await this.saverFor(record) : null);
    await saver?.flush();
    if (saver?.pending) throw new Error("The board isn't saved yet");
    let version: number;
    try {
      version = await remote.startNewVersion(id);
    } catch (error) {
      // It may have worked, with only the answer lost. Trying again would keep it twice.
      const online = await remote.get(id);
      if (!online || online.details.version !== versionOf(record) + 1) throw error;
      version = online.details.version;
    }
    saver?.describe({ ...(saver.record.details ?? NEW_BOARD_DETAILS), version });
  }

  /** Makes a separate board out of an earlier version. Returns the new board's id. */
  async copyVersion({ id: from, ownerId }: BoardRecord, version: BoardVersion): Promise<string> {
    if (!ownerId) throw new Error("Only saved boards have versions");
    const remote = this.env.remote();
    const id = crypto.randomUUID();
    try {
      await Promise.all(
        uploadsIn(version.board).map((file) => remote.copyPhoto(ownerId, from, id, file)),
      );
    } catch (error) {
      await remote.remove(id, ownerId).catch(() => undefined);
      throw error;
    }
    const suffix = ` (from v${version.number})`;
    const record: BoardRecord = {
      id,
      ownerId,
      name: version.name.slice(0, MAX_NAME_LENGTH - suffix.length) + suffix,
      board: version.board,
      revision: 0,
      savedBy: null,
      dirty: true,
      pristine: false,
      updatedAt: new Date().toISOString(),
      notes: version.notes,
      unsavedNotes: Object.keys(version.notes),
    };
    await (await this.env.local()).putBoard(record);
    await this.saverFor(record);
    return id;
  }

  async remove(record: BoardRecord): Promise<void> {
    const local = await this.env.local();
    const saver = this.savers.get(record.id);
    await saver?.stop();
    try {
      if (record.ownerId) await this.env.remote().remove(record.id, record.ownerId);
    } catch (error) {
      saver?.resume();
      throw error;
    }
    this.savers.delete(record.id);
    await local.removeBoard(record.id);
  }

  /** Before signing out: finishes saving, then clears that person's boards off this device. */
  async signOut(userId: string): Promise<void> {
    const local = await this.env.local();
    const mine = [...this.savers.values()].filter((saver) => saver.record.ownerId === userId);
    await withTimeout(Promise.all(mine.map((saver) => saver.flush())), ONLINE_CHECK_MS).catch(
      () => undefined,
    );
    for (const saver of mine) {
      void saver.stop();
      this.savers.delete(saver.record.id);
    }
    // Anything that couldn't be saved stays, and only shows for the same person.
    for (const record of await local.listBoards())
      if (record.ownerId === userId && !isUnsaved(record)) await local.removeBoard(record.id);
  }

  async addPhoto(boardId: string, file: string, blob: Blob): Promise<void> {
    const local = await this.env.local();
    await local.putPhoto({ key: `${boardId}/${file}`, boardId, file, blob, uploaded: false });
  }

  /** Tries again straight away once the connection is back. */
  retryAll() {
    for (const saver of this.savers.values()) if (saver.pending) void saver.flush();
  }

  /** A message for the next time this board opens. Reading it clears it. */
  takeNotice(id: string): string | undefined {
    const notice = this.notices.get(id);
    this.notices.delete(id);
    return notice;
  }

  private async saverFor(record: BoardRecord): Promise<BoardSaver> {
    const local = await this.env.local();
    const running = this.savers.get(record.id);
    if (running) return running;
    const saver: BoardSaver = new BoardSaver({
      record,
      local,
      remote: this.env.remote(),
      device: this.env.device,
      onEvent: (changed) => this.env.onEvent?.(changed),
      onMoved: (from, to) => {
        this.savers.delete(from);
        this.savers.set(to, saver);
        this.notices.set(
          to,
          "This board also changed on another device, so this version is now its own copy.",
        );
      },
    });
    this.savers.set(record.id, saver);
    return saver;
  }
}

const newestFirst = (records: BoardRecord[]) =>
  records.sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt));

let shared: BoardLibrary | undefined;

export const previewKeeper = new PreviewKeeper(boardLibrary);

export function boardLibrary(): BoardLibrary {
  if (!shared) {
    const library = new BoardLibrary({
      local: openLocalStore,
      remote: remoteStore,
      device: deviceId(),
      onEvent: (saver) => previewKeeper.notice(saver),
    });
    window.addEventListener("online", () => library.retryAll());
    shared = library;
  }
  return shared;
}
