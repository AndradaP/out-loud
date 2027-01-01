import { Link } from "@tanstack/react-router";
import {
  ArrowLeft,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Redo2,
  SquareDashedMousePointer,
  Undo2,
} from "lucide-react";
import { useCallback, useEffect, useRef, useState, type DragEvent, type ReactNode } from "react";
import { flushSync } from "react-dom";

import { Button } from "@/components/ui/button";
import { Drawer, DrawerContent, DrawerDescription, DrawerTitle } from "@/components/ui/drawer";
import { usePhotoSearch } from "@/hooks/use-photo-search";
import {
  addElement,
  createPhoto,
  createShape,
  createText,
  moveLayer,
  removeElement,
  setBackground,
  updateElement,
} from "@/lib/board/board";
import { clampMove, moveGroup, type Patches } from "@/lib/board/group";
import {
  amendHistory,
  commitHistory,
  createHistory,
  redoHistory,
  undoHistory,
} from "@/lib/board/history";
import { hasWords, type Note, type Notes } from "@/lib/board/notes";
import { BOARD_COLORS } from "@/lib/board/palette";
import { offersPasteButton, pastedPictures } from "@/lib/board/paste";
import {
  PHOTO_ACCEPT,
  PhotoError,
  preparePhoto,
  type PhotoProblem,
  type PreparedPhoto,
} from "@/lib/board/photos";
import type { Board, ElementPatch, ShapeKind } from "@/lib/board/types";
import { fetchFoundPhoto, FetchPhotoError, type FoundPhoto } from "@/lib/photo-search/pixabay";
import { cn } from "@/lib/utils";

import { BoardStage } from "./board-stage";
import { ElementToolbar } from "./element-toolbar";
import { GroupToolbar } from "./group-toolbar";
import { NoteCard } from "./note-card";
import { NoteWriter } from "./note-writer";
import { TipsButton, TipsCard } from "./tips";
import { ToolsPanel } from "./tools-panel";

const PROBLEM_MESSAGES: Record<PhotoProblem, string> = {
  type: "That file can't be used. Try a JPG, PNG, WebP or HEIC photo.",
  size: "That photo is too big. Try one under 25 MB.",
  unreadable: "That photo couldn't be opened. Try another one.",
};

function isTyping(target: EventTarget | null) {
  if (!(target instanceof HTMLElement)) return false;
  return target.isContentEditable || target.tagName === "INPUT" || target.tagName === "TEXTAREA";
}

type Props = {
  initialBoard: Board;
  /** Called with every change, including words still being typed. */
  onBoardChange: (board: Board) => void;
  /** Keeps an uploaded photo safe and returns the `src` to use for it. */
  onAddPhoto: (photo: PreparedPhoto) => Promise<string>;
  notes: Notes;
  onWriteNote: (photoId: string, note: Note) => void;
  /** Shown once when the editor opens. */
  notice?: string | undefined;
  /** The board's name and its menu, shown while nothing is selected. */
  name?: ReactNode;
  /** Saving status and buttons, at the end of the top row. `busy` while photos are added. */
  actions?: (busy: boolean) => ReactNode;
};

export function BoardEditor({
  initialBoard,
  onBoardChange,
  onAddPhoto,
  notes,
  onWriteNote,
  notice,
  name,
  actions,
}: Props) {
  const [history, setHistory] = useState(() => createHistory(initialBoard));
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  /** Selecting several things by tapping them, one after the other. */
  const [picking, setPicking] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [cropId, setCropId] = useState<string | null>(null);
  const [turned, setTurned] = useState<{ id: string; open: boolean } | null>(null);
  const [panelOpen, setPanelOpen] = useState(true);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [pasteButton] = useState(offersPasteButton);
  const [tipsOpen, setTipsOpen] = useState(false);
  const [dropActive, setDropActive] = useState(false);
  const [status, setStatus] = useState<{ text: string; busy: boolean } | null>(
    notice ? { text: notice, busy: false } : null,
  );
  const search = usePhotoSearch();
  const fileInput = useRef<HTMLInputElement>(null);
  const editTracked = useRef(false);

  const board = history.present;
  const setSelectedId = useCallback((id: string | null) => {
    setSelectedIds(id ? [id] : []);
    setPicking(false);
  }, []);
  // Undo can take away something that was selected.
  const chosen = selectedIds.filter((id) => board.elements.some((element) => element.id === id));
  const group = picking || chosen.length > 1 ? chosen : null;
  const selectedId = group ? null : (chosen[0] ?? null);
  const selectedIndex = board.elements.findIndex((element) => element.id === selectedId);
  const selected = board.elements[selectedIndex];
  const croppingId = selected?.type === "photo" && cropId === selected.id ? cropId : null;

  // Choosing anything else finishes the crop, and turns a photo face up.
  useEffect(() => {
    if (cropId && cropId !== selectedId) setCropId(null);
    if (turned && turned.id !== selectedId) setTurned(null);
  }, [cropId, turned, selectedId]);

  const turnedPhoto = selected?.type === "photo" && turned?.id === selected.id ? selected : null;
  const turnBack = () => setTurned((now) => now && { ...now, open: false });
  const removeCard = useCallback(() => setTurned(null), []);

  const change = useCallback((update: (board: Board) => Board, continued = false) => {
    const record = continued ? amendHistory : commitHistory;
    setHistory((current) => record(current, update(current.present)));
    if (!editTracked.current) {
      editTracked.current = true;
      window.__lovableEvents?.track?.("project.board_editing_started", {
        is_owner: window.localStorage.getItem("out-loud-owner") === "1",
      });
    }
  }, []);

  useEffect(() => onBoardChange(board), [board, onBoardChange]);

  // Words are kept safe while they are typed, without filling up undo with every letter.
  const keepTyping = useCallback(
    (id: string, text: string) => {
      if (text.trim() !== "") onBoardChange(updateElement(board, id, { text }));
    },
    [board, onBoardChange],
  );

  const undo = useCallback(() => setHistory(undoHistory), []);
  const redo = useCallback(() => setHistory(redoHistory), []);

  const changeElement = useCallback(
    (id: string, patch: ElementPatch, continued = false) =>
      change((current) => updateElement(current, id, patch), continued),
    [change],
  );

  const changeElements = useCallback(
    (patches: Patches) =>
      change((current) =>
        Object.entries(patches).reduce(
          (next, [id, patch]) => updateElement(next, id, patch),
          current,
        ),
      ),
    [change],
  );

  const deleteElements = useCallback(
    (ids: string[]) => {
      change((current) => ids.reduce(removeElement, current));
      setSelectedId(null);
      setEditingId(null);
    },
    [change, setSelectedId],
  );

  const commitText = useCallback(
    (id: string, text: string) => {
      setEditingId((current) => (current === id ? null : current));
      change((current) => {
        const element = current.elements.find((item) => item.id === id);
        // A text box left empty has nothing to show, so it is cleared away.
        if (element?.type === "text" && text.trim() === "") return removeElement(current, id);
        return updateElement(current, id, { text });
      });
    },
    [change],
  );

  /** Carries on from what is selected, if anything, so the next taps add to it. */
  const selectSeveral = () => {
    if (group) return setSelectedId(null);
    // Finishes any writing first.
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    setCropId(null);
    setTurned(null);
    setPicking(true);
  };

  const addText = () => {
    const id = crypto.randomUUID();
    // The open drawer holds on to the cursor, so it goes first. All of it happens within the tap,
    // because an iPhone only brings up its keyboard then.
    flushSync(() => setDrawerOpen(false));
    flushSync(() => {
      change((current) => addElement(current, createText(id, current.background)));
      setSelectedId(id);
      setEditingId(id);
    });
  };

  const addShape = (shape: ShapeKind) => {
    const id = crypto.randomUUID();
    change((current) => addElement(current, createShape(id, shape)));
    setSelectedId(id);
    setDrawerOpen(false);
  };

  const addFoundPhoto = async (found: FoundPhoto) => {
    setDrawerOpen(false);
    setStatus({ text: "Adding photo", busy: true });
    try {
      const photo = await preparePhoto(await fetchFoundPhoto(found));
      const src = await onAddPhoto(photo);
      const id = crypto.randomUUID();
      change((current) => {
        const searched = current.elements.filter(
          (element) => element.type === "photo" && element.credit,
        );
        const element = createPhoto(id, src, photo.width, photo.height, searched.length);
        return addElement(current, { ...element, credit: found.credit });
      });
      setSelectedId(id);
      setStatus(null);
    } catch (error) {
      console.error(error);
      setStatus({
        // The code says where it went wrong, so a screenshot is enough to look into it.
        text: `That photo couldn't be added. Try another one. (Code: ${
          error instanceof FetchPhotoError ? error.code : String(error).slice(0, 60)
        })`,
        busy: false,
      });
    }
  };

  const addPhotos = useCallback(
    async (files: File[], pasted = false) => {
      if (files.length === 0) return;
      const problems: PhotoProblem[] = [];
      let added = 0;
      for (const [index, file] of files.entries()) {
        setStatus({
          text: files.length > 1 ? `Adding photo ${index + 1} of ${files.length}` : "Adding photo",
          busy: true,
        });
        try {
          const photo = await preparePhoto(file, pasted);
          const src = await onAddPhoto(photo);
          const id = crypto.randomUUID();
          const stagger = added;
          change((current) =>
            addElement(current, createPhoto(id, src, photo.width, photo.height, stagger)),
          );
          setSelectedId(id);
          added += 1;
        } catch (error) {
          problems.push(error instanceof PhotoError ? error.problem : "unreadable");
        }
      }
      const [first] = problems;
      if (!first) setStatus(null);
      else if (problems.length === 1) setStatus({ text: PROBLEM_MESSAGES[first], busy: false });
      else
        setStatus({
          text: "Some photos couldn't be added. Try JPG, PNG, WebP or HEIC photos under 25 MB.",
          busy: false,
        });
    },
    [change, onAddPhoto],
  );

  useEffect(() => {
    const onPaste = (event: ClipboardEvent) => {
      const pictures = pastedPictures(event.clipboardData);
      if (pictures.length === 0 || turned) return;
      if (event.target instanceof HTMLElement && event.target.closest("[role=dialog]")) return;
      // Some programs copy words along with a picture of them. In a text box, words win.
      if (isTyping(event.target) && event.clipboardData?.getData("text/plain")) return;
      event.preventDefault();
      void addPhotos(pictures, true);
    };
    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
  }, [addPhotos, turned]);

  const pasteFromButton = (pictures: File[]) => {
    setDrawerOpen(false);
    if (pictures.length > 0) void addPhotos(pictures, true);
    else
      setStatus({
        text: "No picture was copied. Copy one and try again, or save it and use Upload.",
        busy: false,
      });
  };

  // A message about a photo fades away by itself.
  useEffect(() => {
    if (!status || status.busy) return;
    const timer = window.setTimeout(() => setStatus(null), 7000);
    return () => window.clearTimeout(timer);
  }, [status]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (isTyping(event.target)) return;
      const command = event.metaKey || event.ctrlKey;
      const key = event.key.toLowerCase();
      if (command && key === "z") {
        event.preventDefault();
        if (event.shiftKey) redo();
        else undo();
        return;
      }
      if (command && key === "y") {
        event.preventDefault();
        redo();
        return;
      }
      if (command && key === "a") {
        if (turned || croppingId) return;
        event.preventDefault();
        setPicking(false);
        setSelectedIds(board.elements.map(({ id }) => id));
        return;
      }
      if ((!selectedId && !group) || command) return;
      if (event.target instanceof HTMLElement && event.target.closest("[role=dialog]")) return;
      if (turned) return;
      if (croppingId && (key === "escape" || key === "enter")) {
        event.preventDefault();
        setCropId(null);
        return;
      }
      if (croppingId && key.startsWith("arrow")) return;
      if (key === "delete" || key === "backspace") {
        event.preventDefault();
        deleteElements(chosen);
      } else if (key === "escape") {
        setSelectedId(null);
      } else if (key.startsWith("arrow")) {
        event.preventDefault();
        const step = event.shiftKey ? 20 : 4;
        const dx = key === "arrowleft" ? -step : key === "arrowright" ? step : 0;
        const dy = key === "arrowup" ? -step : key === "arrowdown" ? step : 0;
        // A text's height depends on how it wraps, so it is read from the page.
        const boxes = board.elements
          .filter(({ id }) => chosen.includes(id))
          .map((element) => {
            const node = document.querySelector<HTMLElement>(`[data-el-id="${element.id}"]`);
            const h = element.type === "text" ? (node?.offsetHeight ?? 0) : element.h;
            return { id: element.id, box: { x: element.x, y: element.y, w: element.w, h } };
          });
        const move = clampMove(boxes, dx, dy);
        changeElements(moveGroup(boxes, move.x, move.y));
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  });

  const hasFiles = (event: DragEvent) => event.dataTransfer.types.includes("Files");

  const openFilePicker = () => {
    fileInput.current?.click();
    setDrawerOpen(false);
  };

  const tools = (
    <ToolsPanel
      search={search}
      onPickPhoto={(photo) => void addFoundPhoto(photo)}
      onUpload={openFilePicker}
      onPaste={pasteButton ? pasteFromButton : null}
      onAddText={addText}
      onAddShape={addShape}
    />
  );

  return (
    <div className="flex h-[calc(100svh-73px)] overflow-hidden sm:h-[calc(100svh-81px)]">
      <h1 className="sr-only">Edit board</h1>
      <input
        ref={fileInput}
        type="file"
        accept={PHOTO_ACCEPT}
        multiple
        className="hidden"
        tabIndex={-1}
        onChange={(event) => {
          const files = Array.from(event.target.files ?? []);
          event.target.value = "";
          void addPhotos(files);
        }}
      />

      <aside
        aria-label="Tools"
        inert={!panelOpen}
        className={cn(
          "hidden shrink-0 overflow-hidden transition-[width,opacity] duration-200 ease-out md:block",
          panelOpen ? "w-80 opacity-100" : "w-0 opacity-0",
        )}
      >
        <div className="h-full w-80 py-5 pl-5">
          <div className="h-full overflow-y-auto rounded-2xl border border-border bg-card p-5 shadow-soft">
            {tools}
          </div>
        </div>
      </aside>

      <section
        className="relative flex min-w-0 flex-1 flex-col"
        onPointerDown={(event) => {
          if (
            event.target === event.currentTarget ||
            (event.target as HTMLElement).dataset["canvasArea"]
          ) {
            setSelectedId(null);
          }
        }}
        onDragOver={(event) => {
          if (!hasFiles(event)) return;
          event.preventDefault();
          setDropActive(true);
        }}
        onDragLeave={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget as Node | null))
            setDropActive(false);
        }}
        onDrop={(event) => {
          if (!hasFiles(event)) return;
          event.preventDefault();
          setDropActive(false);
          void addPhotos(Array.from(event.dataTransfer.files));
        }}
      >
        <div className="flex items-center gap-1 px-3 pt-3 sm:px-5 sm:pt-4">
          <Button asChild variant="ghost" size="icon">
            <Link to="/my-boards" aria-label="Back to My boards" title="Back to My boards">
              <ArrowLeft aria-hidden="true" />
            </Link>
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="hidden md:inline-flex"
            aria-label={panelOpen ? "Hide tools" : "Show tools"}
            title={panelOpen ? "Hide tools" : "Show tools"}
            aria-expanded={panelOpen}
            onClick={() => setPanelOpen((open) => !open)}
          >
            {panelOpen ? (
              <PanelLeftClose aria-hidden="true" />
            ) : (
              <PanelLeftOpen aria-hidden="true" />
            )}
          </Button>
          <TipsButton
            className="md:hidden"
            open={tipsOpen}
            onToggle={() => setTipsOpen((open) => !open)}
          />
          <div className="ml-auto flex items-center gap-1">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="flex-col gap-0.5 text-[11px] leading-none aria-pressed:bg-accent aria-pressed:text-accent-foreground sm:w-auto sm:flex-row sm:gap-1.5 sm:px-3 sm:text-base"
              title="Select several things"
              aria-pressed={group !== null}
              onClick={selectSeveral}
            >
              <SquareDashedMousePointer aria-hidden="true" />
              Select
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label="Undo"
              title="Undo"
              disabled={history.past.length === 0}
              onClick={undo}
            >
              <Undo2 aria-hidden="true" />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label="Redo"
              title="Redo"
              disabled={history.future.length === 0}
              onClick={redo}
            >
              <Redo2 aria-hidden="true" />
            </Button>
            {actions?.(status?.busy ?? false)}
          </div>
        </div>

        <div className="flex h-[4.25rem] shrink-0 items-center justify-center px-3 sm:px-5">
          {!selected && !group && name}
          {group && (
            <GroupToolbar
              count={group.length}
              onDelete={() => deleteElements(group)}
              onFinish={() => setSelectedId(null)}
            />
          )}
          {selected && (
            <ElementToolbar
              key={selected.id}
              element={selected}
              editing={editingId === selected.id}
              cropping={croppingId !== null}
              turned={turnedPhoto !== null}
              hasNote={hasWords(notes[selected.id])}
              onWrite={() => setTurned({ id: selected.id, open: true })}
              onTurnBack={turnBack}
              onCrop={(on) => setCropId(on ? selected.id : null)}
              canMoveForward={selectedIndex < board.elements.length - 1}
              canMoveBackward={selectedIndex > 0}
              onChange={(patch, continued) => changeElement(selected.id, patch, continued)}
              onLayer={(direction) =>
                change((current) => moveLayer(current, selected.id, direction))
              }
              onDelete={() => deleteElements([selected.id])}
            />
          )}
        </div>

        <div
          data-canvas-area="true"
          className="relative flex min-h-0 flex-1 items-center justify-center px-3 pb-1 sm:px-5"
          style={{ containerType: "size" }}
        >
          <BoardStage
            board={board}
            selectedId={selectedId}
            group={group}
            picking={picking}
            editingId={editingId}
            croppingId={croppingId}
            turnedId={turnedPhoto?.id ?? null}
            renderNote={(stage) =>
              turnedPhoto &&
              turned && (
                <NoteCard
                  photo={turnedPhoto}
                  stage={stage}
                  open={turned.open}
                  onAway={turnBack}
                  onGone={removeCard}
                >
                  <NoteWriter
                    note={notes[turnedPhoto.id] ?? { body: "", shown: false }}
                    onChange={(note) => onWriteNote(turnedPhoto.id, note)}
                    onDone={turnBack}
                  />
                </NoteCard>
              )
            }
            dropActive={dropActive}
            onSelect={setSelectedId}
            onSelectGroup={setSelectedIds}
            onEdit={setEditingId}
            onCrop={setCropId}
            onChange={changeElements}
            onTextCommit={commitText}
            onTextInput={keepTyping}
          />
          <div
            role="status"
            aria-live="polite"
            className="pointer-events-none absolute inset-x-0 bottom-3 flex justify-center px-4"
          >
            {status && (
              <p className="rounded-2xl border border-border bg-card px-4 py-2 text-center text-base text-foreground shadow-soft animate-in fade-in duration-200">
                {status.text}
              </p>
            )}
          </div>
        </div>

        <div className="flex shrink-0 items-center justify-between gap-3 px-3 py-3 sm:px-5 md:justify-center md:py-4">
          <div
            role="group"
            aria-label="Background color"
            className="flex min-w-0 flex-1 items-center gap-1.5 sm:gap-3 md:flex-none"
          >
            {BOARD_COLORS.map((color) => (
              <button
                key={color.hex}
                type="button"
                title={color.name}
                aria-label={`${color.name} background`}
                aria-pressed={board.background === color.hex}
                className="aspect-square min-w-0 max-w-7 flex-1 cursor-pointer rounded-full border border-border transition-shadow duration-200 ease-out focus-visible:outline-hidden focus-visible:ring-3 focus-visible:ring-ring aria-pressed:ring-2 aria-pressed:ring-ring aria-pressed:ring-offset-2 aria-pressed:ring-offset-background sm:size-8 sm:max-w-none sm:flex-none"
                style={{ backgroundColor: color.hex }}
                onClick={() => change((current) => setBackground(current, color.hex))}
              />
            ))}
          </div>
          <Button
            type="button"
            size="sm"
            className="shrink-0 md:hidden"
            aria-expanded={drawerOpen}
            onClick={() => setDrawerOpen(true)}
          >
            <Plus aria-hidden="true" />
            Add
          </Button>
        </div>

        {tipsOpen && (
          <TipsCard
            className="absolute left-3 top-16 z-10 md:bottom-20 md:left-auto md:right-5 md:top-auto"
            onClose={() => setTipsOpen(false)}
          />
        )}
        <TipsButton
          className="absolute bottom-5 right-5 hidden bg-secondary text-secondary-foreground md:flex"
          open={tipsOpen}
          onToggle={() => setTipsOpen((open) => !open)}
        />
      </section>

      <Drawer open={drawerOpen} onOpenChange={setDrawerOpen}>
        <DrawerContent className="max-h-[85svh] outline-hidden md:hidden">
          <DrawerTitle className="sr-only">Add to your board</DrawerTitle>
          <DrawerDescription className="sr-only">Photos, text and shapes.</DrawerDescription>
          <div className="min-h-0 overflow-y-auto px-5 pb-8 pt-4">{tools}</div>
        </DrawerContent>
      </Drawer>
    </div>
  );
}
