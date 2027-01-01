import { useLayoutEffect, useState } from "react";

import { groupBox } from "@/lib/board/group";
import { angleOf } from "@/lib/board/rotate";
import type { BoardElement, Handle } from "@/lib/board/types";

import { HandleDot } from "./handle-dot";

const CORNERS: Handle[] = ["nw", "ne", "sw", "se"];

/** Outlines everything selected, with one box around it all to resize it together. */
export function GroupBox({
  elements,
  nodes,
  scale,
}: {
  elements: BoardElement[];
  nodes: Map<string, HTMLElement>;
  scale: number;
}) {
  const [textHeights, setTextHeights] = useState<Record<string, number>>({});

  // A text's height depends on how it wraps, so it is read from the page after every change.
  useLayoutEffect(() => {
    const heights = Object.fromEntries(
      elements
        .filter(({ type }) => type === "text")
        .map(({ id }) => [id, nodes.get(id)?.offsetHeight ?? 0]),
    );
    setTextHeights((known) =>
      JSON.stringify(known) === JSON.stringify(heights) ? known : heights,
    );
  });

  if (elements.length === 0) return null;
  const px = 1 / scale;
  const items = elements.map((element) => ({
    id: element.id,
    angle: angleOf(element),
    box: {
      x: element.x,
      y: element.y,
      w: element.w,
      h: element.type === "text" ? (textHeights[element.id] ?? 0) : element.h,
    },
  }));
  const around = groupBox(items);

  return (
    <>
      {items.map(({ id, angle, box }) => (
        <div
          key={id}
          data-picked={id}
          className="absolute left-0 top-0"
          style={{
            transform: `translate3d(${box.x}px, ${box.y}px, 0) rotate(${angle}deg)`,
            width: box.w,
            height: box.h,
            outline: `${1.5 * px}px solid var(--plum)`,
          }}
        />
      ))}
      <div
        data-testid="group-box"
        className="absolute left-0 top-0"
        style={{
          transform: `translate3d(${around.x}px, ${around.y}px, 0)`,
          width: around.w,
          height: around.h,
          outline: `${1.5 * px}px dashed var(--plum)`,
        }}
      >
        {CORNERS.map((corner) => (
          <HandleDot
            key={corner}
            handle={corner}
            left={corner.includes("w") ? 0 : around.w}
            top={corner.includes("n") ? 0 : around.h}
            width={around.w}
            height={around.h}
            scale={scale}
          />
        ))}
      </div>
    </>
  );
}
