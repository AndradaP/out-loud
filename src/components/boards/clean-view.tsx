import { Link, useNavigate } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { usePreview } from "@/hooks/use-preview";
import { useVersions } from "@/hooks/use-versions";
import { boardLibrary } from "@/lib/boards/library";
import type { BoardSaver } from "@/lib/boards/saver";
import { inspiredByLine } from "@/lib/boards/shared";
import { numberedName, shortDate, versionOf, type BoardVersion } from "@/lib/boards/versions";

import { BoardName } from "./board-menu";
import { CleanLayout } from "./clean-layout";
import { ConfirmDialog, PROBLEM } from "./confirm-dialog";
import { PhotoUrlsProvider } from "./photo-urls-provider";
import { PictureDialog } from "./picture-dialog";
import { SaveNote } from "./save-note";
import { ShareDialog } from "./share-dialog";
import { VersionRow } from "./version-row";

type Props = { saver: BoardSaver; onEdit: () => void };

/** A finished board, large and on its own, so people can simply look at it. */
export function CleanView(props: Props) {
  const { id, ownerId } = props.saver.record;
  return (
    <PhotoUrlsProvider boardId={id} ownerId={ownerId}>
      <OwnBoard {...props} />
    </PhotoUrlsProvider>
  );
}

function OwnBoard({ saver, onEdit }: Props) {
  const { name, board, details, notes = {} } = saver.record;
  const [open, setOpen] = useState<"share" | "picture" | "delete" | null>(null);
  const preview = usePreview(saver);

  const { versions, load } = useVersions(saver);
  const [shownId, setShownId] = useState<string | null>(null);
  const earlier = versions?.find((version) => version.id === shownId);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState(false);
  const navigate = useNavigate();

  const show = (id: string | null) => {
    setProblem(false);
    setShownId(id);
  };
  const copyEarlier = async (version: BoardVersion) => {
    setBusy(true);
    setProblem(false);
    try {
      const boardId = await boardLibrary().copyVersion(saver.record, version);
      void navigate({ to: "/board/$boardId", params: { boardId }, search: { edit: true } });
    } catch (error) {
      console.error(error);
      setProblem(true);
      setBusy(false);
    }
  };

  return (
    <>
      <CleanLayout
        title={earlier ? `${earlier.name} v${earlier.number}` : numberedName(saver.record)}
        board={earlier?.board ?? board}
        notes={earlier?.notes ?? notes}
        shownId={earlier?.id}
        start={
          <>
            <Button asChild variant="ghost" size="icon" className="shrink-0">
              <Link to="/my-boards" aria-label="Back to My boards" title="Back to My boards">
                <ArrowLeft aria-hidden="true" />
              </Link>
            </Button>
            {!earlier && <BoardName record={saver.record} align="start" />}
          </>
        }
        end={
          earlier ? (
            <>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={busy}
                onClick={() => setOpen("delete")}
              >
                Delete v{earlier.number}
              </Button>
              <Button
                type="button"
                size="sm"
                disabled={busy}
                onClick={() => void copyEarlier(earlier)}
              >
                Use as a new board
              </Button>
            </>
          ) : (
            <>
              {saver.status !== "saved" && <SaveNote status={saver.status} />}
              <Button type="button" variant="secondary" size="sm" onClick={() => setOpen("share")}>
                Share
              </Button>
              <Button type="button" size="sm" onClick={onEdit}>
                Edit
              </Button>
            </>
          )
        }
        below={
          (details?.copied || versions === null || versions.length > 0) && (
            <>
              {problem && (
                <p role="alert" className="text-alert">
                  {PROBLEM}
                </p>
              )}
              {details?.copied && !earlier && <p>{inspiredByLine(details.inspiredBy)}</p>}
              {versions === null && (
                <p role="status">
                  Earlier versions can't be reached right now.{" "}
                  <button
                    type="button"
                    className="cursor-pointer font-medium text-primary underline-offset-4 hover:underline"
                    onClick={() => void load()}
                  >
                    Try again
                  </button>
                </p>
              )}
              {versions !== null && versions.length > 0 && (
                <VersionRow
                  versions={versions}
                  newest={{ board, number: versionOf(saver.record) }}
                  shownId={shownId}
                  onShow={show}
                />
              )}
            </>
          )
        }
      />
      {open === "delete" && earlier && (
        <ConfirmDialog
          title={`Delete v${earlier.number}?`}
          confirm="Delete"
          cancel="Keep it"
          destructive
          onConfirm={async () => {
            await boardLibrary().removeVersion(earlier);
            show(null);
            await load();
          }}
          onClose={() => setOpen(null)}
        >
          <p>
            v{earlier.number} from {shortDate(earlier.keptAt)} will be gone for good. Your other
            versions stay.
          </p>
        </ConfirmDialog>
      )}
      {open === "share" && (
        <ShareDialog
          saver={saver}
          preview={preview}
          onSavePicture={() => setOpen("picture")}
          onClose={() => setOpen(null)}
        />
      )}
      {open === "picture" && (
        <PictureDialog name={name} board={board} onClose={() => setOpen(null)} />
      )}
    </>
  );
}
