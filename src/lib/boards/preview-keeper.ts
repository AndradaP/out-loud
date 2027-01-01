// Keeps the pictures of shared boards in step with the boards. The Gallery and link
// previews show those pictures, so an old one also shows whatever was since taken off.
import type { Board } from "@/lib/board/types";

import type { BoardLibrary } from "./library";
import { previewName } from "./preview";
import type { BoardSaver } from "./saver";
import { withTimeout } from "./timeout";
import type { BoardRecord } from "./types";

export type DrawPreview = (boardId: string, ownerId: string, board: Board) => Promise<Blob>;

type Library = Pick<BoardLibrary, "list" | "open" | "release" | "savePreview">;
type Session = { userId: string; draw: DrawPreview; onUpdated: () => void };
type Options = { pause: number; retries: number[]; patience: number };

/** Null if the board isn't shared, or its picture is up to date. */
async function missingPreview({ ownerId, details, board }: BoardRecord): Promise<string | null> {
  if (!ownerId || !details || !(details.isPublic || details.linkOn)) return null;
  const file = await previewName(board);
  return file === details.previewFile ? null : file;
}

export class PreviewKeeper {
  private session: Session | null = null;
  private timers = new Map<string, ReturnType<typeof setTimeout>>();
  private queue: string[] = [];
  private working = false;
  private failures = new Map<string, number>();
  private listeners = new Set<() => void>();
  private options: Options;

  constructor(
    private library: () => Library,
    options: Partial<Options> = {},
  ) {
    this.options = { pause: 4000, retries: [5000, 30_000, 120_000], patience: 120_000, ...options };
  }

  /** Starts for one person, and catches up on anything missed on an earlier visit. */
  start(session: Session): () => void {
    this.session = session;
    void this.catchUp(session);
    return () => {
      if (this.session !== session) return;
      this.session = null;
      this.timers.forEach(clearTimeout);
      this.timers.clear();
      this.queue = [];
      this.failures.clear();
    };
  }

  private async catchUp(session: Session) {
    try {
      const { boards } = await this.library().list(session.userId);
      for (const board of boards)
        if (this.session === session && (await missingPreview(board))) this.add(board.id);
    } catch (error) {
      console.warn("Couldn't look for out-of-date previews", error);
    }
  }

  /** Call whenever something about a board changes, or its screen closes. */
  notice(saver: BoardSaver) {
    const { id } = saver.record;
    clearTimeout(this.timers.get(id));
    this.timers.delete(id);
    if (saver.status !== "saved") return;
    // While someone is still working on the board, this waits for a pause.
    this.later(id, saver.watched ? this.options.pause : 0, saver);
  }

  /** Looks again now, also after giving up. */
  check(saver: BoardSaver) {
    this.forgive(saver.record.id);
    this.later(saver.record.id, 0, saver);
  }

  /** Whether the last try to make this board's picture went wrong. */
  hasFailed = (id: string) => this.failures.has(id);

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => void this.listeners.delete(listener);
  };

  private later(id: string, delay: number, saver?: BoardSaver) {
    if (!this.session) return;
    clearTimeout(this.timers.get(id));
    this.timers.set(
      id,
      setTimeout(async () => {
        this.timers.delete(id);
        if (!saver || (await missingPreview(saver.record))) this.add(id);
      }, delay),
    );
  }

  private add(id: string) {
    if (!this.session) return;
    if (!this.queue.includes(id)) this.queue.push(id);
    void this.work();
  }

  private async work() {
    if (this.working) return;
    this.working = true;
    while (this.session && this.queue.length > 0) {
      const id = this.queue.shift()!;
      const { session } = this;
      try {
        const updated = await this.update(id, session);
        if (this.session !== session) continue;
        this.forgive(id);
        if (updated) session.onUpdated();
      } catch (error) {
        console.warn("The board's preview wasn't updated", error);
        if (this.session === session) this.failed(id);
      }
    }
    this.working = false;
  }

  private async update(id: string, { userId, draw }: Session): Promise<boolean> {
    const library = this.library();
    const opened = await library.open(id, userId);
    if (opened.state === "offline") throw new Error("The board can't be reached");
    if (opened.state !== "open") return false;
    const { saver } = opened;
    // Until this is done, anyone else who opens the board gets the same copy of it.
    const done = saver.subscribe(() => undefined);
    try {
      const { board } = saver.record;
      const file = await missingPreview(saver.record);
      if (!file) return false;
      const picture = await withTimeout(draw(id, userId, board), this.options.patience);
      await library.savePreview(saver, file, picture);
      return true;
    } finally {
      done();
      void library.release(saver);
    }
  }

  private failed(id: string) {
    const count = this.failures.get(id) ?? 0;
    this.failures.set(id, count + 1);
    this.listeners.forEach((listener) => listener());
    const delay = this.options.retries[count];
    if (delay !== undefined) this.later(id, delay);
  }

  private forgive(id: string) {
    if (this.failures.delete(id)) this.listeners.forEach((listener) => listener());
  }
}
