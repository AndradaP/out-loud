import { RotateCw } from "lucide-react";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent,
  type ReactNode,
} from "react";

import { nearestSpot, putCursor, readText } from "@/lib/board/caret";
import { dragCrop, type CropHandle } from "@/lib/board/crop";
import { angleOf, placeTurned, settleAngle, straightLine, turnVector } from "@/lib/board/rotate";
import {
  clampPosition,
  frameAround,
  resizeElementPatch,
  scaleElementPatch,
  settleOnCenter,
  type Lines,
} from "@/lib/board/geometry";
import {
  clampMove,
  groupBox,
  moveGroup,
  pickInside,
  resizeGroup,
  scaleGroup,
  type GroupItem,
  type Patches,
} from "@/lib/board/group";
import { newGrip, type Grip } from "@/lib/board/settle";
import { pickTapped } from "@/lib/board/tap";
import {
  BOARD_HEIGHT,
  BOARD_WIDTH,
  type Board,
  type BoardElement,
  type Box,
  type ElementPatch,
  type Handle,
  type PhotoElement,
} from "@/lib/board/types";
import { cn } from "@/lib/utils";

import { BoardElementView, type Point } from "./board-element";
import { CropBox } from "./crop-box";
import { GroupBox } from "./group-box";
import { HandleDot } from "./handle-dot";

type Props = {
  board: Board;
  selectedId: string | null;
  /** Everything selected together. None while there is just one thing, or nothing. */
  group: string[] | null;
  /** Whether a tap adds to what is selected, or takes away from it. */
  picking: boolean;
  editingId: string | null;
  /** The photo being cropped, if any. */
  croppingId: string | null;
  /** The photo that is turned over, if any, and its back. */
  turnedId: string | null;
  renderNote: (stage: { width: number; height: number }) => ReactNode;
  dropActive: boolean;
  onSelect: (id: string | null) => void;
  onSelectGroup: (ids: string[]) => void;
  onEdit: (id: string) => void;
  onCrop: (id: string | null) => void;
  onChange: (patches: Patches) => void;
  onTextCommit: (id: string, text: string) => void;
  onTextInput: (id: string, text: string) => void;
};

type Gesture =
  | {
      kind: "move";
      id: string;
      startX: number;
      startY: number;
      box: Box;
      moved: boolean;
      grips: { x: Grip; y: Grip };
      wasSelected: boolean;
      /** What a tap here selects instead, when the finger went down beside the element. */
      beside?: string;
      /** Whether it is being written in. A tap then only places the cursor. */
      writing?: boolean;
    }
  | {
      kind: "resize";
      id: string;
      handle: Handle;
      startX: number;
      startY: number;
      box: Box;
      size: number;
      angle: number;
    }
  | {
      kind: "rotate";
      id: string;
      angle: number;
      /** The middle of the element on the page, and where the finger started around it. */
      middleX: number;
      middleY: number;
      from: number;
      grip: Grip;
    }
  | {
      kind: "crop";
      id: string;
      handle: CropHandle;
      startX: number;
      startY: number;
      photo: PhotoElement;
    }
  | {
      kind: "pinch";
      id: string;
      startDistance: number;
      box: Box;
      size: number;
      angle: number;
      /** How the two fingers lay when the element started turning. */
      from: number;
      turning: boolean;
      grip: Grip;
    }
  | {
      kind: "group-move";
      /** What the finger went down on. */
      id: string;
      items: GroupItem[];
      startX: number;
      startY: number;
      moved: boolean;
      grips: { x: Grip; y: Grip };
      /** Whether a tap adds or takes away. Otherwise it selects only that. */
      picks: boolean;
    }
  | {
      kind: "group-resize";
      items: GroupItem[];
      handle: Handle;
      startX: number;
      startY: number;
    }
  | { kind: "group-pinch"; items: GroupItem[]; startDistance: number }
  | {
      /** Drawing a box around things, from an empty spot. */
      kind: "draw";
      startX: number;
      startY: number;
      moved: boolean;
      /** What was selected already and stays so. */
      kept: string[];
    };

/** With the lines that the element has settled on, if any. */
type Live = { patches: Patches; lines: Lines };

const hasTouch = () => window.matchMedia("(any-pointer: coarse)").matches;

const TAP_SLOP = 4;
const DOUBLE_TAP_MS = 400;
/** Pixels on the page from which something settles on a center line. */
const CENTER_REACH = 6;
/** How far two fingers twist before something turns, so that a pinch only changes the size. */
const TWIST_SLOP = 12;
const degrees = (x: number, y: number) => (Math.atan2(y, x) * 180) / Math.PI;
/** The shortest way round from one direction to another. */
const turnBetween = (from: number, to: number) => ((((to - from) % 360) + 540) % 360) - 180;
const sizeOf = (element: BoardElement) => (element.type === "photo" ? 0 : element.size);

export function BoardStage({
  board,
  selectedId,
  group,
  picking,
  editingId,
  croppingId,
  turnedId,
  renderNote,
  dropActive,
  onSelect,
  onSelectGroup,
  onEdit,
  onCrop,
  onChange,
  onTextCommit,
  onTextInput,
}: Props) {
  const stageRef = useRef<HTMLDivElement>(null);
  const nodes = useRef(new Map<string, HTMLElement>());
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const gesture = useRef<Gesture | null>(null);
  const liveRef = useRef<Live | null>(null);
  const frame = useRef(0);
  const lastTap = useRef<{ id: string; time: number } | null>(null);
  const [scale, setScale] = useState(0);
  const [live, setLive] = useState<Live | null>(null);
  const [rotating, setRotating] = useState(false);

  const openedAt = useRef<Point | undefined>(undefined);
  const [drawn, setDrawn] = useState<Box | null>(null);

  const latest = useRef({ board, selectedId, editingId, scale });
  latest.current = { board, selectedId, editingId, scale };

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const measure = () => setScale(stage.clientWidth / BOARD_WIDTH);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(stage);
    return () => observer.disconnect();
  }, []);

  useEffect(() => () => cancelAnimationFrame(frame.current), []);

  const registerNode = useCallback((id: string, node: HTMLElement | null) => {
    if (node) nodes.current.set(id, node);
    else nodes.current.delete(id);
  }, []);

  const elements = useMemo(
    () =>
      live
        ? board.elements.map((element) => {
            const patch = live.patches[element.id];
            return patch ? ({ ...element, ...patch } as BoardElement) : element;
          })
        : board.elements,
    [board.elements, live],
  );

  /** The element as it looks right now, including a move or resize still under way. */
  const current = (id: string): BoardElement | undefined => {
    const element = latest.current.board.elements.find((item) => item.id === id);
    if (!element) return undefined;
    const patch = liveRef.current?.patches[id];
    return patch ? ({ ...element, ...patch } as BoardElement) : element;
  };

  const boxOf = (element: BoardElement): Box => ({
    x: element.x,
    y: element.y,
    w: element.w,
    h:
      element.type === "text"
        ? (nodes.current.get(element.id)?.offsetHeight ?? element.size * 1.5)
        : element.h,
  });

  /** How high a text becomes at another width or size, which depends on how it wraps. */
  const textHeight = (id: string, width: number, size?: number) => {
    const node = nodes.current.get(id);
    if (!node) return 0;
    node.style.width = `${width}px`;
    if (size) node.style.fontSize = `${size}px`;
    return node.offsetHeight;
  };

  /** As it can be tapped. Of a text only the words show, unless it has none. */
  const tappable = (element: BoardElement) => {
    const box = boxOf(element);
    const words =
      element.type === "text" ? nodes.current.get(element.id)?.querySelector("span") : undefined;
    const shows = words?.offsetWidth
      ? {
          x: box.x + words.offsetLeft,
          y: box.y + words.offsetTop,
          w: words.offsetWidth,
          h: words.offsetHeight,
        }
      : undefined;
    return { id: element.id, box, angle: angleOf(element), shows };
  };

  const itemsOf = (ids: string[]): GroupItem[] =>
    ids.flatMap((id) => {
      const element = current(id);
      if (!element) return [];
      const { type } = element;
      return [{ id, type, box: boxOf(element), size: sizeOf(element), angle: angleOf(element) }];
    });

  const showLive = (id: string, patch: ElementPatch, lines: Lines = {}) =>
    showLiveGroup({ [id]: patch }, lines);

  const showLiveGroup = (patches: Patches, lines: Lines = {}) => {
    liveRef.current = { patches, lines };
    if (frame.current) return;
    frame.current = requestAnimationFrame(() => {
      frame.current = 0;
      setLive(liveRef.current);
    });
  };

  const pinchDistance = () => {
    const [a, b] = [...pointers.current.values()];
    return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0;
  };

  const pinchAngle = () => {
    const [a, b] = [...pointers.current.values()];
    return a && b ? degrees(b.x - a.x, b.y - a.y) : 0;
  };

  const writingField = () =>
    stageRef.current?.querySelector<HTMLElement>('[data-editing="true"]') ?? null;

  const stopWriting = () => {
    const id = latest.current.editingId;
    const field = writingField();
    if (!id || !field) return;
    // A phone can put the keyboard away without telling the text, which then has nothing to leave.
    if (document.activeElement === field) field.blur();
    else onTextCommit(id, readText(field));
  };

  /** The element being written in, if this is on it or close enough to be meant for it. */
  const besideWriting = ({ clientX, clientY }: { clientX: number; clientY: number }) => {
    const id = latest.current.editingId;
    const element = id ? current(id) : undefined;
    if (!element) return undefined;
    const unit = latest.current.scale || 1;
    const box = boxOf(element);
    const touch = hasTouch();
    const frame = frameAround(box.w, box.h, touch ? TOUCH_FRAME / unit : 0);
    const room = touch ? TOUCH_ROOM / unit : 0;
    const at = onBoard(clientX, clientY);
    const [left, top] = [box.x + frame.x - room, box.y + frame.y - room];
    const inside =
      at.x >= left &&
      at.x <= left + frame.w + 2 * room &&
      at.y >= top &&
      at.y <= top + frame.h + 2 * room;
    return inside ? element : undefined;
  };

  /** Where a place on a tilted element ends up on the page once it is upright for writing. */
  const asUpright = (element: BoardElement, x: number, y: number): Point => {
    const { left = 0, top = 0 } = stageRef.current?.getBoundingClientRect() ?? {};
    const unit = latest.current.scale;
    const box = boxOf(element);
    const middle = { x: left + (box.x + box.w / 2) * unit, y: top + (box.y + box.h / 2) * unit };
    const from = turnVector(x - middle.x, y - middle.y, -angleOf(element));
    return { x: middle.x + from.x, y: middle.y + from.y };
  };

  const handlePointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    const target = event.target as HTMLElement;
    if (target.closest('[data-editing="true"]')) return;

    const stage = stageRef.current;
    if (!stage) return;
    // The first finger down means no other is, even if the page never heard one being lifted.
    if (event.isPrimary) letGo();
    const written = pointers.current.size === 0 ? besideWriting(event) : undefined;
    if (latest.current.editingId && !written) stopWriting();
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    try {
      stage.setPointerCapture(event.pointerId);
    } catch {
      // The pointer is already gone; the gesture simply won't start.
    }

    if (pointers.current.size === 2) {
      stopWriting();
      const before = gesture.current;
      if (group) {
        const items = itemsOf(group);
        // A box half drawn is let go of, not turned into a pinch.
        gesture.current =
          items.length > 0 && !(before?.kind === "draw" && before.moved)
            ? { kind: "group-pinch", items, startDistance: Math.max(1, pinchDistance()) }
            : null;
        setDrawn(null);
        return;
      }
      const id = before && "id" in before ? before.id : latest.current.selectedId;
      setDrawn(null);
      const element = id ? current(id) : undefined;
      gesture.current = element
        ? {
            kind: "pinch",
            id: element.id,
            startDistance: Math.max(1, pinchDistance()),
            box: boxOf(element),
            size: sizeOf(element),
            angle: angleOf(element),
            from: pinchAngle(),
            turning: false,
            grip: newGrip(),
          }
        : null;
      return;
    }
    if (pointers.current.size > 2) return;

    if (written) {
      gesture.current = {
        kind: "move",
        id: written.id,
        startX: event.clientX,
        startY: event.clientY,
        box: boxOf(written),
        moved: false,
        grips: { x: newGrip(), y: newGrip() },
        wasSelected: true,
        writing: true,
      };
      return;
    }

    const start = { startX: event.clientX, startY: event.clientY };
    const handle = target.closest<HTMLElement>("[data-handle]")?.dataset["handle"] as
      Handle | undefined;
    if (croppingId) {
      if (target.closest("[data-crop-around]")) {
        gesture.current = null;
        onCrop(null);
        return;
      }
      const edge = target.closest<HTMLElement>("[data-crop-handle]")?.dataset["cropHandle"] as
        CropHandle | undefined;
      const photo = current(croppingId);
      if (edge && photo?.type === "photo") {
        gesture.current = { kind: "crop", id: photo.id, handle: edge, ...start, photo };
        return;
      }
    }

    if (handle && group) {
      gesture.current = { kind: "group-resize", items: itemsOf(group), handle, ...start };
      return;
    }

    const selected = latest.current.selectedId;
    const selectedElement = selected ? current(selected) : undefined;
    if (selectedElement && target.closest("[data-rotate]")) {
      const { left, top } = stage.getBoundingClientRect();
      const unit = latest.current.scale;
      const box = boxOf(selectedElement);
      const middleX = left + (box.x + box.w / 2) * unit;
      const middleY = top + (box.y + box.h / 2) * unit;
      gesture.current = {
        kind: "rotate",
        id: selectedElement.id,
        angle: angleOf(selectedElement),
        middleX,
        middleY,
        from: degrees(event.clientX - middleX, event.clientY - middleY),
        grip: newGrip(),
      };
      setRotating(true);
      return;
    }
    if (handle && selectedElement) {
      gesture.current = {
        kind: "resize",
        id: selectedElement.id,
        handle,
        ...start,
        box: boxOf(selectedElement),
        size: sizeOf(selectedElement),
        angle: angleOf(selectedElement),
      };
      return;
    }

    // The room around something small moves it, even over another thing, which a tap still selects.
    const onRoom = Boolean(target.closest("[data-room]"));
    const seen = onRoom
      ? document
          .elementsFromPoint(event.clientX, event.clientY)
          .map((node) => node.closest<HTMLElement>("[data-el-id]"))
          .find((node) => node && stage.contains(node))
      : target.closest<HTMLElement>("[data-el-id]");
    const under =
      event.pointerType === "mouse" || turnedId
        ? seen?.dataset["elId"]
        : pickTapped(
            latest.current.board.elements.map(tappable),
            onBoard(event.clientX, event.clientY),
            TOUCH_FRAME / latest.current.scale,
          );
    const picks = picking || event.shiftKey || event.metaKey || event.ctrlKey;
    const id = onRoom && !picks && selected ? selected : under;
    const element = id ? current(id) : undefined;
    const together = group ?? (selected ? [selected] : []);
    if (element && (picks || group?.includes(element.id))) {
      const ids = together.includes(element.id) ? together : [...together, element.id];
      gesture.current = {
        kind: "group-move",
        id: element.id,
        items: itemsOf(ids),
        ...start,
        moved: false,
        grips: { x: newGrip(), y: newGrip() },
        picks,
      };
      return;
    }
    if (element) {
      gesture.current = {
        kind: "move",
        id: element.id,
        ...start,
        box: boxOf(element),
        moved: false,
        grips: { x: newGrip(), y: newGrip() },
        wasSelected: selected === element.id,
        ...(under && under !== element.id && { beside: under }),
      };
      latest.current.selectedId = element.id;
      onSelect(element.id);
      return;
    }

    gesture.current = { kind: "draw", ...start, moved: false, kept: picks ? together : [] };
    // A group stays until the finger is lifted, because a second one may come to pinch it.
    if (picks || group) return;
    latest.current.selectedId = null;
    onSelect(null);
  };

  /** A place on the page, as a place on the board. */
  const onBoard = (x: number, y: number) => {
    const { left = 0, top = 0 } = stageRef.current?.getBoundingClientRect() ?? {};
    const unit = latest.current.scale || 1;
    return { x: (x - left) / unit, y: (y - top) / unit };
  };

  const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (!pointers.current.has(event.pointerId)) return;
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    const active = gesture.current;
    const unit = latest.current.scale || 1;
    if (!active) return;

    if (active.kind === "pinch") {
      const element = current(active.id);
      if (!element) return;
      const factor = pinchDistance() / active.startDistance;
      const patch = scaleElementPatch(element.type, active.box, active.size, factor);
      let lines: Lines = {};
      const twist = turnBetween(active.from, pinchAngle());
      if (!active.turning && Math.abs(twist) > TWIST_SLOP) {
        active.turning = true;
        active.from = pinchAngle();
      } else if (active.turning) {
        patch.angle = settleAngle(active.angle + twist, active.grip);
        lines = straightLine(active.box, patch.angle);
      }
      showLive(active.id, patch, lines);
      return;
    }

    if (active.kind === "group-pinch") {
      const box = groupBox(active.items);
      const middle = { x: box.x + box.w / 2, y: box.y + box.h / 2 };
      showLiveGroup(scaleGroup(active.items, middle, pinchDistance() / active.startDistance));
      return;
    }

    if (active.kind === "rotate") {
      const to = degrees(event.clientX - active.middleX, event.clientY - active.middleY);
      const element = current(active.id);
      if (!element) return;
      const turned = active.angle + turnBetween(active.from, to);
      const angle = settleAngle(turned, active.grip, event.shiftKey);
      showLive(active.id, { angle }, straightLine(boxOf(element), angle));
      return;
    }

    const dx = event.clientX - active.startX;
    const dy = event.clientY - active.startY;

    if (active.kind === "group-resize") {
      showLiveGroup(resizeGroup(active.items, active.handle, dx / unit, dy / unit));
      return;
    }

    if (active.kind === "group-move" || active.kind === "draw") {
      if (!active.moved) {
        if (Math.hypot(dx, dy) < TAP_SLOP) return;
        active.moved = true;
        if (active.kind === "group-move") onSelectGroup(active.items.map(({ id }) => id));
      }
    }

    if (active.kind === "group-move") {
      const box = groupBox(active.items);
      const move = clampMove(active.items, dx / unit, dy / unit);
      const at = { x: box.x + move.x, y: box.y + move.y };
      const { x, y, lines } = settleOnCenter(at, box, CENTER_REACH / unit, active.grips);
      showLiveGroup(moveGroup(active.items, x - box.x, y - box.y), lines);
      return;
    }

    if (active.kind === "draw") {
      const from = onBoard(active.startX, active.startY);
      const to = onBoard(event.clientX, event.clientY);
      setDrawn({
        x: Math.min(from.x, to.x),
        y: Math.min(from.y, to.y),
        w: Math.abs(to.x - from.x),
        h: Math.abs(to.y - from.y),
      });
      const inside = pickInside(itemsOf(board.elements.map(({ id }) => id)), from, to);
      onSelectGroup([...new Set([...active.kept, ...inside])]);
      return;
    }

    if (active.kind === "move") {
      if (!active.moved) {
        if (Math.hypot(dx, dy) < TAP_SLOP) return;
        active.moved = true;
        if (active.writing) stopWriting();
      }
      const at = clampPosition(active.box.x + dx / unit, active.box.y + dy / unit, active.box);
      const reach = CENTER_REACH / unit;
      const { x, y, lines } = settleOnCenter(at, active.box, reach, active.grips);
      showLive(active.id, { x, y }, lines);
      return;
    }

    if (active.kind === "crop") {
      showLive(active.id, dragCrop(active.photo, active.handle, dx / unit, dy / unit));
      return;
    }

    const element = current(active.id);
    if (!element) return;
    const pull = turnVector(dx / unit, dy / unit, -active.angle);
    const patch = resizeElementPatch(
      element.type,
      active.box,
      active.size,
      active.handle,
      pull.x,
      pull.y,
      event.shiftKey,
    );
    if (active.angle !== 0) {
      const next = { ...active.box, ...patch };
      if (element.type === "text") next.h = textHeight(active.id, next.w, patch.size);
      const { x, y } = placeTurned(active.box, next, active.angle);
      Object.assign(patch, { x, y });
    }
    showLive(active.id, patch);
  };

  const finish = (event: PointerEvent<HTMLDivElement>, cancelled: boolean) => {
    if (!pointers.current.delete(event.pointerId)) return;
    const stage = stageRef.current;
    if (stage?.hasPointerCapture(event.pointerId)) stage.releasePointerCapture(event.pointerId);
    settle(event, cancelled);
  };

  /** Ends whatever is still going on, for when the page didn't hear a finger being lifted. */
  const letGo = () => {
    if (pointers.current.size === 0) return;
    pointers.current.clear();
    settle({ clientX: 0, clientY: 0 }, true);
  };
  const letGoRef = useRef(letGo);
  letGoRef.current = letGo;

  useEffect(() => {
    const leave = () => letGoRef.current();
    // Runs after the lifting itself, which normally leaves nothing to do here.
    const lifted = (event: TouchEvent) => event.touches.length === 0 && setTimeout(leave);
    const hidden = () => document.hidden && leave();
    window.addEventListener("blur", leave);
    document.addEventListener("visibilitychange", hidden);
    window.addEventListener("touchend", lifted, true);
    window.addEventListener("touchcancel", lifted, true);
    return () => {
      window.removeEventListener("blur", leave);
      document.removeEventListener("visibilitychange", hidden);
      window.removeEventListener("touchend", lifted, true);
      window.removeEventListener("touchcancel", lifted, true);
    };
  }, []);

  const settle = (event: { clientX: number; clientY: number }, cancelled: boolean) => {
    const active = gesture.current;
    if (!active) return;
    gesture.current = null;
    setRotating(false);
    setDrawn(null);
    cancelAnimationFrame(frame.current);
    frame.current = 0;
    const pending = liveRef.current;
    liveRef.current = null;

    if (active.kind === "move" && !active.moved) {
      if (cancelled) return;
      if (active.writing) {
        const field = writingField();
        if (field) putCursor(field, event.clientX, event.clientY);
        return;
      }
      if (active.beside) {
        onSelect(active.beside);
        return;
      }
      const now = performance.now();
      const previous = lastTap.current;
      const doubleTap = previous?.id === active.id && now - previous.time < DOUBLE_TAP_MS;
      lastTap.current = { id: active.id, time: now };
      const element = current(active.id);
      if (!element) return;
      if (element.type === "photo") {
        if (doubleTap) onCrop(active.id);
        return;
      }
      if (doubleTap || (element.type === "text" && active.wasSelected)) {
        openedAt.current = asUpright(element, event.clientX, event.clientY);
        onEdit(active.id);
      }
      return;
    }

    if (active.kind === "group-move" && !active.moved) {
      if (cancelled) return;
      if (!active.picks) onSelect(active.id);
      else {
        const ids = group ?? (latest.current.selectedId ? [latest.current.selectedId] : []);
        onSelectGroup(
          ids.includes(active.id) ? ids.filter((id) => id !== active.id) : [...ids, active.id],
        );
      }
      return;
    }
    if (active.kind === "draw") {
      // Letting go of something and tapping it again is not a double tap.
      lastTap.current = null;
      if (!active.moved && !cancelled && !picking && active.kept.length === 0) onSelect(null);
      return;
    }

    if (pending) onChange(pending.patches);
    setLive(null);
  };

  const selected = elements.find((element) => element.id === selectedId);
  const together = group ? elements.filter(({ id }) => group.includes(id)) : [];
  const layer = {
    width: BOARD_WIDTH,
    height: BOARD_HEIGHT,
    transform: `scale(${scale})`,
    transformOrigin: "0 0",
  };

  return (
    <div
      ref={stageRef}
      data-testid="board"
      data-ready={scale > 0 ? "true" : undefined}
      className="relative shrink-0 touch-none select-none"
      style={{ width: "min(100cqw, 80cqh)", aspectRatio: "4 / 5" }}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={(event) => finish(event, false)}
      onPointerCancel={(event) => finish(event, true)}
      onMouseDown={(event) => {
        // Otherwise a click beside the words takes the cursor out of them.
        const onWords = (event.target as HTMLElement).closest('[data-editing="true"]');
        if (!onWords && besideWriting(event)) event.preventDefault();
      }}
      onClick={(event) => {
        // Just above or below the letters, some browsers go to the start or the end.
        const field = (event.target as HTMLElement).closest<HTMLElement>('[data-editing="true"]');
        if (!field || event.detail !== 1 || !window.getSelection()?.isCollapsed) return;
        if (nearestSpot(field, event.clientX, event.clientY)?.level) return;
        putCursor(field, event.clientX, event.clientY);
      }}
    >
      <div
        className={cn(
          "absolute inset-0 overflow-hidden rounded-[3px] shadow-soft outline outline-1 outline-border transition-[background-color,outline-color] duration-200 ease-out",
          dropActive && "outline-2 outline-primary",
        )}
        style={{ backgroundColor: board.background }}
      >
        <div
          className={cn("transition-opacity duration-200", scale ? "opacity-100" : "opacity-0")}
          style={layer}
        >
          {elements.map((element) => (
            <BoardElementView
              key={element.id}
              element={element}
              editing={editingId === element.id}
              openedAt={editingId === element.id ? openedAt.current : undefined}
              turned={turnedId === element.id}
              registerNode={registerNode}
              onTextCommit={onTextCommit}
              onTextInput={onTextInput}
            />
          ))}
        </div>
      </div>

      {live?.lines.x !== undefined && (
        <GuideLine
          className="inset-y-0 w-px -translate-x-1/2"
          at={{ left: live.lines.x * scale }}
        />
      )}
      {live?.lines.y !== undefined && (
        <GuideLine className="inset-x-0 h-px -translate-y-1/2" at={{ top: live.lines.y * scale }} />
      )}

      {turnedId &&
        scale > 0 &&
        renderNote({ width: BOARD_WIDTH * scale, height: BOARD_HEIGHT * scale })}

      {scale > 0 && (together.length > 0 || drawn) && (
        <div className="pointer-events-none absolute left-0 top-0" style={layer}>
          <GroupBox elements={together} nodes={nodes.current} scale={scale} />
          {drawn && (
            <div
              className="absolute bg-primary/10"
              style={{
                left: drawn.x,
                top: drawn.y,
                width: drawn.w,
                height: drawn.h,
                outline: `${1 / scale}px solid var(--plum)`,
              }}
            />
          )}
        </div>
      )}

      {selected && !turnedId && scale > 0 && (
        <div className="pointer-events-none absolute left-0 top-0" style={layer}>
          {selected.type === "photo" && croppingId === selected.id ? (
            <CropBox photo={selected} scale={scale} />
          ) : (
            <SelectionBox
              element={selected}
              nodes={nodes.current}
              scale={scale}
              editing={editingId === selected.id}
              rotating={rotating}
            />
          )}
        </div>
      )}
    </div>
  );
}

/** Its pale edge keeps it visible on dark photos and backgrounds. */
function GuideLine({ className, at }: { className: string; at: CSSProperties }) {
  return (
    <div
      data-guide-line="true"
      aria-hidden="true"
      style={at}
      className={cn(
        "pointer-events-none absolute bg-primary shadow-[0_0_0_1px_rgb(255_255_255/0.7)]",
        className,
      )}
    />
  );
}

const CORNERS: Handle[] = ["nw", "ne", "sw", "se"];
/** Pixels on the page, whatever size the board is. */
const ROTATE_GAP = 30;
const ROTATE_HIT = 40;
/** A finger covers more than a mouse, so there everything lies further apart. */
const TOUCH_ROTATE_GAP = 42;
const TOUCH_FRAME = 44;
/** How far around a frame that is larger than its element a finger still moves it. */
const TOUCH_ROOM = 8;
const SIDES_ROOM = 32;
const SIDES: Handle[] = ["w", "e"];

function SelectionBox({
  element,
  nodes,
  scale,
  editing,
  rotating,
}: {
  element: BoardElement;
  nodes: Map<string, HTMLElement>;
  scale: number;
  editing: boolean;
  rotating: boolean;
}) {
  const [textHeight, setTextHeight] = useState(0);
  const isText = element.type === "text";

  // A text's height depends on how it wraps, so it is read from the page.
  useLayoutEffect(() => {
    const node = nodes.get(element.id);
    if (!isText || !node) return;
    const measure = () => setTextHeight(node.offsetHeight);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, [isText, element.id, nodes]);

  const height = element.type === "text" ? textHeight : element.h;
  const px = 1 / scale;
  // On a small text the middle dots would sit on top of the corner ones.
  const roomForSides = height * scale >= SIDES_ROOM;
  const handles = isText && roomForSides ? [...CORNERS, ...SIDES] : CORNERS;
  const angle = editing ? 0 : angleOf(element);
  const touch = hasTouch();
  const frame = frameAround(element.w, height, touch && !editing ? TOUCH_FRAME * px : 0);
  const roomy = frame.w > element.w || frame.h > height;
  const gap = (touch ? TOUCH_ROTATE_GAP : ROTATE_GAP) * px;

  // Below the element, or wherever else it stays on the board. It keeps its side while it is
  // dragged, so it doesn't jump away from under a finger.
  const place = useRef(0);
  if (!rotating) {
    const away = frame.h / 2 + gap;
    // Inside only where it leaves enough to move the element by.
    const places = [away, -away, ...(frame.h > 4 * gap ? [frame.h / 2 - gap] : [])];
    place.current =
      places.find((y) => {
        const at = turnVector(0, y, angle);
        const [x, down] = [element.x + element.w / 2 + at.x, element.y + height / 2 + at.y];
        return x > 0 && x < BOARD_WIDTH && down > 0 && down < BOARD_HEIGHT;
      }) ?? away;
  }

  return (
    <div
      className="absolute left-0 top-0"
      style={{
        transform: `translate3d(${element.x + frame.x}px, ${element.y + frame.y}px, 0) rotate(${angle}deg)`,
        width: frame.w,
        height: frame.h,
        outline: `${1.5 * px}px solid var(--plum)`,
      }}
    >
      {roomy && (
        <div
          data-room="true"
          className="pointer-events-auto absolute"
          style={{ inset: -TOUCH_ROOM * px }}
        />
      )}
      {!editing &&
        handles.map((handle) => (
          <HandleDot
            key={handle}
            handle={handle}
            left={handle.includes("w") ? 0 : frame.w}
            top={handle.length === 1 ? frame.h / 2 : handle.includes("n") ? 0 : frame.h}
            width={frame.w}
            height={frame.h}
            scale={scale}
            angle={angle}
          />
        ))}
      {!editing && (
        <div
          data-rotate="true"
          title="Drag to rotate"
          className="pointer-events-auto absolute flex cursor-grab items-center justify-center active:cursor-grabbing"
          style={{
            left: frame.w / 2 - (ROTATE_HIT * px) / 2,
            top: frame.h / 2 + place.current - (ROTATE_HIT * px) / 2,
            width: ROTATE_HIT * px,
            height: ROTATE_HIT * px,
          }}
        >
          <div
            className="flex items-center justify-center rounded-full bg-card text-primary"
            style={{ width: 26 * px, height: 26 * px, border: `${1.5 * px}px solid var(--plum)` }}
          >
            <RotateCw
              style={{ width: 14 * px, height: 14 * px }}
              strokeWidth={2.25}
              aria-hidden="true"
            />
          </div>
        </div>
      )}
    </div>
  );
}
