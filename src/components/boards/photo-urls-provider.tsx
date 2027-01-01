import { useEffect, useMemo, type ReactNode } from "react";

import { openLocalStore } from "@/lib/boards/local-store";
import { PhotoUrls, PhotoUrlsContext } from "@/lib/boards/photo-urls";
import { remoteStore } from "@/lib/boards/remote-store";

type Props = { boardId: string; ownerId: string | null; children: ReactNode };

export function PhotoUrlsProvider({ boardId, ownerId, children }: Props) {
  const urls = useMemo(
    () => new PhotoUrls(boardId, ownerId, openLocalStore, remoteStore),
    [boardId, ownerId],
  );
  useEffect(() => () => urls.dispose(), [urls]);
  return <PhotoUrlsContext.Provider value={urls}>{children}</PhotoUrlsContext.Provider>;
}
