// Boards this person reported, so the Gallery can leave them out for them. Kept in the
// browser, because reporting needs no account.
import { useSyncExternalStore } from "react";

const KEY = "out-loud-reported";
const MOST = 500;
const NONE: readonly string[] = [];

const listeners = new Set<() => void>();
let known: readonly string[] | undefined;

function read(): readonly string[] {
  if (known) return known;
  try {
    const kept: unknown = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    known = Array.isArray(kept) ? kept.filter((id) => typeof id === "string") : NONE;
  } catch {
    known = NONE;
  }
  return known;
}

function keep(ids: readonly string[]) {
  known = ids.slice(0, MOST);
  try {
    localStorage.setItem(KEY, JSON.stringify(known));
  } catch {
    // Still left out until the page is closed.
  }
  listeners.forEach((listener) => listener());
}

const without = (id: string) => read().filter((other) => other !== id);

export const rememberReported = (id: string) => keep([id, ...without(id)]);

/** For the admin, who may have reported it in this browser and now found it to be fine. */
export const forgetReported = (id: string) => keep(without(id));

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

export const useReported = () => useSyncExternalStore(subscribe, read, () => NONE);

/** Boards the admin has to decide about: reported, or taken down and asked back. */
export const waiting = (boards: { hidden: boolean; asked: boolean; reports: number }[]): number =>
  boards.filter(({ hidden, asked, reports }) => (hidden ? asked : reports > 0)).length;
