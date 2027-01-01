import { useContext, useEffect, useRef } from "react";

import { drawBoardPicture, loadBoardFonts } from "@/lib/board/picture";
import { BOARD_WIDTH, type Board } from "@/lib/board/types";
import { PhotoUrlsContext } from "@/lib/boards/photo-urls";

import { BoardPreview } from "./board-preview";

/** Tabs in the background get no frames, so there it only waits a moment. */
const nextFrame = () =>
  new Promise<void>((resolve) => {
    requestAnimationFrame(() => resolve());
    window.setTimeout(resolve, 200);
  });

type Props = {
  board: Board;
  onReady: (canvas: HTMLCanvasElement) => void;
  onFail: () => void;
};

/**
 * Lays a board out off the screen at full size and draws it once. Show it with a new
 * `key` to draw again. Needs to be inside a PhotoUrlsProvider.
 */
export function BoardPicture({ board, onReady, onFail }: Props) {
  const photos = useContext(PhotoUrlsContext);
  const layout = useRef<HTMLDivElement>(null);
  const report = useRef({ onReady, onFail });
  report.current = { onReady, onFail };

  useEffect(() => {
    let active = true;
    const make = async () => {
      await loadBoardFonts(board);
      // Gives writing inside shapes a moment to settle at its final size.
      await nextFrame();
      await nextFrame();
      if (!active || !layout.current || !photos) return;
      const canvas = await drawBoardPicture(board, layout.current, (src) => photos.load(src));
      if (active) report.current.onReady(canvas);
    };
    make().catch((error: unknown) => {
      console.error(error);
      if (active) report.current.onFail();
    });
    return () => {
      active = false;
    };
  }, [board, photos]);

  return (
    <div
      aria-hidden="true"
      inert
      className="pointer-events-none fixed left-[-20000px] top-0"
      style={{ width: BOARD_WIDTH }}
    >
      <div ref={layout}>
        <BoardPreview board={board} />
      </div>
    </div>
  );
}
