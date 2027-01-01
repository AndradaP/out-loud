import { useEffect, useReducer, useState } from "react";

import { useAuth } from "@/hooks/use-auth";
import { boardLibrary, previewKeeper, type OpenResult } from "@/lib/boards/library";

export type BoardState = OpenResult | { state: "loading" };

/** Opens a board and keeps it up to date with sign-in, saving and other devices. */
export function useBoard(id: string, onMoved: (to: string) => void) {
  const { user, loading } = useAuth();
  const userId = user?.id ?? null;
  const [result, setResult] = useState<BoardState>({ state: "loading" });
  /** Goes up when a newer version arrives from another device, so the editor starts over. */
  const [version, setVersion] = useState(0);
  const [, redraw] = useReducer((count: number) => count + 1, 0);

  useEffect(() => {
    if (loading) return;
    let active = true;
    boardLibrary()
      .open(id, userId)
      .then((opened) => active && setResult(opened))
      .catch((error: unknown) => {
        console.error(error);
        if (active) setResult({ state: "offline" });
      });
    return () => {
      active = false;
    };
  }, [id, userId, loading]);

  const saver = result.state === "open" ? result.saver : null;

  useEffect(() => {
    if (!saver) return;
    const library = boardLibrary();
    const unsubscribe = saver.subscribe((event) => {
      if (event.type === "moved") onMoved(event.to);
      else redraw();
    });
    redraw();

    const onVisibility = () => {
      if (document.visibilityState === "hidden") {
        void saver.flush();
        return;
      }
      void library.refresh(saver).then((changed) => {
        if (changed) setVersion((count) => count + 1);
      });
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      unsubscribe();
      void library.release(saver).then(() => previewKeeper.notice(saver));
    };
  }, [saver, onMoved]);

  return { result, version };
}
