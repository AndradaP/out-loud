import { Search, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import type { PhotoSearch } from "@/hooks/use-photo-search";
import { PIXABAY_HOME, type FoundPhoto } from "@/lib/photo-search/pixabay";

export function PhotoSearchField({ search }: { search: PhotoSearch }) {
  const { words, setWords, found, clear } = search;
  return (
    <form
      role="search"
      className="relative"
      onSubmit={(event) => {
        event.preventDefault();
        search.search();
        // Puts a phone's keyboard away so the photos can be seen.
        if (event.currentTarget.contains(document.activeElement))
          (document.activeElement as HTMLElement).blur();
      }}
    >
      <input
        type="text"
        inputMode="search"
        enterKeyHint="search"
        value={words}
        maxLength={100}
        placeholder="Search photos"
        aria-label="Search photos"
        autoComplete="off"
        className="h-11 w-full rounded-full border border-border bg-background pl-4 pr-21 text-base text-foreground placeholder:text-muted-foreground focus-visible:outline-hidden focus-visible:ring-3 focus-visible:ring-ring"
        onChange={(event) => setWords(event.target.value)}
      />
      <div className="absolute inset-y-0 right-1 flex items-center">
        {(words !== "" || found) && (
          <button
            type="button"
            aria-label="Clear search"
            title="Clear search"
            className="flex size-9 cursor-pointer items-center justify-center rounded-full text-muted-foreground transition-colors duration-200 ease-out hover:bg-accent focus-visible:outline-hidden focus-visible:ring-3 focus-visible:ring-ring"
            onClick={clear}
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        )}
        <button
          type="submit"
          aria-label="Search"
          title="Search"
          className="flex size-9 cursor-pointer items-center justify-center rounded-full text-primary transition-colors duration-200 ease-out hover:bg-accent focus-visible:outline-hidden focus-visible:ring-3 focus-visible:ring-ring"
        >
          <Search className="size-5" strokeWidth={1.75} aria-hidden="true" />
        </button>
      </div>
    </form>
  );
}

const PROBLEMS = {
  limit: "Photo search needs a short break. Try again in a little while, or upload your own.",
  off: "Photo search isn't available right now. You can still upload your own photos.",
  failed: "The photos couldn't be loaded. Check your connection and try again.",
};

/** Two columns of similar height, filled in the order the photos arrived. */
function inColumns(photos: FoundPhoto[]) {
  const left = { height: 0, photos: [] as FoundPhoto[] };
  const right = { height: 0, photos: [] as FoundPhoto[] };
  for (const photo of photos) {
    const column = left.height <= right.height ? left : right;
    column.photos.push(photo);
    column.height += photo.height / photo.width;
  }
  return [left.photos, right.photos];
}

type ResultsProps = { search: PhotoSearch; onPick: (photo: FoundPhoto) => void };

export function PhotoResults({ search, onPick }: ResultsProps) {
  const { found, loadMore } = search;
  if (!found) return null;
  const { photos, status, more } = found;
  const loading = status === "loading";
  const problem = status === "limit" || status === "off" || status === "failed";

  return (
    <section aria-label="Photos" aria-busy={loading} className="pt-4">
      {photos.length > 0 && (
        <p className="pb-3 text-sm text-soft-ink">
          <a
            href={PIXABAY_HOME}
            target="_blank"
            rel="noreferrer"
            className="font-medium text-primary underline-offset-4 hover:underline"
          >
            Photos from Pixabay
          </a>
        </p>
      )}
      {photos.length > 0 && (
        <div className="flex gap-2">
          {inColumns(photos).map((column, index) => (
            <div key={index} className="flex min-w-0 flex-1 flex-col gap-2">
              {column.map((photo) => (
                <button
                  key={photo.id}
                  type="button"
                  aria-label={`Add ${photo.alt || "photo"}, by ${photo.credit.name}`}
                  title={`Photo by ${photo.credit.name}`}
                  className="block w-full cursor-pointer overflow-hidden rounded-xl bg-muted transition-opacity duration-200 ease-out hover:opacity-85 focus-visible:outline-hidden focus-visible:ring-3 focus-visible:ring-ring"
                  style={{ aspectRatio: `${photo.width} / ${photo.height}` }}
                  onClick={() => onPick(photo)}
                >
                  <img
                    src={photo.thumb}
                    alt=""
                    loading="lazy"
                    draggable={false}
                    className="size-full object-cover"
                  />
                </button>
              ))}
            </div>
          ))}
        </div>
      )}

      <div role="status" className="text-base text-soft-ink">
        {loading && photos.length === 0 && <p>Looking for photos</p>}
        {status === "ready" && photos.length === 0 && (
          <p>No photos found. Try another word, such as sea, home or dancing.</p>
        )}
        {problem && <p className={photos.length > 0 ? "pt-4" : ""}>{PROBLEMS[status]}</p>}
      </div>

      {(more || (loading && photos.length > 0) || status === "failed") && (
        <Button
          type="button"
          variant="secondary"
          className="mt-4 w-full"
          disabled={loading}
          onClick={loadMore}
        >
          {loading ? "Looking for more" : status === "failed" ? "Try again" : "More photos"}
        </Button>
      )}
    </section>
  );
}
