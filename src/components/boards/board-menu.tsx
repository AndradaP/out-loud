import { useNavigate } from "@tanstack/react-router";
import { ChevronDown, Layers2, Pencil, Trash2 } from "lucide-react";
import { useState, type FormEvent, type ReactNode } from "react";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { boardLibrary } from "@/lib/boards/library";
import { MAX_NAME_LENGTH, type BoardRecord } from "@/lib/boards/types";
import { versionOf } from "@/lib/boards/versions";
import { cn } from "@/lib/utils";

import { ConfirmDialog, PROBLEM } from "./confirm-dialog";

type Props = {
  record: BoardRecord;
  /** The button that opens the menu. */
  children: ReactNode;
  align?: "start" | "center" | "end";
  onRenamed?: () => Promise<void>;
  onDeleted: () => Promise<void>;
};

/** What can be done with a whole board: rename it, start a new version, delete it. */
export function BoardMenu({ record, children, align = "end", onRenamed, onDeleted }: Props) {
  const [open, setOpen] = useState<"rename" | "version" | "delete" | null>(null);
  const navigate = useNavigate();
  const version = versionOf(record);
  const [name, setName] = useState(record.name);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  const showRename = () => {
    setName(record.name);
    setProblem(null);
    setOpen("rename");
  };

  const startVersion = async () => {
    await boardLibrary().startNewVersion(record);
    void navigate({
      to: "/board/$boardId",
      params: { boardId: record.id },
      search: { edit: true },
    });
  };

  const rename = async (event: FormEvent) => {
    event.preventDefault();
    const next = name.trim();
    if (!next) return;
    setBusy(true);
    setProblem(null);
    try {
      if (next !== record.name) {
        await boardLibrary().rename(record, next);
        await onRenamed?.();
      }
      setOpen(null);
    } catch (error) {
      console.error(error);
      setProblem(PROBLEM);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>{children}</DropdownMenuTrigger>
        <DropdownMenuContent align={align}>
          <DropdownMenuItem className="gap-2 text-base" onSelect={showRename}>
            <Pencil className="size-4" aria-hidden="true" />
            Rename
          </DropdownMenuItem>
          {record.ownerId && (
            <DropdownMenuItem className="gap-2 text-base" onSelect={() => setOpen("version")}>
              <Layers2 className="size-4" aria-hidden="true" />
              Start a new version
            </DropdownMenuItem>
          )}
          <DropdownMenuItem
            className="gap-2 text-base text-destructive focus:text-destructive"
            onSelect={() => setOpen("delete")}
          >
            <Trash2 className="size-4" aria-hidden="true" />
            Delete
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <Dialog open={open === "rename"} onOpenChange={(next) => !next && !busy && setOpen(null)}>
        <DialogContent className="w-[calc(100%-2rem)] rounded-2xl sm:max-w-[400px]">
          <DialogHeader>
            <DialogTitle className="font-display text-2xl font-medium">Rename board</DialogTitle>
          </DialogHeader>
          <form onSubmit={(event) => void rename(event)} className="grid gap-4">
            <Input
              aria-label="Board name"
              value={name}
              maxLength={MAX_NAME_LENGTH}
              onChange={(event) => setName(event.target.value)}
              className="h-11 text-base md:text-base"
            />
            {problem && <p className="text-base text-alert">{problem}</p>}
            <Button type="submit" disabled={busy || !name.trim()}>
              Save name
            </Button>
          </form>
        </DialogContent>
      </Dialog>

      {open === "version" && (
        <ConfirmDialog
          title="Start a new version?"
          confirm={`Start v${version + 1}`}
          cancel="Not now"
          onConfirm={startVersion}
          onClose={() => setOpen(null)}
        >
          <p>
            “{record.name}” is kept as it is today, as v{version}. You carry on with v{version + 1}.
          </p>
          {(record.details?.isPublic || record.details?.linkOn) && (
            <p>
              {record.details.isPublic ? "The Gallery and your link" : "Your link"} always{" "}
              {record.details.isPublic ? "show" : "shows"} the newest version, so people will see
              what you change. Earlier versions stay just for you.
            </p>
          )}
        </ConfirmDialog>
      )}
      {open === "delete" && (
        <ConfirmDialog
          title="Delete this board?"
          confirm="Delete"
          cancel="Keep it"
          destructive
          onConfirm={async () => {
            await boardLibrary().remove(record);
            await onDeleted();
          }}
          onClose={() => setOpen(null)}
        >
          <p>
            “{record.name}”{version > 1 && ", all its versions"} and its photos will be gone for
            good.
          </p>
        </ConfirmDialog>
      )}
    </>
  );
}

type NameProps = { record: BoardRecord; align?: "start" | "center"; className?: string };

/** The board's name while it is open. Tapping it opens the same menu as in My boards. */
export function BoardName({ record, align = "center", className }: NameProps) {
  const navigate = useNavigate();
  const version = versionOf(record);
  return (
    <BoardMenu
      record={record}
      align={align}
      onDeleted={() => navigate({ to: "/my-boards", replace: true })}
    >
      <Button
        type="button"
        variant="ghost"
        size="sm"
        className={cn("min-w-0 max-w-full gap-1.5 px-3 font-semibold", className)}
        aria-label={`Options for ${record.name}`}
        title="Rename or delete"
      >
        <span className="truncate">{record.name}</span>
        {version > 1 && <span className="shrink-0">v{version}</span>}
        <ChevronDown aria-hidden="true" />
      </Button>
    </BoardMenu>
  );
}
