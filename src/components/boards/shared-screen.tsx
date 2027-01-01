import { Link, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { ArrowLeft } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { SignInDialog } from "@/components/auth/sign-in-dialog";
import { Button } from "@/components/ui/button";
import { useAdmin } from "@/hooks/use-admin";
import { useAuth } from "@/hooks/use-auth";
import { GALLERY_OPEN } from "@/lib/app-config";
import { copyPublicBoard } from "@/lib/boards/copy.functions";
import { PhotoUrlsContext, SharedPhotoUrls } from "@/lib/boards/photo-urls";
import { getSharedBoard, inspiredByLine, type SharedBoard } from "@/lib/boards/shared";

import { CleanLayout } from "./clean-layout";
import { Message } from "./message";
import { ReportDialog } from "./report-dialog";
import { TakeDownButton } from "./take-down-button";

/** The server answers as if nobody is signed in. This asks again as the person looking. */
function useSeenBy(id: string, first: SharedBoard | null) {
  const { user, loading } = useAuth();
  const userId = user?.id;
  const [seen, setSeen] = useState<SharedBoard | null | undefined>(undefined);
  const [asked, setAsked] = useState(0);
  useEffect(() => {
    if (!userId) {
      setSeen(undefined);
      return;
    }
    let active = true;
    getSharedBoard(id)
      .then((board) => active && setSeen(board))
      .catch((error: unknown) => console.warn(error));
    return () => {
      active = false;
    };
  }, [id, userId, asked]);
  const askAgain = useCallback(() => setAsked((count) => count + 1), []);
  // The first answer is the same for everyone, so it can't say whose board this is.
  const known = !loading && (!userId || seen !== undefined);
  return { board: seen === undefined ? first : seen, known, askAgain };
}

type CopyProps = { id: string; wanted: boolean; onWanted: (wanted: boolean) => void };

/** `wanted` lives in the page's address, so it survives going away to sign in. */
function CopyButton({ id, wanted, onWanted }: CopyProps) {
  const { user, loading } = useAuth();
  const userId = user?.id;
  const navigate = useNavigate();
  const copy = useServerFn(copyPublicBoard);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const running = useRef(false);

  useEffect(() => {
    if (!wanted || !userId || running.current) return;
    running.current = true;
    setBusy(true);
    setProblem(null);
    copy({ data: { id } })
      .then(async (copied) => {
        if (!copied) throw new Error("This board isn't public anymore");
        await navigate({
          to: "/board/$boardId",
          params: { boardId: copied },
          search: { edit: true },
          replace: true,
        });
      })
      .catch((error: unknown) => {
        console.error(error);
        setProblem("The board couldn't be copied. Try again in a moment.");
        onWanted(false);
      })
      .finally(() => {
        running.current = false;
        setBusy(false);
      });
  }, [wanted, userId, id, copy, navigate, onWanted]);

  return (
    <>
      <Button
        type="button"
        variant="ghost"
        size="sm"
        disabled={busy}
        onClick={() => onWanted(true)}
      >
        {busy ? "Copying" : "Copy this board"}
      </Button>
      {problem && (
        <p role="alert" className="text-base text-alert">
          {problem}
        </p>
      )}
      <SignInDialog
        open={wanted && !loading && !userId}
        onOpenChange={(open) => {
          // Also called right after signing in, when the copy should go ahead.
          if (!open && !userId) onWanted(false);
        }}
      />
    </>
  );
}

type Props = { id: string; first: SharedBoard | null; copy: boolean };

export function SharedScreen({ id, first, copy }: Props) {
  const { board, known, askAgain } = useSeenBy(id, first);
  const { admin } = useAdmin();
  const navigate = useNavigate();
  const [reporting, setReporting] = useState(false);
  const hidden = board?.hidden ?? false;
  const photos = useMemo(() => new SharedPhotoUrls(id, hidden), [id, hidden]);
  useEffect(() => () => photos.dispose(), [photos]);
  const setCopy = useCallback(
    (wanted: boolean) =>
      void navigate({
        to: "/shared/$boardId",
        params: { boardId: id },
        search: wanted ? { copy: true } : {},
        replace: true,
      }),
    [id, navigate],
  );

  if (!board)
    return (
      <Message title="This board isn't open right now">
        <p className="mt-3 text-base text-muted-foreground">
          Its link may be turned off, or the board may be gone.
        </p>
        <Button asChild className="mt-6">
          <Link
            to="/board/new"
            onClick={() =>
              window.__lovableEvents?.track?.("project.board_started", {
                source: "shared",
                is_owner: window.localStorage.getItem("out-loud-owner") === "1",
              })
            }
          >
            Make your own
          </Link>
        </Button>
      </Message>
    );

  const inGallery = GALLERY_OPEN && board.isPublic;
  const someoneElses = known && !board.mine;
  return (
    <PhotoUrlsContext.Provider value={photos}>
      <CleanLayout
        title={board.name}
        board={board.board}
        notes={board.notes}
        start={
          <>
            {inGallery && (
              <Button asChild variant="ghost" size="icon">
                <Link to="/" aria-label="Back to the Gallery" title="Back to the Gallery">
                  <ArrowLeft aria-hidden="true" />
                </Link>
              </Button>
            )}
            <div className="min-w-0 pl-1">
              <p className="truncate text-base font-semibold text-foreground">{board.name}</p>
              {board.makerName && (
                <p className="truncate text-base text-soft-ink">by {board.makerName}</p>
              )}
            </div>
          </>
        }
        end={
          board.mine ? (
            <Button asChild size="sm">
              <Link to="/board/$boardId" params={{ boardId: id }}>
                Open to edit
              </Link>
            </Button>
          ) : (
            <Button asChild size="sm">
              <Link
                to="/board/new"
                onClick={() =>
                  window.__lovableEvents?.track?.("project.board_started", {
                    source: "shared",
                    is_owner: window.localStorage.getItem("out-loud-owner") === "1",
                  })
                }
              >
                Make your own
              </Link>
            </Button>
          )
        }
        below={
          <>
            {board.copied && <p>{inspiredByLine(board.inspiredBy)}</p>}
            {inGallery && someoneElses && !hidden && (
              <CopyButton id={id} wanted={copy} onWanted={setCopy} />
            )}
            {someoneElses && !hidden && (
              <Button type="button" variant="ghost" size="sm" onClick={() => setReporting(true)}>
                Report
              </Button>
            )}
            {admin && (
              <>
                {hidden ? (
                  <>
                    <p>Others can't see this board.</p>
                    <Button asChild variant="secondary" size="sm">
                      <Link to="/reports">Go to Reports</Link>
                    </Button>
                  </>
                ) : (
                  someoneElses && <TakeDownButton boardId={id} onChanged={askAgain} />
                )}
              </>
            )}
          </>
        }
      />
      {reporting && (
        <ReportDialog boardId={id} inGallery={inGallery} onClose={() => setReporting(false)} />
      )}
    </PhotoUrlsContext.Provider>
  );
}
