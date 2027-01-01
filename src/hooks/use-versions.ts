import { useCallback, useEffect, useState } from "react";

import { boardLibrary } from "@/lib/boards/library";
import type { BoardSaver } from "@/lib/boards/saver";
import { versionOf, type BoardVersion } from "@/lib/boards/versions";

/** The earlier versions of a board, oldest first. Null when they can't be reached. */
export function useVersions(saver: BoardSaver) {
  const [versions, setVersions] = useState<BoardVersion[] | null>([]);
  const { id } = saver.record;
  const several = versionOf(saver.record) > 1;

  const load = useCallback(async () => {
    try {
      setVersions(await boardLibrary().versions(id));
    } catch (error) {
      console.warn("Couldn't get the earlier versions", error);
      setVersions(null);
    }
  }, [id]);
  useEffect(() => {
    if (several) void load();
  }, [several, load]);

  return { versions, load };
}
