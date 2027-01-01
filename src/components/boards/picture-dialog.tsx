import { useCallback, useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { canvasBlob, pictureFileName } from "@/lib/board/picture";
import { canShareFile, saveWay, type SaveWay } from "@/lib/board/save-picture";
import type { Board } from "@/lib/board/types";

import { BoardPicture } from "./board-picture";

function download(file: File) {
  const url = URL.createObjectURL(file);
  const link = document.createElement("a");
  link.href = url;
  link.download = file.name;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

type Props = { name: string; board: Board; onClose: () => void };
type Picture = { file: File; url: string; way: SaveWay; canShare: boolean };

export function PictureDialog({ name, board, onClose }: Props) {
  const [picture, setPicture] = useState<Picture | null>(null);
  const [failed, setFailed] = useState(false);
  const [downloaded, setDownloaded] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (picture) return () => URL.revokeObjectURL(picture.url);
    return undefined;
  }, [picture]);

  const fail = useCallback(() => setFailed(true), []);
  const show = (canvas: HTMLCanvasElement) => {
    canvasBlob(canvas, "image/png")
      .then((blob) => {
        const file = new File([blob], pictureFileName(name), { type: "image/png" });
        const canShare = canShareFile(file);
        const way = saveWay({
          userAgent: navigator.userAgent,
          touchPoints: navigator.maxTouchPoints,
          canShare,
        });
        setPicture({ file, url: URL.createObjectURL(file), way, canShare });
      })
      .catch(fail);
  };

  const share = async () => {
    if (!picture) return;
    try {
      await navigator.share({ files: [picture.file] });
    } catch (error) {
      // Closing the share sheet is a choice, not a problem.
      if (error instanceof DOMException && error.name === "AbortError") return;
      setPicture(
        (current) =>
          current && { ...current, url: URL.createObjectURL(current.file), way: "elsewhere" },
      );
    }
  };

  const save = () => {
    if (!picture) return;
    if (picture.way === "share") {
      void share();
      return;
    }
    download(picture.file);
    setDownloaded(true);
  };

  const android = picture !== null && /Android/.test(navigator.userAgent);
  const onAndroid = android && picture.way === "download";
  const phoneBrowser = android ? "Chrome" : "Safari";

  return (
    <>
      {!picture && !failed && (
        <BoardPicture key={attempt} board={board} onReady={show} onFail={fail} />
      )}
      <Dialog open onOpenChange={(open) => !open && onClose()}>
        <DialogContent
          aria-describedby={undefined}
          className="max-h-[calc(100svh-2rem)] w-[calc(100%-2rem)] overflow-y-auto rounded-2xl sm:max-w-[400px]"
        >
          <DialogHeader>
            <DialogTitle className="font-display text-2xl font-medium">Save as picture</DialogTitle>
          </DialogHeader>
          {failed ? (
            <>
              <p role="alert" className="text-base text-foreground">
                A photo couldn't be included. Check your connection and try again.
              </p>
              <Button
                type="button"
                onClick={() => {
                  setFailed(false);
                  setAttempt((count) => count + 1);
                }}
              >
                Try again
              </Button>
            </>
          ) : (
            <>
              <div
                className="mx-auto aspect-[4/5] w-full overflow-hidden rounded-[3px] bg-lilac shadow-soft"
                style={{ maxWidth: "calc((100svh - 17rem) * 0.8)" }}
                aria-busy={!picture}
              >
                {picture && (
                  <img
                    src={picture.url}
                    alt={`Picture of ${name}`}
                    className="size-full animate-in fade-in duration-200"
                  />
                )}
              </div>
              {picture?.way === "elsewhere" ? (
                <p role="status" className="text-center text-base text-foreground">
                  Open this page in {phoneBrowser} to save it.
                </p>
              ) : (
                <>
                  <Button type="button" disabled={!picture} onClick={save}>
                    {picture ? "Save picture" : "Getting it ready"}
                  </Button>
                  {picture?.way === "share" && (
                    <p className="text-center text-base text-soft-ink">Choose "Save Image" next.</p>
                  )}
                  {onAndroid && picture.canShare && (
                    <Button type="button" variant="outline" onClick={() => void share()}>
                      Share
                    </Button>
                  )}
                  {onAndroid && downloaded && (
                    <p role="status" className="text-center text-base text-soft-ink">
                      Saved. Look in your photos.
                    </p>
                  )}
                </>
              )}
            </>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
