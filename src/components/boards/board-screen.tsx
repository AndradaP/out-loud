import { Link, useNavigate } from "@tanstack/react-router";
import { useCallback, useEffect, useState } from "react";

import { SignInDialog } from "@/components/auth/sign-in-dialog";
import { BoardEditor } from "@/components/board/board-editor";
import { Button } from "@/components/ui/button";
import { useBoard } from "@/hooks/use-board";
import type { PreparedPhoto } from "@/lib/board/photos";
import type { Note } from "@/lib/board/notes";
import type { Board } from "@/lib/board/types";
import { uploadRef } from "@/lib/boards/content";
import { boardLibrary } from "@/lib/boards/library";
import type { BoardSaver } from "@/lib/boards/saver";
import { getSharedBoard } from "@/lib/boards/shared";

import { BoardName } from "./board-menu";
import { CleanView } from "./clean-view";
import { Message } from "./message";
import { PhotoUrlsProvider } from "./photo-urls-provider";
import { SaveNote } from "./save-note";

function EditBoard({ saver, onDone }: { saver: BoardSaver; onDone: () => void }) {
  const [signInOpen, setSignInOpen] = useState(false);
  const [notice] = useState(() => boardLibrary().takeNotice(saver.record.id));
  const { ownerId } = saver.record;

  const keep = useCallback((board: Board) => saver.change(board), [saver]);
  const writeNote = useCallback(
    (photoId: string, note: Note) => saver.writeNote(photoId, note),
    [saver],
  );
  const addPhoto = useCallback(
    async (photo: PreparedPhoto) => {
      const file = `${crypto.randomUUID()}.${photo.extension}`;
      await boardLibrary().addPhoto(saver.record.id, file, photo.blob);
      return uploadRef(file);
    },
    [saver],
  );

  const actions = (busy: boolean) =>
    saver.status === "device" ? (
      <Button
        type="button"
        size="sm"
        className="ml-2"
        disabled={busy}
        onClick={() => {
          setSignInOpen(true);
          window.__lovableEvents?.track?.("project.board_save_requested", {
            is_owner: window.localStorage.getItem("out-loud-owner") === "1",
          });
        }}
      >
        Save
      </Button>
    ) : (
      <>
        <SaveNote status={saver.status} />
        <Button type="button" size="sm" className="ml-2" disabled={busy} onClick={onDone}>
          Done
        </Button>
      </>
    );

  return (
    <PhotoUrlsProvider boardId={saver.record.id} ownerId={ownerId}>
      <BoardEditor
        initialBoard={saver.record.board}
        onBoardChange={keep}
        onAddPhoto={addPhoto}
        notes={saver.record.notes ?? {}}
        onWriteNote={writeNote}
        notice={notice}
        name={<BoardName record={saver.record} />}
        actions={actions}
      />
      <SignInDialog open={signInOpen} onOpenChange={setSignInOpen} />
    </PhotoUrlsProvider>
  );
}

export function BoardScreen({ id, edit }: { id: string; edit: boolean }) {
  const navigate = useNavigate();
  const [signInOpen, setSignInOpen] = useState(false);
  const onMoved = useCallback(
    (to: string) =>
      void navigate({
        to: "/board/$boardId",
        params: { boardId: to },
        search: true,
        replace: true,
      }),
    [navigate],
  );
  const { result, version } = useBoard(id, onMoved);

  const setEdit = (next: boolean) =>
    void navigate({
      to: "/board/$boardId",
      params: { boardId: id },
      search: next ? { edit: true } : {},
      replace: !next,
    });
  // A board that isn't saved yet is always being worked on.
  const draft = result.state === "open" && result.saver.record.ownerId === null;
  useEffect(() => {
    if (draft && !edit)
      void navigate({
        to: "/board/$boardId",
        params: { boardId: id },
        search: { edit: true },
        replace: true,
      });
  }, [draft, edit, id, navigate]);

  // Someone may have been sent the address of the owner's page instead of the link.
  const closed = result.state === "missing" || result.state === "signed-out";
  useEffect(() => {
    if (!closed) return;
    let active = true;
    getSharedBoard(id)
      .then((board) => {
        if (active && board && !board.mine)
          void navigate({ to: "/shared/$boardId", params: { boardId: id }, replace: true });
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [closed, id, navigate]);

  if (result.state === "open") {
    const { saver } = result;
    return edit || draft ? (
      <EditBoard
        key={version}
        saver={saver}
        onDone={() => {
          void saver.flush();
          window.__lovableEvents?.track?.("project.board_finished", {
            is_owner: window.localStorage.getItem("out-loud-owner") === "1",
          });
          setEdit(false);
        }}
      />
    ) : (
      <CleanView saver={saver} onEdit={() => setEdit(true)} />
    );
  }
  if (result.state === "loading") return <div className="min-h-[60vh]" aria-busy="true" />;

  if (result.state === "signed-out")
    return (
      <Message title="Log in to open this board">
        <Button type="button" className="mt-6" onClick={() => setSignInOpen(true)}>
          Log in
        </Button>
        <SignInDialog open={signInOpen} onOpenChange={setSignInOpen} />
      </Message>
    );

  if (result.state === "offline")
    return (
      <Message title="This board can't be reached right now">
        <p className="mt-3 text-base text-muted-foreground">
          Check your connection, then try again.
        </p>
        <Button type="button" className="mt-6" onClick={() => window.location.reload()}>
          Try again
        </Button>
      </Message>
    );

  return (
    <Message title="This board isn't here">
      <p className="mt-3 text-base text-muted-foreground">
        Started it before logging in? It's safe in the browser where you made it. Open it there and
        tap Save.
      </p>
      <Button asChild className="mt-6">
        <Link to="/my-boards">Go to My boards</Link>
      </Button>
    </Message>
  );
}
