// Keeps boards and photos in the browser's own database (IndexedDB), so work survives a
// reload, a lost connection or signing in. Falls back to memory where that is blocked.
import type { BoardRecord, LocalPhoto, LocalStore } from "./types";

const DATABASE = "out-loud";
const BOARDS = "boards";
const PHOTOS = "photos";

export function createMemoryStore(): LocalStore {
  const boards = new Map<string, BoardRecord>();
  const photos = new Map<string, LocalPhoto>();
  return {
    getBoard: async (id) => boards.get(id),
    putBoard: async (record) => void boards.set(record.id, record),
    listBoards: async () => [...boards.values()],
    removeBoard: async (id) => {
      boards.delete(id);
      for (const photo of [...photos.values()]) if (photo.boardId === id) photos.delete(photo.key);
    },
    getPhoto: async (boardId, file) => photos.get(`${boardId}/${file}`),
    putPhoto: async (photo) => void photos.set(photo.key, photo),
  };
}

function done<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function finished(transaction: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error);
    transaction.onabort = () => reject(transaction.error);
  });
}

/**
 * How a photo is stored here. Safari can lose a file kept in its database when that file
 * is read and saved again, and refuses files in private windows, so photos are kept as
 * plain bytes. Photos kept before this have a `blob` instead.
 */
export type StoredPhoto = Omit<LocalPhoto, "blob"> &
  ({ bytes: ArrayBuffer; mime: string } | { blob: Blob });

export async function toStored({ blob, ...photo }: LocalPhoto): Promise<StoredPhoto> {
  return { ...photo, bytes: await blob.arrayBuffer(), mime: blob.type };
}

/** Gives back the photo, or nothing when Safari has lost the file. */
export async function fromStored(stored: StoredPhoto): Promise<LocalPhoto | undefined> {
  if ("bytes" in stored) {
    const { bytes, mime, ...photo } = stored;
    return { ...photo, blob: new Blob([bytes], { type: mime }) };
  }
  try {
    const bytes = await stored.blob.arrayBuffer();
    return { ...stored, blob: new Blob([bytes], { type: stored.blob.type }) };
  } catch (error) {
    console.warn("A photo kept on this device can't be read anymore", error);
    return undefined;
  }
}

function openDatabase(): Promise<IDBDatabase> {
  const request = indexedDB.open(DATABASE, 1);
  request.onupgradeneeded = () => {
    request.result.createObjectStore(BOARDS, { keyPath: "id" });
    request.result
      .createObjectStore(PHOTOS, { keyPath: "key" })
      .createIndex("boardId", "boardId", { unique: false });
  };
  return done(request);
}

function createDatabaseStore(database: IDBDatabase): LocalStore {
  const read = (store: string) => database.transaction(store).objectStore(store);
  const put = (store: string, value: unknown) => {
    const transaction = database.transaction(store, "readwrite");
    transaction.objectStore(store).put(value);
    return finished(transaction);
  };
  return {
    getBoard: (id) => done(read(BOARDS).get(id)),
    putBoard: (record) => put(BOARDS, record),
    listBoards: () => done(read(BOARDS).getAll()),
    removeBoard: async (id) => {
      const transaction = database.transaction([BOARDS, PHOTOS], "readwrite");
      transaction.objectStore(BOARDS).delete(id);
      const photos = transaction.objectStore(PHOTOS);
      const keys = photos.index("boardId").getAllKeys(id);
      keys.onsuccess = () => keys.result.forEach((key) => photos.delete(key));
      await finished(transaction);
    },
    getPhoto: async (boardId, file) => {
      const stored: StoredPhoto | undefined = await done(read(PHOTOS).get(`${boardId}/${file}`));
      return stored && fromStored(stored);
    },
    putPhoto: async (photo) => put(PHOTOS, await toStored(photo)),
  };
}

const isFull = (error: unknown) =>
  error instanceof DOMException && error.name === "QuotaExceededError";

/**
 * Browsers can close their database while the page is open, for example to clear up
 * space. Each step is then tried once more on a fresh connection. If that doesn't work
 * either, this visit carries on in memory, so boards still open and still save online.
 */
export function createSteadyStore(open: () => Promise<LocalStore>): LocalStore {
  let opened: Promise<LocalStore> | undefined;
  let memory: LocalStore | undefined;

  const attempt = async <T>(work: (store: LocalStore) => Promise<T>): Promise<T> => {
    const used = (opened ??= open());
    try {
      return await work(await used);
    } catch (error) {
      if (opened === used) opened = undefined;
      throw error;
    }
  };

  const run = async <T>(work: (store: LocalStore) => Promise<T>): Promise<T> => {
    if (memory) return work(memory);
    try {
      return await attempt(work);
    } catch (first) {
      if (isFull(first)) throw first;
      console.warn("Opening this device's storage again", first);
    }
    try {
      return await attempt(work);
    } catch (error) {
      if (isFull(error)) throw error;
      console.warn("This device's storage can't be used, so this visit goes without it", error);
      memory ??= createMemoryStore();
      return work(memory);
    }
  };

  return {
    getBoard: (id) => run((store) => store.getBoard(id)),
    putBoard: (record) => run((store) => store.putBoard(record)),
    listBoards: () => run((store) => store.listBoards()),
    removeBoard: (id) => run((store) => store.removeBoard(id)),
    getPhoto: (boardId, file) => run((store) => store.getPhoto(boardId, file)),
    putPhoto: (photo) => run((store) => store.putPhoto(photo)),
  };
}

let shared: LocalStore | undefined;

export async function openLocalStore(): Promise<LocalStore> {
  shared ??= createSteadyStore(async () => createDatabaseStore(await openDatabase()));
  return shared;
}

const DEVICE_KEY = "out-loud-device";
let memoryDevice: string | undefined;

/** A random label for this browser, used to tell our own saves from another device's. */
export function deviceId(): string {
  try {
    const known = localStorage.getItem(DEVICE_KEY);
    if (known) return known;
    const created = crypto.randomUUID();
    localStorage.setItem(DEVICE_KEY, created);
    return created;
  } catch {
    memoryDevice ??= crypto.randomUUID();
    return memoryDevice;
  }
}
