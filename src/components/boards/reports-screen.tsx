import { Link, useRouter } from "@tanstack/react-router";
import { useCallback, useEffect, useState, type ReactNode } from "react";

import { Button } from "@/components/ui/button";
import { useAdmin } from "@/hooks/use-admin";
import {
  blockSharing,
  clearReports,
  keepDown,
  listBlocks,
  listReported,
  putBack,
  unblockSharing,
  type ReportedBoard,
  type SharingBlock,
} from "@/lib/boards/admin";

import { ConfirmDialog, PROBLEM } from "./confirm-dialog";
import { Message } from "./message";
import { PreviewImage } from "./preview-image";
import { TakeDownButton } from "./take-down-button";

/** Runs one decision at a time, and says so when it didn't work. */
function useDecision(onChanged: () => void) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const decide = async (decision: () => Promise<void>) => {
    setBusy(true);
    setFailed(false);
    try {
      await decision();
      // The Gallery may still be remembered as it was before.
      router.clearCache();
      onChanged();
    } catch (error) {
      console.error(error);
      setFailed(true);
    } finally {
      setBusy(false);
    }
  };
  const problem = failed && (
    <p role="alert" className="mt-2 text-base text-alert">
      {PROBLEM}
    </p>
  );
  return { busy, decide, problem };
}

function statusOf({ hidden, asked, reports }: ReportedBoard) {
  if (hidden) return asked ? "Taken down · asking for it back" : "Taken down";
  return reports === 1 ? "1 report" : `${reports} reports`;
}

const Words = ({ children }: { children: ReactNode }) => (
  <p className="mt-3 break-words rounded-2xl bg-lilac px-4 py-2 text-base">{children}</p>
);

function Reported({ board, onChanged }: { board: ReportedBoard; onChanged: () => void }) {
  const { id, name, makerName, previewFile, hidden, reasons, asked, message } = board;
  const { busy, decide, problem } = useDecision(onChanged);
  const [blocking, setBlocking] = useState(false);
  return (
    <li className="flex gap-4 border-t border-border py-6 sm:gap-6">
      <Link
        to="/shared/$boardId"
        params={{ boardId: id }}
        aria-label={`Open ${name}`}
        className="w-28 shrink-0 self-start rounded-[3px] focus-visible:outline-hidden focus-visible:ring-3 focus-visible:ring-ring sm:w-40"
      >
        {previewFile ? (
          <PreviewImage boardId={id} file={previewFile} alt="" asAdmin />
        ) : (
          <div className="aspect-[4/5] w-full bg-lilac" />
        )}
      </Link>
      <div className="min-w-0 flex-1">
        <p className="truncate text-base font-semibold text-foreground">{name}</p>
        <p className="text-base text-soft-ink">
          {makerName ? `by ${makerName} · ` : ""}
          {statusOf(board)}
        </p>
        {reasons.map((reason, index) => (
          <Words key={index}>Report: {reason}</Words>
        ))}
        {board.takedownReason && <Words>You told the owner: {board.takedownReason}</Words>}
        {asked && message && <Words>The owner says: {message}</Words>}
        <div className="mt-4 flex flex-wrap items-center gap-2">
          {hidden ? (
            <>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                disabled={busy}
                onClick={() => void decide(() => putBack(id))}
              >
                Put back
              </Button>
              {asked && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={busy}
                  onClick={() => void decide(() => keepDown(id))}
                >
                  Keep it down
                </Button>
              )}
            </>
          ) : (
            <>
              <TakeDownButton boardId={id} onChanged={onChanged} />
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={busy}
                onClick={() => void decide(() => clearReports(id))}
              >
                Keep it up
              </Button>
            </>
          )}
          {board.canBlock && !board.blocked && (
            <Button type="button" variant="ghost" size="sm" onClick={() => setBlocking(true)}>
              Turn off their sharing
            </Button>
          )}
        </div>
        {board.blocked && (
          <p className="mt-2 text-base text-soft-ink">Sharing is off for this person.</p>
        )}
        {problem}
      </div>
      {blocking && (
        <ConfirmDialog
          title="Turn off their sharing?"
          confirm="Turn off"
          cancel="Cancel"
          destructive
          onConfirm={() => blockSharing(id).then(() => decide(async () => undefined))}
          onClose={() => setBlocking(false)}
        >
          <p>
            For someone who keeps posting things that aren't okay. None of their boards can be seen
            by others, now or later. They can still make boards for themselves.
          </p>
          <p>You can turn it back on from this page.</p>
        </ConfirmDialog>
      )}
    </li>
  );
}

function Blocked({ block, onChanged }: { block: SharingBlock; onChanged: () => void }) {
  const { busy, decide, problem } = useDecision(onChanged);
  return (
    <li className="border-t border-border py-4">
      <div className="flex items-center justify-between gap-4">
        <p className="min-w-0 break-words text-base text-foreground">
          The person who made “{block.boardName}”
        </p>
        <Button
          type="button"
          variant="secondary"
          size="sm"
          className="shrink-0"
          disabled={busy}
          onClick={() => void decide(() => unblockSharing(block.id))}
        >
          Turn back on
        </Button>
      </div>
      {problem}
    </li>
  );
}

export function ReportsScreen() {
  const { admin, loading } = useAdmin();
  const [boards, setBoards] = useState<ReportedBoard[] | "failed" | null>(null);
  const [blocks, setBlocks] = useState<SharingBlock[]>([]);
  const load = useCallback(() => {
    listBlocks()
      .then(setBlocks)
      .catch((error: unknown) => console.error(error));
    listReported()
      .then(setBoards)
      .catch((error: unknown) => {
        console.error(error);
        setBoards("failed");
      });
  }, []);
  useEffect(() => {
    if (admin) load();
  }, [admin, load]);

  if (loading) return <div className="min-h-[60vh]" aria-busy="true" />;
  if (!admin)
    return (
      <Message title="This page isn't here">
        <Button asChild className="mt-6">
          <Link to="/my-boards">Go to My boards</Link>
        </Button>
      </Message>
    );

  return (
    <div className="mx-auto w-full max-w-3xl px-5 py-10 sm:px-8 sm:py-14">
      <h1 className="font-display text-4xl font-medium tracking-[-0.02em] text-foreground">
        Reports
      </h1>
      <p className="mt-3 text-base text-soft-ink">Only you can see this page.</p>
      {boards === "failed" && (
        <p role="alert" className="mt-8 text-base text-foreground">
          The reports can't be reached right now.
        </p>
      )}
      {Array.isArray(boards) &&
        (boards.length === 0 ? (
          <p className="mt-8 text-base text-foreground">Nothing to look at.</p>
        ) : (
          <ul className="mt-8">
            {boards.map((board) => (
              <Reported key={board.id} board={board} onChanged={load} />
            ))}
          </ul>
        ))}
      {blocks.length > 0 && (
        <section className="mt-10" aria-label="Sharing turned off">
          <h2 className="font-display text-2xl font-medium text-foreground">Sharing turned off</h2>
          <ul className="mt-4">
            {blocks.map((block) => (
              <Blocked key={block.id} block={block} onChanged={load} />
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
