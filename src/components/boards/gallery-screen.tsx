import { Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import { useAdmin } from "@/hooks/use-admin";
import { listGallery, type GalleryBoard } from "@/lib/boards/gallery";
import { useReported } from "@/lib/boards/reported";

import { PreviewImage } from "./preview-image";

export type GalleryPage = { boards: GalleryBoard[]; more: boolean; failed: boolean };

function GalleryTile({ board, first }: { board: GalleryBoard; first: boolean }) {
  return (
    <Link
      to="/shared/$boardId"
      params={{ boardId: board.id }}
      onClick={() =>
        window.__lovableEvents?.track?.("project.gallery_board_opened", {
          is_owner: window.localStorage.getItem("out-loud-owner") === "1",
        })
      }
      className="group block min-w-0 rounded-[3px] focus-visible:outline-hidden focus-visible:ring-3 focus-visible:ring-ring focus-visible:ring-offset-4 focus-visible:ring-offset-background"
    >
      <div className="transition-opacity duration-200 ease-out group-hover:opacity-90">
        <PreviewImage boardId={board.id} file={board.previewFile} alt="" first={first} />
      </div>
      <p className="mt-3 truncate text-base font-semibold text-foreground">{board.name}</p>
      {board.makerName && <p className="truncate text-base text-soft-ink">by {board.makerName}</p>}
    </Link>
  );
}

export function GalleryScreen({ first }: { first: GalleryPage }) {
  const [page, setPage] = useState(first);
  const [busy, setBusy] = useState(false);
  const { boards, more, failed } = page;
  const reported = useReported();
  const { admin } = useAdmin();
  // The admin still sees them, to decide what happens to them.
  const shown = admin ? boards : boards.filter((board) => !reported.includes(board.id));

  // The page shows what it knew before at first, and is then given the newest boards.
  useEffect(() => setPage((now) => (first.failed && now.boards.length > 0 ? now : first)), [first]);

  const load = async () => {
    setBusy(true);
    try {
      const next = await listGallery(boards.at(-1));
      const seen = new Set(boards.map((board) => board.id));
      setPage({
        boards: [...boards, ...next.boards.filter((board) => !seen.has(board.id))],
        more: next.more,
        failed: false,
      });
    } catch (error) {
      console.warn(error);
      setPage({ ...page, failed: true });
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <section className="gallery-wash border-b border-border/60">
        <div className="mx-auto max-w-5xl px-5 py-14 text-center sm:px-8 sm:py-20">
          <h1 className="font-display text-4xl font-medium leading-tight tracking-[-0.03em] text-foreground sm:text-6xl lg:text-7xl">
            Dream it out loud.
          </h1>
          <p className="mt-3 text-balance text-sm text-foreground sm:mt-4 sm:text-xl">
            Make your vision board. Share it or keep it private.
          </p>
          <Button asChild size="lg" className="mt-8">
            <Link
              to="/board/new"
              onClick={() =>
                window.__lovableEvents?.track?.("project.board_started", {
                  source: "gallery",
                  is_owner: window.localStorage.getItem("out-loud-owner") === "1",
                })
              }
            >
              Make your board
            </Link>
          </Button>
        </div>
      </section>

      <section
        aria-labelledby={shown.length > 0 ? "others" : undefined}
        aria-label="Public boards"
        aria-busy={busy}
        className="mx-auto max-w-7xl px-5 py-10 sm:px-8 sm:py-14 lg:px-12"
      >
        {shown.length > 0 && (
          <>
            <h2
              id="others"
              className="mb-6 text-balance font-display text-xl font-medium tracking-[-0.02em] text-foreground sm:mb-8 sm:text-3xl"
            >
              See what others are dreaming about
            </h2>
            <div className="grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 sm:gap-x-6 lg:grid-cols-4">
              {shown.map((board, index) => (
                <GalleryTile key={board.id} board={board} first={index < 2} />
              ))}
            </div>
          </>
        )}
        {shown.length === 0 && !more && !failed && (
          <p className="py-12 text-center text-base text-soft-ink">
            {boards.length === 0
              ? "No boards yet. Yours could be the first."
              : "No other boards yet. Yours could be next."}
          </p>
        )}
        {failed && (
          <p role="status" className="pt-10 text-center text-base text-soft-ink">
            The boards can't be reached right now.
          </p>
        )}
        {(more || failed) && (
          <div className="mt-6 flex justify-center">
            <Button type="button" variant="secondary" disabled={busy} onClick={() => void load()}>
              {failed ? "Try again" : "More boards"}
            </Button>
          </div>
        )}
      </section>
    </>
  );
}
