import { createHash } from "node:crypto";

import { Blob as FullBlob } from "node:buffer";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { addElement, createPhoto, setBackground } from "@/lib/board/board";
import { hasWords, noteBox, type Notes } from "@/lib/board/notes";
import { fromContent, toContent, uploadRef } from "@/lib/boards/content";
import { BoardLibrary } from "@/lib/boards/library";
import {
  createMemoryStore,
  createSteadyStore,
  fromStored,
  toStored,
} from "@/lib/boards/local-store";
import { PhotoUrls } from "@/lib/boards/photo-urls";
import type { Board } from "@/lib/board/types";
import { previewName } from "@/lib/boards/preview";
import { PreviewKeeper, type DrawPreview } from "@/lib/boards/preview-keeper";
import type { BoardSaver } from "@/lib/boards/saver";
import {
  NEW_BOARD_DETAILS,
  type LocalStore,
  type RemoteBoard,
  type RemoteStore,
} from "@/lib/boards/types";
import { numberedName, type BoardVersion } from "@/lib/boards/versions";

const ANA = "ana";
const EVA = "eva";

/** Stands in for the online database, with the same rules: one owner, one revision at a time. */
function createServer() {
  const rows = new Map<string, RemoteBoard>();
  const files = new Set<string>();
  const server = {
    rows,
    files,
    notes: new Map<string, Notes>(),
    versions: new Map<string, BoardVersion[]>(),
    offline: false,
    loseNextAnswer: false,
  };
  const versionsOf = (boardId: string) => server.versions.get(boardId) ?? [];
  const answer = <T>(value: T): T => {
    if (server.loseNextAnswer) {
      server.loseNextAnswer = false;
      throw new Error("connection lost");
    }
    return value;
  };
  const reach = () => {
    if (server.offline) throw new Error("offline");
  };
  const as = (userId: string): RemoteStore => {
    const mine = (id: string) => {
      const row = rows.get(id);
      return row?.ownerId === userId ? row : undefined;
    };
    const write = (row: RemoteBoard, content: Partial<RemoteBoard>) => {
      const next = { ...row, ...content, revision: row.revision + 1 };
      rows.set(row.id, next);
      return answer(next.revision);
    };
    return {
      list: async () => (reach(), [...rows.values()].filter((row) => row.ownerId === userId)),
      get: async (id) => (reach(), mine(id) ?? null),
      insert: async (id, ownerId, content) => {
        reach();
        if (rows.has(id)) return null;
        const updatedAt = new Date().toISOString();
        rows.set(id, {
          id,
          ownerId,
          ...content,
          revision: 1,
          updatedAt,
          details: NEW_BOARD_DETAILS,
        });
        return answer(1);
      },
      update: async (id, revision, content) => {
        reach();
        const row = mine(id);
        return row?.revision === revision ? write(row, content) : null;
      },
      rename: async (id, name) => {
        reach();
        const row = mine(id);
        return row ? write(row, { name }) : null;
      },
      remove: async (id) => {
        reach();
        if (!mine(id)) return;
        rows.delete(id);
        server.notes.delete(id);
        server.versions.delete(id);
      },
      versions: async (boardId) => (reach(), mine(boardId) ? versionsOf(boardId) : []),
      startNewVersion: async (boardId) => {
        reach();
        const row = mine(boardId);
        if (!row) throw new Error("Board not found");
        const { version: number } = row.details;
        const kept: BoardVersion = {
          id: `${boardId}-${number}`,
          number,
          name: row.name,
          board: row.board,
          notes: { ...server.notes.get(boardId) },
          keptAt: new Date().toISOString(),
        };
        server.versions.set(boardId, [...versionsOf(boardId), kept]);
        rows.set(boardId, { ...row, details: { ...row.details, version: number + 1 } });
        return answer(number + 1);
      },
      removeVersion: async (id) => {
        reach();
        for (const [boardId, kept] of server.versions)
          server.versions.set(
            boardId,
            kept.filter((version) => version.id !== id),
          );
      },
      uploadPhoto: async (ownerId, boardId, file) => {
        reach();
        files.add(`${ownerId}/${boardId}/${file}`);
      },
      removeFile: async (ownerId, boardId, file) => {
        reach();
        files.delete(`${ownerId}/${boardId}/${file}`);
      },
      setSharing: async (id, patch, revision) => {
        reach();
        const row = mine(id);
        if (!row || (revision !== undefined && row.revision !== revision)) return null;
        const details = { ...row.details, ...patch };
        return { details, revision: write(row, { details }) };
      },
      takedowns: async () => [],
      askForAnotherLook: async () => undefined,
      sharingOff: async () => false,
      notes: async (boardId) => {
        reach();
        const row = mine(boardId);
        return row ? { ...server.notes.get(boardId) } : {};
      },
      saveNote: async (ownerId, boardId, photoId, note) => {
        reach();
        if (!mine(boardId)) throw new Error("row-level security");
        const { [photoId]: _old, ...others } = server.notes.get(boardId) ?? {};
        server.notes.set(boardId, hasWords(note) ? { ...others, [photoId]: note } : others);
      },
      copyPhoto: async (ownerId, from, to, file) => {
        reach();
        if (!files.has(`${ownerId}/${from}/${file}`)) throw new Error("no such file");
        files.add(`${ownerId}/${to}/${file}`);
      },
      photoUrl: async (ownerId, boardId, file) => `https://files/${ownerId}/${boardId}/${file}`,
    };
  };
  return Object.assign(server, { as });
}

type Server = ReturnType<typeof createServer>;

function createDevice(server: Server, name: string, userId = ANA, local = createMemoryStore()) {
  const remote = server.as(userId);
  const library = new BoardLibrary({
    local: async () => local,
    remote: () => remote,
    device: name,
  });
  return { library, local };
}

async function openOn(library: BoardLibrary, id: string, userId: string | null) {
  const result = await library.open(id, userId);
  if (result.state !== "open") throw new Error(`expected an open board, got ${result.state}`);
  return result.saver;
}

const paint = (saver: BoardSaver, color: string) =>
  saver.change(setBackground(saver.record.board, color));

const addPhotoTo = async (library: BoardLibrary, saver: BoardSaver, file: string) => {
  await library.addPhoto(saver.record.id, file, new Blob(["photo"]));
  saver.change(addElement(saver.record.board, createPhoto(file, uploadRef(file), 100, 100)));
};

describe("Saving boards", () => {
  let server: Server;
  let laptop: { library: BoardLibrary; local: LocalStore };

  beforeEach(() => {
    server = createServer();
    laptop = createDevice(server, "laptop");
    vi.spyOn(console, "warn").mockImplementation(() => {});
  });
  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  async function savedBoard(color = "#one") {
    const id = await laptop.library.create(ANA);
    const saver = await openOn(laptop.library, id, ANA);
    paint(saver, color);
    await saver.flush();
    return { id, saver };
  }

  it("saves a change by itself a moment later", async () => {
    vi.useFakeTimers();
    const id = await laptop.library.create(ANA);
    const saver = await openOn(laptop.library, id, ANA);
    paint(saver, "#one");
    expect(saver.status).toBe("saving");
    await vi.advanceTimersByTimeAsync(1000);
    expect(saver.status).toBe("saved");
    expect(server.rows.get(id)?.board.background).toBe("#one");
  });

  it("doesn't list or save a new board until something changes", async () => {
    const id = await laptop.library.create(ANA);
    await (await openOn(laptop.library, id, ANA)).flush();
    expect(server.rows.size).toBe(0);
    expect((await laptop.library.list(ANA)).boards).toEqual([]);
  });

  it("keeps a board made while signed out, and saves it with its photos after signing in", async () => {
    const id = await laptop.library.create(null);
    const saver = await openOn(laptop.library, id, null);
    await addPhotoTo(laptop.library, saver, "sea.jpg");
    await saver.flush();
    expect(saver.status).toBe("device");
    expect(server.rows.size).toBe(0);

    // Signing in with Google reloads the page, so only what's on the device is left.
    const reloaded = createDevice(server, "laptop", ANA, laptop.local);
    const after = await openOn(reloaded.library, id, ANA);
    await after.flush();
    expect(after.status).toBe("saved");
    expect(server.rows.get(id)?.ownerId).toBe(ANA);
    expect(server.rows.get(id)?.board.elements).toHaveLength(2);
    expect([...server.files]).toEqual([`${ANA}/${id}/sea.jpg`]);
  });

  it("keeps changes on the device while offline and saves them later", async () => {
    const { id, saver } = await savedBoard();
    server.offline = true;
    paint(saver, "#two");
    await saver.flush();
    expect(saver.status).toBe("waiting");
    expect((await laptop.local.getBoard(id))?.board.background).toBe("#two");
    const list = await laptop.library.list(ANA);
    expect(list.online).toBe(false);
    expect(list.boards[0]?.board.background).toBe("#two");

    server.offline = false;
    await saver.flush();
    expect(saver.status).toBe("saved");
    expect(server.rows.get(id)?.board.background).toBe("#two");
  });

  it.each(["first", "later"])(
    "doesn't make a copy when the answer to a %s save is lost",
    async (which) => {
      const id = await laptop.library.create(ANA);
      const saver = await openOn(laptop.library, id, ANA);
      if (which === "later") {
        paint(saver, "#zero");
        await saver.flush();
      }
      server.loseNextAnswer = true;
      paint(saver, "#one");
      await saver.flush();
      paint(saver, "#two");
      await saver.flush();
      expect([...server.rows.keys()]).toEqual([id]);
      expect(server.rows.get(id)?.board.background).toBe("#two");
    },
  );

  it("keeps both versions when two devices change the same board", async () => {
    const { id, saver } = await savedBoard();
    await addPhotoTo(laptop.library, saver, "sea.jpg");
    await saver.flush();

    const phone = createDevice(server, "phone");
    const onPhone = await openOn(phone.library, id, ANA);
    paint(saver, "#laptop");
    await saver.flush();
    const moved = vi.fn();
    onPhone.subscribe(moved);
    paint(onPhone, "#phone");
    await onPhone.flush();

    const copy = onPhone.record.id;
    expect(copy).not.toBe(id);
    expect(moved).toHaveBeenCalledWith({ type: "moved", from: id, to: copy });
    expect(server.rows.get(id)?.board.background).toBe("#laptop");
    expect(server.rows.get(copy)?.board.background).toBe("#phone");
    expect(server.rows.get(copy)?.name).toBe("Vision board (copy)");
    expect(server.files.has(`${ANA}/${copy}/sea.jpg`)).toBe(true);
    expect(phone.library.takeNotice(copy)).toBeTruthy();
  });

  it("picks up another device's changes when nothing here is unsaved", async () => {
    const { id, saver } = await savedBoard();
    const phone = createDevice(server, "phone");
    const onPhone = await openOn(phone.library, id, ANA);
    paint(onPhone, "#phone");
    await onPhone.flush();
    expect(await laptop.library.refresh(saver)).toBe(true);
    paint(saver, "#laptop");
    await saver.flush();
    expect(server.rows.size).toBe(1);
  });

  it("keeps a new name when an open board is changed afterwards", async () => {
    const { id } = await savedBoard();
    const phone = createDevice(server, "phone");
    const onPhone = await openOn(phone.library, id, ANA);
    const [listed] = (await laptop.library.list(ANA)).boards;
    if (!listed) throw new Error("the board should be listed");
    await laptop.library.rename(listed, "By the sea");
    paint(onPhone, "#phone");
    await onPhone.flush();
    expect(server.rows.size).toBe(1);
    expect(server.rows.get(id)).toMatchObject({ name: "By the sea" });
  });

  it("renames and deletes a board that is only on this device", async () => {
    const id = await laptop.library.create(null);
    const saver = await openOn(laptop.library, id, null);
    paint(saver, "#one");
    await laptop.library.rename(saver.record, "Home");
    expect((await laptop.library.list(null)).boards[0]?.name).toBe("Home");
    await laptop.library.remove(saver.record);
    expect((await laptop.library.list(null)).boards).toEqual([]);
  });

  it("deletes a board for good, even with a save still waiting", async () => {
    const { id, saver } = await savedBoard();
    paint(saver, "#two");
    await laptop.library.remove(saver.record);
    await saver.flush();
    expect(server.rows.has(id)).toBe(false);
    expect(await laptop.local.getBoard(id)).toBeUndefined();
  });

  it("never opens or lists someone else's board, even on a shared computer", async () => {
    const { id } = await savedBoard();
    const shared = createDevice(server, "laptop", EVA, laptop.local);
    expect((await shared.library.open(id, EVA)).state).toBe("missing");
    expect((await shared.library.open(id, null)).state).toBe("signed-out");
    expect((await shared.library.list(EVA)).boards).toEqual([]);
    expect((await shared.library.list(null)).boards).toEqual([]);
  });

  it("clears saved boards off the device when signing out, and keeps unsaved work", async () => {
    const { id } = await savedBoard();
    const second = await savedBoard("#other");
    server.offline = true;
    paint(second.saver, "#unsaved");
    await laptop.library.signOut(ANA);
    expect(await laptop.local.getBoard(id)).toBeUndefined();
    expect((await laptop.local.getBoard(second.id))?.dirty).toBe(true);
  });

  it("renames an open board and keeps saving to it", async () => {
    const { id, saver } = await savedBoard();
    saver.subscribe(() => undefined);
    paint(saver, "#two");
    await laptop.library.rename(saver.record, "By the sea");
    expect(saver.record.name).toBe("By the sea");
    paint(saver, "#three");
    await saver.flush();
    expect(server.rows.get(id)).toMatchObject({
      name: "By the sea",
      board: { background: "#three" },
    });
    expect(server.rows.size).toBe(1);
  });

  it("keeps saving an open board when deleting it didn't work", async () => {
    const { id, saver } = await savedBoard();
    server.offline = true;
    await expect(laptop.library.remove(saver.record)).rejects.toThrow();
    server.offline = false;
    paint(saver, "#two");
    await saver.flush();
    expect(server.rows.get(id)?.board.background).toBe("#two");
    await laptop.library.remove(saver.record);
    expect(server.rows.has(id)).toBe(false);
    paint(saver, "#three");
    await saver.flush();
    expect(server.rows.has(id)).toBe(false);
    expect(await laptop.local.getBoard(id)).toBeUndefined();
  });
});

describe("Storage on this device", () => {
  const closed = () => Promise.reject(new DOMException("closing", "InvalidStateError"));
  const broken = (): LocalStore => ({
    getBoard: closed,
    putBoard: closed,
    listBoards: closed,
    removeBoard: closed,
    getPhoto: closed,
    putPhoto: closed,
  });
  beforeEach(() => void vi.spyOn(console, "warn").mockImplementation(() => {}));
  afterEach(() => void vi.restoreAllMocks());

  it("is opened again when the browser has closed it", async () => {
    const local = createMemoryStore();
    const open = vi.fn(async () => local).mockResolvedValueOnce(broken());
    const steady = createSteadyStore(open);
    expect(await steady.listBoards()).toEqual([]);
    await steady.listBoards();
    expect(open).toHaveBeenCalledTimes(2);
  });

  it("isn't needed to see and save boards that are online", async () => {
    const server = createServer();
    const steady = createSteadyStore(async () => broken());
    const { library } = createDevice(server, "laptop", ANA, steady);
    const id = await library.create(ANA);
    const saver = await openOn(library, id, ANA);
    await addPhotoTo(library, saver, "a.jpg");
    await saver.flush();
    expect(saver.status).toBe("saved");
    expect((await library.list(ANA)).boards.map((board) => board.id)).toEqual([id]);
  });

  it("says so when it is full, instead of quietly going without", async () => {
    const full = () => Promise.reject(new DOMException("full", "QuotaExceededError"));
    const steady = createSteadyStore(async () => ({ ...createMemoryStore(), putPhoto: full }));
    const photo = { key: "b/a", boardId: "b", file: "a", blob: new Blob(["x"]), uploaded: false };
    await expect(steady.putPhoto(photo)).rejects.toThrow("full");
  });
});

describe("Photos kept on this device", () => {
  // The test page's own Blob can't be read.
  beforeEach(() => void vi.stubGlobal("Blob", FullBlob));
  afterEach(() => void vi.unstubAllGlobals());

  const kept = { key: "b/a.jpg", boardId: "b", file: "a.jpg", uploaded: false };
  const lost = () => {
    const blob = new Blob(["photo"], { type: "image/jpeg" });
    blob.arrayBuffer = () => Promise.reject(new Error("The object can not be found here."));
    return blob;
  };

  it("are stored as plain bytes, because Safari can lose files", async () => {
    const blob = new Blob(["photo"], { type: "image/jpeg" });
    const stored = await toStored({ ...kept, blob });
    expect(stored).not.toHaveProperty("blob");
    const back = await fromStored(stored);
    expect(back?.blob.type).toBe("image/jpeg");
    expect(await back?.blob.text()).toBe("photo");
    expect(back?.uploaded).toBe(false);
  });

  it("still open when they were stored the old way, unless the file is lost", async () => {
    const blob = new Blob(["photo"], { type: "image/jpeg" });
    expect(await (await fromStored({ ...kept, blob }))?.blob.text()).toBe("photo");
    expect(await fromStored({ ...kept, blob: lost() })).toBeUndefined();
  });

  it("come from online when the copy here doesn't show", async () => {
    const local = createMemoryStore();
    await local.putPhoto({ ...kept, blob: new Blob(["photo"]) });
    const photoUrl = vi.fn(async () => "https://online/a.jpg");
    const remote = { photoUrl } as unknown as RemoteStore;
    const urls = new PhotoUrls(
      "b",
      ANA,
      async () => local,
      () => remote,
    );
    vi.stubGlobal("URL", { createObjectURL: () => "blob:here", revokeObjectURL: () => undefined });
    expect(await urls.get("a.jpg")).toBe("blob:here");
    urls.forget("a.jpg");
    expect(await urls.get("a.jpg")).toBe("https://online/a.jpg");
  });
});

describe("Sharing a board", () => {
  let server: Server;
  let laptop: ReturnType<typeof createDevice>;

  beforeEach(() => {
    server = createServer();
    laptop = createDevice(server, "laptop");
    vi.spyOn(console, "warn").mockImplementation(() => {});
  });
  afterEach(() => void vi.restoreAllMocks());

  async function newBoard() {
    const id = await laptop.library.create(ANA);
    const saver = await openOn(laptop.library, id, ANA);
    paint(saver, "#one");
    return saver;
  }

  it("saves the board first, and keeps saving afterwards", async () => {
    const saver = await newBoard();
    await laptop.library.share(saver, { linkOn: true });
    const { id } = saver.record;
    expect(server.rows.get(id)).toMatchObject({ details: { linkOn: true }, revision: 2 });
    expect(saver.record.details?.linkOn).toBe(true);
    paint(saver, "#two");
    await saver.flush();
    expect(server.rows.get(id)?.board.background).toBe("#two");
    expect(server.rows.size).toBe(1);
  });

  it("doesn't turn work on another device into a copy", async () => {
    const saver = await newBoard();
    await saver.flush();
    const phone = createDevice(server, "phone");
    const onPhone = await openOn(phone.library, saver.record.id, ANA);
    await laptop.library.share(saver, { isPublic: true });
    paint(onPhone, "#phone");
    await onPhone.flush();
    expect(server.rows.size).toBe(1);
    expect(server.rows.get(saver.record.id)).toMatchObject({
      board: { background: "#phone" },
      details: { isPublic: true },
    });
  });

  it("isn't shared while the board can't be saved", async () => {
    const saver = await newBoard();
    server.offline = true;
    await expect(laptop.library.share(saver, { linkOn: true })).rejects.toThrow();
    expect(saver.record.details?.linkOn ?? false).toBe(false);
    await saver.stop();
  });

  it("replaces the old preview", async () => {
    const saver = await newBoard();
    await laptop.library.share(saver, { linkOn: true });
    await laptop.library.savePreview(saver, "preview-1.jpg", new Blob(["1"]));
    await laptop.library.savePreview(saver, "preview-2.jpg", new Blob(["2"]));
    expect(saver.record.details?.previewFile).toBe("preview-2.jpg");
    expect([...server.files]).toEqual([`${ANA}/${saver.record.id}/preview-2.jpg`]);
  });

  it("keeps the other picture when the board has changed elsewhere", async () => {
    const saver = await newBoard();
    await laptop.library.share(saver, { isPublic: true });
    const { id } = saver.record;
    const phone = createDevice(server, "phone");
    const other = await openOn(phone.library, id, ANA);
    other.change({ background: "#newer", elements: [] });
    await phone.library.savePreview(other, "preview-newer.jpg", new Blob(["n"]));

    const late = laptop.library.savePreview(saver, "preview-older.jpg", new Blob(["o"]));
    await expect(late).rejects.toThrow("changed elsewhere");
    expect(server.rows.get(id)?.details.previewFile).toBe("preview-newer.jpg");
    expect(server.files).toContain(`${ANA}/${id}/preview-newer.jpg`);
  });

  it("names a preview after the contents, whatever order they are stored in", async () => {
    const photo = createPhoto("p", uploadRef("sea.jpg"), 100, 80);
    const shuffled = Object.fromEntries(Object.entries(photo).reverse()) as typeof photo;
    const name = await previewName({ background: "#one", elements: [photo] });
    expect(name).toMatch(/^preview-[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}\.jpg$/);
    expect(await previewName({ elements: [shuffled], background: "#one" })).toBe(name);
    expect(await previewName({ background: "#two", elements: [photo] })).not.toBe(name);
  });
});

describe("Keeping previews of shared boards up to date", () => {
  const PAUSE = 4000;
  const later = (ms: number) => vi.advanceTimersByTimeAsync(ms);
  let server: Server;
  let library: BoardLibrary;
  let keeper: PreviewKeeper;
  let drawn: Board[];
  let draw: DrawPreview;
  let stop: () => void;

  const visit = () => {
    const local = createMemoryStore();
    const remote = server.as(ANA);
    keeper = new PreviewKeeper(() => library);
    library = new BoardLibrary({
      local: async () => local,
      remote: () => remote,
      device: "laptop",
      onEvent: (saver) => keeper.notice(saver),
    });
    stop = keeper.start({
      userId: ANA,
      draw: (...job) => draw(...job),
      onUpdated: () => undefined,
    });
  };
  const upToDate = async (id: string) => {
    const row = server.rows.get(id)!;
    return row.details.previewFile === (await previewName(row.board));
  };
  /** A board open in the editor, public unless told otherwise. */
  async function editing(isPublic = true) {
    const saver = await openOn(library, await library.create(ANA), ANA);
    const close = saver.subscribe(() => undefined);
    saver.change({ background: "#first", elements: [] });
    await later(PAUSE);
    if (isPublic) await library.share(saver, { isPublic });
    await later(PAUSE + 100);
    return { saver, close, id: saver.record.id };
  }

  beforeEach(() => {
    vi.useFakeTimers();
    // The browser's own way takes real time, which doesn't pass here.
    vi.spyOn(crypto.subtle, "digest").mockImplementation(async (_name, data) => {
      const bytes = new Uint8Array(data as ArrayBuffer);
      return Uint8Array.from(createHash("sha256").update(bytes).digest()).buffer;
    });
    vi.spyOn(console, "warn").mockImplementation(() => {});
    server = createServer();
    drawn = [];
    draw = async (_id, _owner, board) => {
      drawn.push(board);
      return new Blob(["picture"]);
    };
    visit();
  });
  afterEach(() => {
    stop();
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it("follows edits once the person pauses, without leaving the editor", async () => {
    const { saver, id } = await editing();
    expect(await upToDate(id)).toBe(true);
    drawn = [];
    for (const background of ["#a", "#b", "#c"]) {
      saver.change({ background, elements: [] });
      await later(1500);
    }
    expect(drawn).toEqual([]);
    await later(PAUSE);
    expect(drawn.map((board) => board.background)).toEqual(["#c"]);
    expect(await upToDate(id)).toBe(true);
  });

  it("doesn't wait for a pause once the board is closed", async () => {
    const { saver, close, id } = await editing();
    saver.change({ background: "#last", elements: [] });
    close();
    await library.release(saver).then(() => keeper.notice(saver));
    await later(100);
    expect(await upToDate(id)).toBe(true);
  });

  it("still arrives when the name is changed meanwhile", async () => {
    const { saver, id } = await editing();
    const quick = draw;
    draw = async (...job) => {
      const picture = await quick(...job);
      await server.as(ANA).setSharing(id, { makerName: "Ana" });
      return picture;
    };
    saver.change({ background: "#a", elements: [] });
    await later(PAUSE + 1000);
    expect(keeper.hasFailed(id)).toBe(false);
    expect(server.rows.get(id)?.details.makerName).toBe("Ana");
    expect(await upToDate(id)).toBe(true);
  });

  it("leaves private boards alone", async () => {
    const { saver, id } = await editing(false);
    saver.change({ background: "#secret", elements: [] });
    await later(60_000);
    expect(drawn).toEqual([]);
    expect(server.rows.get(id)?.details.previewFile).toBeNull();
  });

  it("catches up on the next visit when the tab was closed too soon", async () => {
    const { saver, id } = await editing();
    saver.change({ background: "#unseen", elements: [] });
    await later(1000);
    stop();
    expect(await upToDate(id)).toBe(false);
    visit();
    await later(100);
    expect(await upToDate(id)).toBe(true);
  });

  it("follows changes made while the picture was being drawn", async () => {
    const { saver, id } = await editing();
    const quick = draw;
    draw = async (...job) => {
      await new Promise((resolve) => setTimeout(resolve, 3000));
      return quick(...job);
    };
    saver.change({ background: "#a", elements: [] });
    await later(6000);
    saver.change({ background: "#b", elements: [] });
    await later(12_000);
    expect(await upToDate(id)).toBe(true);
  });

  it("tries again a few times after a failure, then waits to be asked", async () => {
    const { saver, id } = await editing();
    const working = draw;
    let tries = 0;
    draw = async () => {
      tries += 1;
      throw new Error("a photo didn't load");
    };
    saver.change({ background: "#hard", elements: [] });
    await later(PAUSE + 1000);
    expect(tries).toBe(1);
    expect(keeper.hasFailed(id)).toBe(true);
    await later(30 * 60_000);
    expect(tries).toBe(4);
    draw = working;
    keeper.check(saver);
    await later(100);
    expect(keeper.hasFailed(id)).toBe(false);
    expect(await upToDate(id)).toBe(true);
  });
});

describe("Notes on the back of photos", () => {
  let server: Server;
  let laptop: ReturnType<typeof createDevice>;
  const secret = { body: "Mom gets the good chair.", shown: false };

  beforeEach(() => {
    server = createServer();
    laptop = createDevice(server, "laptop");
    vi.spyOn(console, "warn").mockImplementation(() => {});
  });
  afterEach(() => void vi.restoreAllMocks());

  async function boardWithNote(owner: string | null = ANA) {
    const id = await laptop.library.create(owner);
    const saver = await openOn(laptop.library, id, owner);
    paint(saver, "#one");
    saver.writeNote("p", secret);
    await saver.flush();
    return { id, saver };
  }

  it("are saved apart from the board, never inside it", async () => {
    const { id, saver } = await boardWithNote();
    expect(server.notes.get(id)).toEqual({ p: secret });
    expect(JSON.stringify(server.rows.get(id))).not.toContain("good chair");
    expect(saver.status).toBe("saved");
    const phone = createDevice(server, "phone");
    expect((await openOn(phone.library, id, ANA)).record.notes).toEqual({ p: secret });
  });

  it("written before signing in come along", async () => {
    const { id, saver } = await boardWithNote(null);
    expect(server.notes.size).toBe(0);
    saver.claim(ANA);
    await saver.flush();
    expect(server.notes.get(id)).toEqual({ p: secret });
  });

  it("wait on the device while offline", async () => {
    const { id, saver } = await boardWithNote();
    server.offline = true;
    saver.writeNote("p", { ...secret, body: "Changed" });
    await saver.flush();
    expect(saver.status).toBe("waiting");
    await laptop.library.signOut(ANA);
    expect((await laptop.local.getBoard(id))?.notes?.["p"]?.body).toBe("Changed");
    server.offline = false;
    const again = createDevice(server, "laptop", ANA, laptop.local);
    await (await openOn(again.library, id, ANA)).flush();
    expect(server.notes.get(id)?.["p"]?.body).toBe("Changed");
  });

  it("written on another device show up here", async () => {
    const { id, saver } = await boardWithNote();
    const phone = createDevice(server, "phone");
    const there = await openOn(phone.library, id, ANA);
    there.writeNote("p", { ...secret, body: "From the phone" });
    await there.flush();
    expect(await laptop.library.refresh(saver)).toBe(false);
    expect(saver.record.notes?.["p"]?.body).toBe("From the phone");
  });

  it("are removed when emptied", async () => {
    const { id, saver } = await boardWithNote();
    saver.writeNote("p", { ...secret, body: " " });
    await saver.flush();
    expect(server.notes.get(id)).toEqual({});
  });

  it("come back with a board that was deleted elsewhere", async () => {
    const { id, saver } = await boardWithNote();
    server.rows.delete(id);
    server.notes.delete(id);
    saver.writeNote("q", { body: "Newer", shown: true });
    await saver.flush();
    expect(Object.keys(server.notes.get(id) ?? {}).sort()).toEqual(["p", "q"]);
  });

  it("grow small photos to a readable size, inside the board", () => {
    const stage = { width: 366, height: 457 };
    const small = noteBox({ x: 340, y: 440, w: 40, h: 20 }, stage);
    expect(small.w).toBe(350);
    expect(small.x + small.w).toBeLessThanOrEqual(358);
    expect(small.y + small.h).toBeLessThanOrEqual(449);
    const big = { x: 20, y: 30, w: 300, h: 240 };
    expect(noteBox(big, stage)).toEqual(big);
    expect(noteBox(big, stage, 2000).h).toBe(441);
  });
});

describe("Versions", () => {
  let server: Server;
  let laptop: ReturnType<typeof createDevice>;

  beforeEach(() => {
    server = createServer();
    laptop = createDevice(server, "laptop");
    vi.spyOn(console, "warn").mockImplementation(() => {});
  });
  afterEach(() => void vi.restoreAllMocks());

  async function saved() {
    const id = await laptop.library.create(ANA);
    const saver = await openOn(laptop.library, id, ANA);
    await addPhotoTo(laptop.library, saver, "a.jpg");
    paint(saver, "#one");
    saver.writeNote("p", { body: "Then", shown: false });
    return { id, saver };
  }

  it("keep the board exactly as it was, unsaved changes included", async () => {
    const { id, saver } = await saved();
    await laptop.library.startNewVersion(saver.record);
    expect(numberedName(saver.record)).toBe("Vision board v2");
    paint(saver, "#two");
    saver.writeNote("p", { body: "Now", shown: true });
    await saver.flush();
    const [first, ...others] = await laptop.library.versions(id);
    expect(others).toEqual([]);
    expect(first?.number).toBe(1);
    expect(first?.board.background).toBe("#one");
    expect(first?.notes["p"]?.body).toBe("Then");
    expect(server.rows.get(id)?.board.background).toBe("#two");
  });

  it("are not kept while changes can't be saved, nor twice when the answer is lost", async () => {
    const { id, saver } = await saved();
    server.offline = true;
    await expect(laptop.library.startNewVersion(saver.record)).rejects.toThrow();
    server.offline = false;
    await saver.flush();
    expect(await laptop.library.versions(id)).toEqual([]);
    server.loseNextAnswer = true;
    await laptop.library.startNewVersion(saver.record);
    expect(await laptop.library.versions(id)).toHaveLength(1);
    expect(saver.record.details?.version).toBe(2);
  });

  it("never reuse a number", async () => {
    const { id, saver } = await saved();
    await laptop.library.startNewVersion(saver.record);
    const [first] = await laptop.library.versions(id);
    if (first) await laptop.library.removeVersion(first);
    await laptop.library.startNewVersion(saver.record);
    expect((await laptop.library.versions(id)).map(({ number }) => number)).toEqual([2]);
    expect(numberedName(saver.record)).toBe("Vision board v3");
  });

  it("can become a separate, private board with its photos and notes", async () => {
    const { id, saver } = await saved();
    await laptop.library.startNewVersion(saver.record);
    await laptop.library.share(saver, { isPublic: true });
    const [first] = await laptop.library.versions(id);
    if (!first) throw new Error("no version");
    const copy = await openOn(
      laptop.library,
      await laptop.library.copyVersion(saver.record, first),
      ANA,
    );
    await copy.flush();
    const row = server.rows.get(copy.record.id);
    expect(row?.name).toBe("Vision board (from v1)");
    expect(row?.board).toEqual(first.board);
    expect(row?.details).toEqual(NEW_BOARD_DETAILS);
    expect(server.files.has(`${ANA}/${copy.record.id}/a.jpg`)).toBe(true);
    expect(server.notes.get(copy.record.id)?.["p"]?.body).toBe("Then");
  });
});

describe("Saved board contents", () => {
  it("comes back the same, including details from later versions of the app", () => {
    const photo = { ...createPhoto("p", uploadRef("sea.jpg"), 100, 80), backdrop: "soft" };
    const board = { background: "#one", elements: [photo] };
    const saved: unknown = JSON.parse(JSON.stringify(toContent(board, "laptop:1")));
    expect(fromContent(saved)).toEqual({ board, savedBy: "laptop:1" });
  });

  it("refuses something that isn't a board", () => {
    expect(fromContent(null)).toBeNull();
    expect(fromContent({ background: "#one" })).toBeNull();
  });
});
