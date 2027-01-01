import { useCallback, useEffect, useSyncExternalStore } from "react";

import { previewKeeper } from "@/lib/boards/library";
import type { BoardSaver } from "@/lib/boards/saver";

/** Brings a shared board's picture up to date as soon as its owner looks at the board. */
export function usePreview(saver: BoardSaver) {
  const { id, board, details } = saver.record;
  const shared = details ? details.isPublic || details.linkOn : false;
  const failed = useSyncExternalStore(
    previewKeeper.subscribe,
    () => previewKeeper.hasFailed(id),
    () => false,
  );
  const retry = useCallback(() => previewKeeper.check(saver), [saver]);

  useEffect(() => {
    if (shared) retry();
  }, [board, shared, retry]);

  return { failed, retry };
}
