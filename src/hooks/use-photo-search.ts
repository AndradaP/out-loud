import { useServerFn } from "@tanstack/react-start";
import { useCallback, useRef, useState } from "react";

import { searchDirectly, type FoundPhoto } from "@/lib/photo-search/pixabay";
import { photoSearchKey, searchPhotos } from "@/lib/photo-search/search.functions";

type Found = {
  query: string;
  photos: FoundPhoto[];
  page: number;
  more: boolean;
  status: "loading" | "ready" | "limit" | "off" | "failed";
};

/** Kept by the editor, so results are still there when the phone drawer is opened again. */
export function usePhotoSearch() {
  const askServer = useServerFn(searchPhotos);
  const askForKey = useServerFn(photoSearchKey);
  const key = useRef<string | null>(null);
  const [words, setWords] = useState("");
  const [found, setFound] = useState<Found | null>(null);
  const latest = useRef(0);

  const load = useCallback(
    async (query: string, page: number, before: FoundPhoto[]) => {
      const turn = ++latest.current;
      const show = (rest: Pick<Found, "photos" | "page" | "more" | "status">) => {
        if (turn === latest.current) setFound({ query, ...rest });
      };
      show({ photos: before, page, more: false, status: "loading" });
      try {
        // The app's server shares its address with others, so Pixabay often turns it away.
        key.current ??= await askForKey().catch(() => null);
        const direct = key.current && (await searchDirectly(key.current, query, page));
        let result = direct || (await askServer({ data: { query, page } }));
        if (result.status === "limit" && turn === latest.current) {
          // Asked anew, it may leave from a server that Pixabay isn't refusing.
          await new Promise((resolve) => setTimeout(resolve, 1000));
          if (turn === latest.current) result = await askServer({ data: { query, page } });
        }
        if (result.status === "ok") {
          const seen = new Set(before.map((photo) => photo.id));
          const fresh = result.photos.filter((photo) => !seen.has(photo.id));
          show({ photos: [...before, ...fresh], page, more: result.more, status: "ready" });
        } else {
          show({ photos: before, page, more: false, status: result.status });
        }
      } catch {
        show({ photos: before, page, more: false, status: "failed" });
      }
    },
    [askServer, askForKey],
  );

  return {
    words,
    setWords,
    found,
    search: () => {
      const query = words.trim();
      if (query) void load(query, 1, []);
    },
    /** The next page, or the same one again if it didn't load. */
    loadMore: () => {
      if (!found || found.status === "loading") return;
      void load(found.query, found.status === "ready" ? found.page + 1 : found.page, found.photos);
    },
    clear: () => {
      latest.current += 1;
      setWords("");
      setFound(null);
    },
  };
}

export type PhotoSearch = ReturnType<typeof usePhotoSearch>;
