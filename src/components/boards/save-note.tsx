import type { SaveStatus } from "@/lib/boards/saver";

const TEXT: Record<SaveStatus, string> = {
  device: "",
  saving: "Saving",
  saved: "Saved",
  waiting: "Kept on this device for now",
};

export function SaveNote({ status }: { status: SaveStatus }) {
  return (
    <span role="status" className="ml-2 text-right text-base leading-tight text-muted-foreground">
      {TEXT[status]}
    </span>
  );
}
