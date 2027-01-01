import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";

import { supabase } from "@/integrations/supabase/client";

import { uploadFile } from "./content";
import type { LocalStore, RemoteStore } from "./types";

// Private links stop working after an hour, so they are renewed a little before that.
const LINK_LIFETIME_MS = 50 * 60 * 1000;

type Entry = { url: Promise<string>; expires: number };

async function fetchPhoto(url: string, headers: HeadersInit = {}): Promise<Blob> {
  const response = await fetch(url, { headers });
  if (!response.ok) throw new Error(`The photo couldn't be loaded (${response.status})`);
  return response.blob();
}

async function fetchAsMe(url: string): Promise<Blob> {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  return fetchPhoto(url, token ? { Authorization: `Bearer ${token}` } : {});
}

/** Where a board's photos come from. */
export type PhotoSource = {
  /** Something the browser can show for an uploaded photo. */
  get(file: string): Promise<string>;
  /** The photo itself, for drawing it into a picture. */
  load(src: string): Promise<Blob>;
  forget(file: string): void;
};

/** The file behind a photo. Boards can come from other people, so other addresses are refused. */
function fileOf(src: string): string {
  const file = uploadFile(src);
  if (!file) throw new Error("This photo's address can't be used");
  return file;
}

/** Photos on a board someone shared. The app's server checks each one may be seen. */
export class SharedPhotoUrls implements PhotoSource {
  private found = new Map<string, Promise<string>>();

  /** `asAdmin` also reaches boards that were taken down, so they can be looked at again. */
  constructor(
    private boardId: string,
    private asAdmin = false,
  ) {}

  get(file: string): Promise<string> {
    const url = sharedFileUrl(this.boardId, file);
    if (!this.asAdmin) return Promise.resolve(url);
    const known = this.found.get(file);
    if (known) return known;
    const loading = fetchAsMe(url).then((photo) => URL.createObjectURL(photo));
    this.found.set(file, loading);
    loading.catch(() => this.found.delete(file));
    return loading;
  }

  dispose() {
    for (const url of this.found.values())
      url.then((made) => URL.revokeObjectURL(made)).catch(() => undefined);
    this.found.clear();
  }

  async load(src: string): Promise<Blob> {
    return fetchPhoto(await this.get(fileOf(src)));
  }

  forget() {}
}

export const sharedFileUrl = (boardId: string, file: string) =>
  `/api/shared/${encodeURIComponent(boardId)}/${encodeURIComponent(file)}`;

/** Finds something the browser can show for each uploaded photo on one board. */
export class PhotoUrls implements PhotoSource {
  private entries = new Map<string, Entry>();
  private objectUrls: string[] = [];
  /** Photos whose copy on this device didn't show, so the online one is used instead. */
  private unreadable = new Set<string>();

  constructor(
    private boardId: string,
    private ownerId: string | null,
    private local: () => Promise<LocalStore>,
    private remote: () => RemoteStore,
  ) {}

  get(file: string): Promise<string> {
    const known = this.entries.get(file);
    if (known && known.expires > Date.now()) return known.url;
    const entry: Entry = { url: this.find(file), expires: Date.now() + LINK_LIFETIME_MS };
    this.entries.set(file, entry);
    entry.url.catch(() => {
      if (this.entries.get(file) === entry) this.entries.delete(file);
    });
    return entry.url;
  }

  async load(src: string): Promise<Blob> {
    return fetchPhoto(await this.get(fileOf(src)));
  }

  forget(file: string) {
    this.entries.delete(file);
    if (this.ownerId) this.unreadable.add(file);
  }

  dispose() {
    this.entries.clear();
    this.objectUrls.splice(0).forEach((url) => URL.revokeObjectURL(url));
  }

  private async find(file: string): Promise<string> {
    const photo = this.unreadable.has(file)
      ? undefined
      : await (await this.local()).getPhoto(this.boardId, file);
    if (photo) {
      const url = URL.createObjectURL(photo.blob);
      this.objectUrls.push(url);
      return url;
    }
    if (!this.ownerId) throw new Error("This photo is no longer on this device");
    return this.remote().photoUrl(this.ownerId, this.boardId, file);
  }
}

export const PhotoUrlsContext = createContext<PhotoSource | null>(null);

export function usePhotoUrl(src: string) {
  const urls = useContext(PhotoUrlsContext);
  const file = uploadFile(src);
  const [url, setUrl] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [missing, setMissing] = useState(false);
  const retried = useRef(false);

  useEffect(() => {
    if (!file) {
      setUrl(null);
      return;
    }
    let active = true;
    setMissing(false);
    urls
      ?.get(file)
      .then((found) => active && setUrl(found))
      .catch((error: unknown) => {
        console.warn("A photo couldn't be shown", error);
        if (active) setMissing(true);
      });
    return () => {
      active = false;
    };
  }, [urls, file, attempt]);

  /** Asks for a fresh link once, in case the old one ran out. */
  const retry = useCallback(() => {
    if (!file) return;
    if (retried.current) {
      setMissing(true);
      return;
    }
    retried.current = true;
    urls?.forget(file);
    setAttempt((count) => count + 1);
  }, [urls, file]);

  return { url, retry, missing };
}
