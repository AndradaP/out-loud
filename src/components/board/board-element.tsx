import {
  memo,
  useCallback,
  useLayoutEffect,
  useRef,
  type CSSProperties,
  type KeyboardEvent,
} from "react";

import { isUntouched } from "@/lib/board/board";
import { putCursor, readText } from "@/lib/board/caret";
import { writingFits } from "@/lib/board/fit";
import { BOARD_FONTS } from "@/lib/board/palette";
import { angleOf } from "@/lib/board/rotate";
import { alignOf, type BoardElement, type ShapeElement, type TextElement } from "@/lib/board/types";

import { PhotoView } from "./photo-view";
import { ShapeArt, SHAPE_TEXT_INSET } from "./shape-art";

export type Point = { x: number; y: number };

type Props = {
  element: BoardElement;
  editing: boolean;
  /** Where on the page the tap was that opened it for writing. */
  openedAt?: Point | undefined;
  /** A photo showing its back somewhere above this, so the front is hidden. */
  turned?: boolean;
  registerNode: (id: string, node: HTMLElement | null) => void;
  onTextCommit: (id: string, text: string) => void;
  onTextInput?: ((id: string, text: string) => void) | undefined;
};

/**
 * Puts the cursor in a text that has just been opened for writing: where it was tapped, so that
 * words can be added there. What the app wrote itself is selected, to be written over.
 */
function useStartEditing(
  ref: React.RefObject<HTMLElement | null>,
  editing: boolean,
  openedAt: Point | undefined,
) {
  const tapped = useRef(openedAt);
  tapped.current = openedAt;
  useLayoutEffect(() => {
    const node = ref.current;
    if (!editing || !node) return;
    if (!node.isContentEditable) node.contentEditable = "true";
    node.focus({ preventScroll: true });
    const range = document.createRange();
    range.selectNodeContents(node);
    const selection = window.getSelection();
    selection?.removeAllRanges();
    selection?.addRange(range);
    const at = tapped.current;
    if (at && !isUntouched(readText(node))) putCursor(node, at.x, at.y);
  }, [editing, ref]);
}

function leaveOnEscape(event: KeyboardEvent<HTMLElement>) {
  if (event.key === "Escape") event.currentTarget.blur();
}

function fontStyle(element: TextElement | ShapeElement): CSSProperties {
  const font = BOARD_FONTS[element.font];
  return { fontFamily: font.family, fontWeight: font.weight, color: element.color };
}

function TextView({
  element,
  editing,
  openedAt,
  onTextCommit,
  onTextInput,
}: Omit<Props, "registerNode"> & { element: TextElement }) {
  const ref = useRef<HTMLSpanElement>(null);
  useStartEditing(ref, editing, openedAt);

  return (
    <span
      key={editing ? "edit" : "view"}
      ref={ref}
      data-editing={editing ? "true" : undefined}
      contentEditable={editing ? "plaintext-only" : undefined}
      suppressContentEditableWarning
      spellCheck={false}
      onInput={(event) => onTextInput?.(element.id, readText(event.currentTarget))}
      onBlur={
        editing ? (event) => onTextCommit(element.id, readText(event.currentTarget)) : undefined
      }
      onKeyDown={editing ? leaveOnEscape : undefined}
      style={{
        backgroundColor: element.highlight ?? "transparent",
        boxDecorationBreak: "clone",
        WebkitBoxDecorationBreak: "clone",
        padding: "0.06em 0.28em",
        borderRadius: "0.12em",
        whiteSpace: "pre-wrap",
        overflowWrap: "anywhere",
        outline: "none",
        userSelect: editing ? "text" : "none",
        WebkitUserSelect: editing ? "text" : "none",
        cursor: editing ? "text" : undefined,
      }}
    >
      {element.text}
    </span>
  );
}

const MIN_FIT_SIZE = 10;

function ShapeText({
  element,
  editing,
  openedAt,
  onTextCommit,
  onTextInput,
}: Omit<Props, "registerNode"> & { element: ShapeElement }) {
  const boxRef = useRef<HTMLDivElement>(null);
  const ref = useRef<HTMLDivElement>(null);
  const align = alignOf(element);
  useStartEditing(ref, editing, openedAt);

  // Shrinks the writing until it fits, so it always stays inside the shape.
  const fit = useCallback(() => {
    const box = boxRef.current;
    const node = ref.current;
    if (!box || !node) return;
    let size = element.size;
    node.style.fontSize = `${size}px`;
    while (size > MIN_FIT_SIZE && !writingFits(node, box)) {
      size = Math.max(MIN_FIT_SIZE, size * 0.94);
      node.style.fontSize = `${size}px`;
    }
  }, [element.size]);

  useLayoutEffect(() => {
    fit();
    let active = true;
    void document.fonts?.ready.then(() => active && fit());
    return () => {
      active = false;
    };
  });

  return (
    <div
      ref={boxRef}
      className="absolute flex items-center justify-center overflow-hidden"
      style={{ inset: SHAPE_TEXT_INSET[element.shape] }}
    >
      <div
        key={editing ? "edit" : "view"}
        ref={ref}
        data-shape-text="true"
        data-editing={editing ? "true" : undefined}
        contentEditable={editing ? "plaintext-only" : undefined}
        suppressContentEditableWarning
        spellCheck={false}
        onInput={(event) => {
          fit();
          onTextInput?.(element.id, readText(event.currentTarget));
        }}
        onBlur={
          editing ? (event) => onTextCommit(element.id, readText(event.currentTarget)) : undefined
        }
        onKeyDown={editing ? leaveOnEscape : undefined}
        style={{
          ...fontStyle(element),
          maxWidth: "100%",
          minWidth: editing ? "1ch" : undefined,
          width: align === "center" ? undefined : "100%",
          textAlign: align,
          lineHeight: 1.2,
          whiteSpace: "pre-wrap",
          overflowWrap: "anywhere",
          outline: "none",
          userSelect: editing ? "text" : "none",
          WebkitUserSelect: editing ? "text" : "none",
          cursor: editing ? "text" : undefined,
        }}
      >
        {element.text}
      </div>
    </div>
  );
}

export const BoardElementView = memo(function BoardElementView({
  element,
  editing,
  openedAt,
  turned = false,
  registerNode,
  onTextCommit,
  onTextInput,
}: Props) {
  const { id } = element;
  const setNode = useCallback(
    (node: HTMLElement | null) => registerNode(id, node),
    [id, registerNode],
  );
  // Words are upright while they are being written.
  const angle = editing ? 0 : angleOf(element);
  const place: CSSProperties = {
    transform: `translate3d(${element.x}px, ${element.y}px, 0) rotate(${angle}deg)`,
    width: element.w,
  };
  const shared = {
    ref: setNode,
    "data-el-id": id,
    "data-type": element.type,
    className: "absolute left-0 top-0 cursor-grab",
  };

  if (element.type === "text") {
    return (
      <div
        {...shared}
        style={{
          ...place,
          ...fontStyle(element),
          fontSize: element.size,
          lineHeight: 1.32,
          textAlign: alignOf(element),
          padding: "0.12em 0",
        }}
      >
        <TextView
          element={element}
          editing={editing}
          openedAt={openedAt}
          onTextCommit={onTextCommit}
          onTextInput={onTextInput}
        />
      </div>
    );
  }

  if (element.type === "shape") {
    return (
      <div {...shared} style={{ ...place, height: element.h }}>
        <ShapeArt shape={element.shape} fill={element.fill} />
        <ShapeText
          element={element}
          editing={editing}
          openedAt={openedAt}
          onTextCommit={onTextCommit}
          onTextInput={onTextInput}
        />
      </div>
    );
  }

  return (
    <div
      {...shared}
      style={{
        ...place,
        height: element.h,
        visibility: turned ? "hidden" : undefined,
      }}
    >
      <PhotoView photo={element} />
    </div>
  );
});
