import type { Note } from "@/lib/board/notes";
import type { Board } from "@/lib/board/types";

import { newStamp, stampedBy, uploadsIn } from "./content";
import {
  isUnsaved,
  MAX_NAME_LENGTH,
  NEW_BOARD_DETAILS,
  type BoardDetails,
  type BoardRecord,
  type LocalStore,
  type RemoteStore,
} from "./types";

/**
 * device: only on this device, because nobody is signed in.
 * saving: on its way. saved: safely online.
 * waiting: couldn't reach the server; kept on this device and tried again.
 */
export type SaveStatus = "device" | "saving" | "saved" | "waiting";

export type SaverEvent =
  | { type: "status"; status: SaveStatus }
  | { type: "changed" }
  | { type: "moved"; from: string; to: string };

type Options = {
  record: BoardRecord;
  local: LocalStore;
  remote: RemoteStore;
  device: string;
  onMoved?: (from: string, to: string) => void;
  /** Told about everything, without counting as someone watching the board. */
  onEvent?: (saver: BoardSaver) => void;
  delay?: number;
  retryDelay?: number;
};

const MAX_RETRY_DELAY = 60_000;

/**
 * Saves one board. Every change goes to this device straight away and online shortly
 * after. If another device changed the board in the meantime, neither version is
 * overwritten: this one carries on as a separate copy.
 */
export class BoardSaver {
  record: BoardRecord;
  status: SaveStatus;
  private options: Options & { delay: number; retryDelay: number };
  private listeners = new Set<(event: SaverEvent) => void>();
  private timer: ReturnType<typeof setTimeout> | undefined;
  private running: Promise<void> | null = null;
  private failures = 0;
  private stopped = false;
  private writes: Promise<void> = Promise.resolve();

  constructor(options: Options) {
    this.options = { delay: 800, retryDelay: 4000, ...options };
    this.record = options.record;
    this.status = !options.record.ownerId
      ? "device"
      : isUnsaved(options.record)
        ? "saving"
        : "saved";
    if (this.pending) this.schedule(0);
  }

  get pending() {
    return isUnsaved(this.record) && this.record.ownerId !== null && !this.stopped;
  }

  get watched() {
    return this.listeners.size > 0;
  }

  subscribe(listener: (event: SaverEvent) => void) {
    this.listeners.add(listener);
    return () => void this.listeners.delete(listener);
  }

  change(board: Board) {
    if (this.stopped || board === this.record.board) return;
    this.set({ board, dirty: true, pristine: false, updatedAt: new Date().toISOString() });
    if (this.record.ownerId) {
      if (this.status !== "waiting") this.setStatus("saving");
      this.schedule(this.options.delay);
    }
  }

  /** Keeps what is written on the back of a photo. It is saved apart from the board. */
  writeNote(photoId: string, note: Note) {
    if (this.stopped) return;
    const { notes, unsavedNotes = [] } = this.record;
    this.set({
      notes: { ...notes, [photoId]: note },
      unsavedNotes: [...new Set([...unsavedNotes, photoId])],
      // A note on a board that was never saved goes along with it.
      ...(this.record.revision === 0 && { dirty: true, pristine: false }),
    });
    this.emit({ type: "changed" });
    if (this.record.ownerId) {
      if (this.status !== "waiting") this.setStatus("saving");
      this.schedule(this.options.delay);
    }
  }

  /** Renames a board that isn't online yet; the name goes along with the first save. */
  rename(name: string) {
    if (this.stopped) return;
    this.set({ name, dirty: true, pristine: false });
    this.emit({ type: "changed" });
    if (this.record.ownerId) this.schedule(0);
  }

  /** Takes in a new name that is already online. */
  renamed(name: string, revision: number) {
    if (this.stopped) return;
    this.set({ name, ...(this.isLevelWith(revision) && { revision }) });
    this.emit({ type: "changed" });
  }

  /** Gives a board made while signed out to the person who has just signed in. */
  claim(ownerId: string) {
    if (this.stopped || this.record.ownerId) return;
    // A board nobody has touched yet still isn't worth saving.
    this.set({ ownerId, dirty: !this.record.pristine });
    this.setStatus(this.record.dirty ? "saving" : "saved");
    if (this.record.dirty) this.schedule(0);
  }

  /** Takes in a newer version from another device, if nothing here is unsaved. */
  replace(
    next: Pick<
      BoardRecord,
      "board" | "name" | "revision" | "savedBy" | "updatedAt" | "details" | "notes"
    >,
  ): boolean {
    if (this.stopped || isUnsaved(this.record) || this.running) return false;
    if (next.revision === this.record.revision) {
      // Notes and version numbers are kept apart from the board, so they can be newer
      // on their own.
      const { notes = {}, details = NEW_BOARD_DETAILS } = next;
      this.set({ notes, details });
      this.emit({ type: "changed" });
    }
    if (next.revision <= this.record.revision) return false;
    this.set(next);
    return true;
  }

  /** Takes in how the board is shared. Its contents, and anything unsaved, stay as they are. */
  describe(details: BoardDetails, revision?: number) {
    if (this.stopped) return;
    // Sharing counts as a change online, so this copy stays level with it.
    this.set({
      details,
      ...(revision !== undefined && this.isLevelWith(revision) && { revision }),
    });
    this.emit({ type: "changed" });
  }

  /** Whether `revision` came from here, with nothing else changed online or on its way. */
  private isLevelWith(revision: number) {
    return revision === this.record.revision + 1 && !this.record.dirty && !this.running;
  }

  /** Saves now instead of waiting. Resolves once this attempt has ended, saved or not. */
  async flush(): Promise<void> {
    clearTimeout(this.timer);
    this.timer = undefined;
    if (this.pending) {
      this.running ??= this.run().finally(() => {
        this.running = null;
      });
      await this.running;
    }
    await this.writes;
  }

  /** Stops for good, once the board is deleted or its owner has signed out. */
  async stop(): Promise<void> {
    this.stopped = true;
    clearTimeout(this.timer);
    await this.running;
    await this.writes;
  }

  /** Carries on after all, when deleting the board didn't work. */
  resume() {
    this.stopped = false;
    if (this.pending) this.schedule(0);
  }

  private emit(event: SaverEvent) {
    for (const listener of [...this.listeners]) listener(event);
    this.options.onEvent?.(this);
  }

  private setStatus(status: SaveStatus) {
    if (this.status === status) return;
    this.status = status;
    this.emit({ type: "status", status });
  }

  private set(patch: Partial<BoardRecord>) {
    this.record = { ...this.record, ...patch };
    const record = this.record;
    this.writes = this.writes
      .then(() => this.options.local.putBoard(record))
      .catch((error: unknown) => console.error("Could not keep the board on this device", error));
  }

  private schedule(delay: number) {
    clearTimeout(this.timer);
    this.timer = setTimeout(() => void this.flush(), delay);
  }

  private async run() {
    try {
      while (this.pending) await this.push();
      this.failures = 0;
      if (!this.stopped) this.setStatus("saved");
    } catch (error) {
      if (this.stopped) return;
      console.warn("The board isn't saved online yet", error);
      this.setStatus("waiting");
      const delay = Math.min(MAX_RETRY_DELAY, this.options.retryDelay * 2 ** this.failures);
      this.failures += 1;
      this.schedule(delay);
    }
  }

  private async push() {
    const { remote, device } = this.options;
    const sent = this.record;
    const { id, ownerId } = sent;
    if (!ownerId) return;
    if (!sent.dirty) return this.saveNotes(sent, ownerId);
    await this.uploadPhotos(sent, ownerId);
    const content = { name: sent.name, board: sent.board, savedBy: newStamp(device) };

    const revision =
      sent.revision === 0
        ? await remote.insert(id, ownerId, content)
        : await remote.update(id, sent.revision, content);
    if (revision !== null) {
      this.set({
        revision,
        savedBy: content.savedBy,
        dirty: this.record.board !== sent.board || this.record.name !== sent.name,
      });
      return;
    }

    const online = await remote.get(id);
    if (!online) {
      if (sent.revision === 0) throw new Error("This board can't be saved under its id");
      // Deleted elsewhere while it was being changed here. The newer work wins.
      await this.markForUpload(sent);
      this.set({ revision: 0, savedBy: null, ...this.allNotesUnsaved() });
      return;
    }
    // Either the board was only renamed since, or an earlier save from here did arrive
    // and just its answer was lost. Both mean there is no other work to protect.
    if (online.savedBy === sent.savedBy || stampedBy(online.savedBy, device)) {
      this.set({
        revision: online.revision,
        savedBy: online.savedBy,
        ...(sent.revision > 0 && { name: online.name }),
      });
      return;
    }
    await this.moveToCopy(sent, ownerId);
  }

  /** Only once the board itself is online, because notes belong to it. */
  private async saveNotes(sent: BoardRecord, ownerId: string) {
    const { remote } = this.options;
    for (const photoId of sent.unsavedNotes ?? []) {
      const note = sent.notes?.[photoId];
      try {
        if (note) await remote.saveNote(ownerId, sent.id, photoId, note);
      } catch (error) {
        // If the board was deleted elsewhere, saving it again brings the notes along.
        if (await remote.get(sent.id)) throw error;
        this.set({ dirty: true });
        return;
      }
      if (this.record.notes?.[photoId] === note)
        this.set({
          unsavedNotes: (this.record.unsavedNotes ?? []).filter((id) => id !== photoId),
        });
    }
  }

  private allNotesUnsaved(): Pick<BoardRecord, "unsavedNotes"> {
    return { unsavedNotes: Object.keys(this.record.notes ?? {}) };
  }

  private async uploadPhotos(record: BoardRecord, ownerId: string) {
    const { local, remote } = this.options;
    for (const file of uploadsIn(record.board)) {
      const photo = await local.getPhoto(record.id, file);
      if (!photo || photo.uploaded) continue;
      await remote.uploadPhoto(ownerId, record.id, file, photo.blob);
      await local.putPhoto({ ...photo, uploaded: true });
    }
  }

  private async markForUpload(record: BoardRecord) {
    const { local } = this.options;
    for (const file of uploadsIn(record.board)) {
      const photo = await local.getPhoto(record.id, file);
      if (photo) await local.putPhoto({ ...photo, uploaded: false });
    }
  }

  private async moveToCopy(record: BoardRecord, ownerId: string) {
    const { local, remote } = this.options;
    const from = record.id;
    const to = crypto.randomUUID();
    for (const file of uploadsIn(this.record.board)) {
      const photo = await local.getPhoto(from, file);
      if (photo)
        await local.putPhoto({ ...photo, key: `${to}/${file}`, boardId: to, uploaded: false });
      else await remote.copyPhoto(ownerId, from, to, file);
    }
    const suffix = " (copy)";
    const name = record.name.slice(0, MAX_NAME_LENGTH - suffix.length) + suffix;
    // The copy is a new, private board.
    this.set({
      id: to,
      name,
      revision: 0,
      savedBy: null,
      details: NEW_BOARD_DETAILS,
      ...this.allNotesUnsaved(),
    });
    await this.writes;
    await local.removeBoard(from);
    this.options.onMoved?.(from, to);
    this.emit({ type: "moved", from, to });
  }
}
