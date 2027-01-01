import type { Note, Notes } from "@/lib/board/notes";
import type { Board } from "@/lib/board/types";

import type { BoardVersion } from "./versions";

export const DEFAULT_BOARD_NAME = "Vision board";
export const MAX_NAME_LENGTH = 100;

/** How a board is shared, and where it came from. Set by the owner, apart from its contents. */
export type BoardDetails = {
  isPublic: boolean;
  /** Anyone with the link can open the board, even while it is private. */
  linkOn: boolean;
  /** Shown to others. Empty unless the owner typed one. */
  makerName: string | null;
  /** The picture used for link previews and the Gallery. */
  previewFile: string | null;
  copied: boolean;
  inspiredBy: string | null;
  version: number;
};

export type SharingPatch = Partial<
  Pick<BoardDetails, "isPublic" | "linkOn" | "makerName" | "previewFile">
>;

export const NEW_BOARD_DETAILS: BoardDetails = {
  isPublic: false,
  linkOn: false,
  makerName: null,
  previewFile: null,
  copied: false,
  inspiredBy: null,
  version: 1,
};

export const MAX_MAKER_NAME = 60;

/** A board together with everything needed to save it, as kept on this device. */
export type BoardRecord = {
  id: string;
  /** Null while the board was made without signing in and lives only on this device. */
  ownerId: string | null;
  name: string;
  board: Board;
  /** The last online version this copy is based on. 0 means it was never saved online. */
  revision: number;
  /** The stamp of that online version, see `newStamp`. */
  savedBy: string | null;
  /** Has changes that are not saved online yet. */
  dirty: boolean;
  /** Just created and never touched, so it isn't listed or saved anywhere. */
  pristine: boolean;
  updatedAt: string;
  /** Missing until the board has been online. */
  details?: BoardDetails;
  /** What is on the back of its photos. */
  notes?: Notes;
  /** The photos whose notes aren't saved online yet. */
  unsavedNotes?: string[];
};

/** Has anything that isn't online yet. */
export const isUnsaved = ({ dirty, unsavedNotes }: BoardRecord) =>
  dirty || (unsavedNotes?.length ?? 0) > 0;

/** A board as it is stored online. `savedBy` is the stamp of the save that wrote it. */
export type RemoteBoard = {
  id: string;
  ownerId: string;
  name: string;
  board: Board;
  savedBy: string | null;
  revision: number;
  updatedAt: string;
  details: BoardDetails;
};

export type LocalPhoto = {
  /** `{board id}/{file}` */
  key: string;
  boardId: string;
  file: string;
  blob: Blob;
  uploaded: boolean;
};

export type LocalStore = {
  getBoard(id: string): Promise<BoardRecord | undefined>;
  putBoard(record: BoardRecord): Promise<void>;
  listBoards(): Promise<BoardRecord[]>;
  /** Removes a board and its photos from this device. */
  removeBoard(id: string): Promise<void>;
  getPhoto(boardId: string, file: string): Promise<LocalPhoto | undefined>;
  putPhoto(photo: LocalPhoto): Promise<void>;
};

export type SaveContent = { name: string; board: Board; savedBy: string };

export const MAX_MESSAGE = 500;

/** What the owner is told about a board the admin has taken down. */
export type Takedown = {
  boardId: string;
  /** Someone had reported it. Who, and what they wrote, is never passed on. */
  reported: boolean;
  /** Written by the admin for the owner. */
  reason: string | null;
  /** The owner has asked for it back. */
  asked: boolean;
  /** The admin looked again and left it down. */
  keptDown: boolean;
};

export type RemoteStore = {
  list(ownerId: string): Promise<RemoteBoard[]>;
  get(id: string): Promise<RemoteBoard | null>;
  notes(boardId: string): Promise<Notes>;
  /** Removes the note when there are no words on it. */
  saveNote(ownerId: string, boardId: string, photoId: string, note: Note): Promise<void>;
  /** Returns the new revision, or null when a board with this id already exists. */
  insert(id: string, ownerId: string, content: SaveContent): Promise<number | null>;
  /** Returns the new revision, or null when `revision` is no longer the latest. */
  update(id: string, revision: number, content: SaveContent): Promise<number | null>;
  rename(id: string, name: string): Promise<number | null>;
  /**
   * Returns what is now stored, or null when the board is gone. With a `revision`, also null
   * when that is no longer the latest.
   */
  setSharing(
    id: string,
    patch: SharingPatch,
    revision?: number,
  ): Promise<{ details: BoardDetails; revision: number } | null>;
  /** This person's boards that the admin has taken down. */
  takedowns(): Promise<Takedown[]>;
  askForAnotherLook(boardId: string, message: string): Promise<void>;
  /** Whether the admin has stopped this person from sharing. */
  sharingOff(): Promise<boolean>;
  /** Earlier versions, oldest first. Only the owner is ever given any. */
  versions(boardId: string): Promise<BoardVersion[]>;
  /** Keeps the board as it is online, and returns the number it carries on with. */
  startNewVersion(boardId: string): Promise<number>;
  removeVersion(id: string): Promise<void>;
  remove(id: string, ownerId: string): Promise<void>;
  uploadPhoto(ownerId: string, boardId: string, file: string, blob: Blob): Promise<void>;
  removeFile(ownerId: string, boardId: string, file: string): Promise<void>;
  copyPhoto(ownerId: string, fromBoard: string, toBoard: string, file: string): Promise<void>;
  photoUrl(ownerId: string, boardId: string, file: string): Promise<string>;
};
