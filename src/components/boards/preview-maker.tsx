import { useRouter } from "@tanstack/react-router";
import { useCallback, useEffect, useState } from "react";

import type { Board } from "@/lib/board/types";
import { previewKeeper } from "@/lib/boards/library";
import { composePreview } from "@/lib/boards/preview";

import { BoardPicture } from "./board-picture";
import { PhotoUrlsProvider } from "./photo-urls-provider";

type Job = {
  key: string;
  boardId: string;
  ownerId: string;
  board: Board;
  resolve: (picture: Promise<Blob>) => void;
  reject: (error: Error) => void;
  done: boolean;
};

/**
 * Draws the pictures of shared boards, out of sight and one at a time. It sits outside the
 * pages, so leaving a board doesn't stop its picture from being finished.
 */
export function PreviewMaker({ userId }: { userId: string }) {
  const router = useRouter();
  const [job, setJob] = useState<Job | null>(null);

  const draw = useCallback(
    (boardId: string, ownerId: string, board: Board) =>
      new Promise<Blob>((resolve, reject) =>
        setJob({
          key: crypto.randomUUID(),
          boardId,
          ownerId,
          board,
          resolve,
          reject,
          done: false,
        }),
      ),
    [],
  );

  useEffect(
    () =>
      previewKeeper.start({
        userId,
        draw,
        onUpdated: () => {
          // The Gallery on the screen still has the old picture.
          if (router.state.location.pathname === "/") void router.invalidate();
        },
      }),
    [userId, draw, router],
  );

  // Signing out in the middle of a picture ends it.
  useEffect(() => () => job?.reject(new Error("The picture was stopped")), [job]);

  if (!job) return null;
  const finish = () =>
    setJob((latest) => (latest?.key === job.key ? { ...latest, done: true } : latest));

  return (
    // Stays after drawing, so the next picture of the same board can reuse its photos.
    <PhotoUrlsProvider key={job.boardId} boardId={job.boardId} ownerId={job.ownerId}>
      {!job.done && (
        <BoardPicture
          key={job.key}
          board={job.board}
          onReady={(canvas) => {
            job.resolve(composePreview(canvas));
            finish();
          }}
          onFail={() => {
            job.reject(new Error("The picture couldn't be made"));
            finish();
          }}
        />
      )}
    </PhotoUrlsProvider>
  );
}
