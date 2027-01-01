import { Check, ImageDown, Link2 } from "lucide-react";
import { useEffect, useId, useState } from "react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { GALLERY_OPEN } from "@/lib/app-config";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { boardLibrary } from "@/lib/boards/library";
import type { BoardSaver } from "@/lib/boards/saver";
import { sharedPath } from "@/lib/boards/shared";
import {
  MAX_MAKER_NAME,
  NEW_BOARD_DETAILS,
  type SharingPatch,
  type Takedown,
} from "@/lib/boards/types";

import { SharingOff, TakenDown } from "./taken-down";

const PROBLEM = "That didn't work. Check your connection and try again.";

/** Saved when the person leaves the box, so there is no extra button to press. */
function MakerName({ value, onSave }: { value: string; onSave: (name: string | null) => void }) {
  const [name, setName] = useState(value);
  const id = useId();
  const save = () => {
    const next = name.trim();
    if (next !== value) onSave(next || null);
  };
  return (
    <form
      className="grid gap-2"
      onSubmit={(event) => {
        event.preventDefault();
        save();
      }}
    >
      <label htmlFor={id} className="text-base font-medium text-foreground">
        Optional: Add your name
      </label>
      <Input
        id={id}
        value={name}
        maxLength={MAX_MAKER_NAME}
        autoComplete="off"
        className="h-11 rounded-full px-4 text-base md:text-base"
        onChange={(event) => setName(event.target.value)}
        onBlur={save}
      />
    </form>
  );
}

function Privacy({
  isPublic,
  disabled,
  onChange,
}: {
  isPublic: boolean;
  disabled: boolean;
  onChange: (isPublic: boolean) => void;
}) {
  const id = useId();
  const options = [
    {
      value: "private",
      label: "Private",
      detail: "Not in the Gallery. Only you can see it, unless you share its link.",
    },
    { value: "public", label: "Public", detail: "Appears in the Gallery for anyone to see." },
  ];
  return (
    <section className="grid gap-3" aria-label="Privacy">
      <p id={id} className="text-base text-foreground">
        Public boards appear in the Gallery, where anyone can see them. Private boards don't.
      </p>
      <RadioGroup
        aria-labelledby={id}
        value={isPublic ? "public" : "private"}
        disabled={disabled}
        onValueChange={(value) => onChange(value === "public")}
      >
        {options.map(({ value, label, detail }) => (
          <label
            key={value}
            className="flex cursor-pointer gap-3 rounded-2xl border border-border bg-card px-4 py-3 transition-colors duration-200 ease-out has-data-[state=checked]:border-primary has-data-[state=checked]:bg-accent"
          >
            <RadioGroupItem value={value} aria-label={label} className="mt-1 shrink-0" />
            <span>
              <span className="block text-base font-semibold text-foreground">{label}</span>
              <span className="block text-base text-soft-ink">{detail}</span>
            </span>
          </label>
        ))}
      </RadioGroup>
    </section>
  );
}

type Props = {
  saver: BoardSaver;
  preview: { failed: boolean; retry: () => void };
  onSavePicture: () => void;
  onClose: () => void;
};

export function ShareDialog({ saver, preview, onSavePicture, onClose }: Props) {
  const { id } = saver.record;
  const { isPublic, linkOn, makerName, previewFile } = saver.record.details ?? NEW_BOARD_DETAILS;
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [takedown, setTakedown] = useState<Takedown | null>(null);
  const [sharingOff, setSharingOff] = useState(false);
  const open = !takedown && !sharingOff;
  const link = `${window.location.origin}${sharedPath(id)}`;
  const shared = isPublic || linkOn;

  useEffect(() => {
    let active = true;
    boardLibrary()
      .takedowns()
      .then((all) => active && setTakedown(all.find(({ boardId }) => boardId === id) ?? null))
      .catch((error: unknown) => console.warn(error));
    boardLibrary()
      .sharingOff()
      .then((off) => active && setSharingOff(off))
      .catch((error: unknown) => console.warn(error));
    return () => {
      active = false;
    };
  }, [id]);

  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(false), 4000);
    return () => window.clearTimeout(timer);
  }, [copied]);

  const change = async (patch: SharingPatch) => {
    setBusy(true);
    setProblem(null);
    try {
      await boardLibrary().share(saver, patch);
      return true;
    } catch (error) {
      console.error(error);
      setProblem(PROBLEM);
      return false;
    } finally {
      setBusy(false);
    }
  };

  const copyLink = async () => {
    // Asked for straight away: browsers only allow copying right after a tap.
    const copying = navigator.clipboard
      ? navigator.clipboard.writeText(link).then(
          () => true,
          () => false,
        )
      : Promise.resolve(false);
    if (!isPublic && !linkOn && !(await change({ linkOn: true }))) return;
    if (await copying) setCopied(true);
    else setProblem("The link couldn't be copied. Select it below and copy it yourself.");
  };

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[calc(100svh-2rem)] w-[calc(100%-2rem)] gap-6 overflow-y-auto outline-hidden rounded-2xl sm:max-w-[440px]">
        <DialogHeader>
          <DialogTitle className="font-display text-2xl font-medium">Share</DialogTitle>
          <DialogDescription className="sr-only">Choose how to share this board.</DialogDescription>
        </DialogHeader>

        {sharingOff && <SharingOff />}
        {takedown && <TakenDown takedown={takedown} inGallery={isPublic} onAsked={setTakedown} />}

        {open && (
          <p className="text-base text-soft-ink">Only share pictures you're allowed to use.</p>
        )}
        {GALLERY_OPEN && open && (
          <Privacy
            isPublic={isPublic}
            disabled={busy}
            onChange={(next) => void change({ isPublic: next })}
          />
        )}
        {GALLERY_OPEN && isPublic && open && !previewFile && (
          <div role="status" className="flex items-center justify-between gap-3 text-base">
            <p className="text-soft-ink">
              {preview.failed
                ? "A photo couldn't be loaded, so it isn't in the Gallery yet."
                : "Adding it to the Gallery."}
            </p>
            {preview.failed && (
              <Button type="button" variant="secondary" size="sm" onClick={preview.retry}>
                Try again
              </Button>
            )}
          </div>
        )}

        {open && (
          <section className="grid gap-3" aria-label="Link">
            <Button type="button" disabled={busy} onClick={() => void copyLink()}>
              {copied ? <Check aria-hidden="true" /> : <Link2 aria-hidden="true" />}
              {copied ? "Link copied" : "Copy link"}
            </Button>
            <p className="text-base text-soft-ink">
              Anyone with this link can open your board.
              {GALLERY_OPEN && !isPublic && " It still won't appear in the Gallery."}
            </p>
            {shared && (
              <Input
                readOnly
                aria-label="Link to your board"
                value={link}
                className="h-11 rounded-full px-4 text-base text-soft-ink md:text-base"
                onFocus={(event) => event.target.select()}
              />
            )}
            {linkOn && !isPublic && (
              <div className="flex items-center justify-between gap-3">
                <p className="text-base font-medium text-foreground">Link sharing is on</p>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  disabled={busy}
                  onClick={() => void change({ linkOn: false }).then(() => setCopied(false))}
                >
                  Turn off link
                </Button>
              </div>
            )}
          </section>
        )}

        {shared && open && (
          <MakerName value={makerName ?? ""} onSave={(name) => void change({ makerName: name })} />
        )}

        {problem && (
          <p role="alert" className="text-base text-alert">
            {problem}
          </p>
        )}

        <section className="grid gap-3 border-t border-border pt-6" aria-label="Picture">
          <Button type="button" variant="secondary" onClick={onSavePicture}>
            <ImageDown aria-hidden="true" />
            Save as picture
          </Button>
          <p className="text-base text-soft-ink">
            Download an image to post or keep. It doesn't give anyone access to your board.
          </p>
        </section>
      </DialogContent>
    </Dialog>
  );
}
