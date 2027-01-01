import { useEffect, useRef, useState } from "react";

import { BoardElementView } from "@/components/board/board-element";
import { BOARD_HEIGHT, BOARD_WIDTH, type Board } from "@/lib/board/types";

const ignore = () => {};

type Props = {
  board: Board;
  readable?: boolean;
  /** A photo that is turned over, so its front isn't showing. */
  turnedId?: string | null;
};

/** A picture of a board: the real board at any size, that can't be touched. */
export function BoardPreview({ board, readable = false, turnedId = null }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0);

  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    const measure = () => setScale(node.clientWidth / BOARD_WIDTH);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      aria-hidden={!readable}
      className="pointer-events-none relative aspect-[4/5] w-full select-none overflow-hidden rounded-[3px] shadow-soft outline outline-1 outline-border"
      style={{ backgroundColor: board.background }}
    >
      {scale > 0 && (
        <div
          style={{
            width: BOARD_WIDTH,
            height: BOARD_HEIGHT,
            transform: `scale(${scale})`,
            transformOrigin: "0 0",
          }}
        >
          {board.elements.map((element) => (
            <BoardElementView
              key={element.id}
              element={element}
              editing={false}
              turned={turnedId === element.id}
              registerNode={ignore}
              onTextCommit={ignore}
            />
          ))}
        </div>
      )}
    </div>
  );
}
