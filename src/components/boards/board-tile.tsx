import { Link } from "@tanstack/react-router";
import { Ellipsis } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import type { BoardRecord, Takedown } from "@/lib/boards/types";
import { numberedName, versionOf } from "@/lib/boards/versions";

import { BoardMenu } from "./board-menu";
import { BoardPreview } from "./board-preview";
import { PhotoUrlsProvider } from "./photo-urls-provider";
import { TakenDownDialog } from "./taken-down";

type Props = {
  record: BoardRecord;
  takedown: Takedown | undefined;
  sharingOff: boolean;
  onTakedown: (takedown: Takedown) => void;
  onChanged: () => Promise<void>;
};

function whoCanSee({ ownerId, details }: BoardRecord) {
  if (!ownerId) return "Only on this device";
  if (details?.isPublic) return "Public";
  return details?.linkOn ? "Private, link is on" : "Private";
}

/** The edges of earlier versions, like sheets of paper under the newest one. */
const Pages = () =>
  [8, 4].map((offset) => (
    <span
      key={offset}
      aria-hidden="true"
      className="absolute inset-0 rounded-[3px] border border-border bg-card"
      style={{ transform: `translate(${offset}px, -${offset}px)` }}
    />
  ));

export function BoardTile({ record, takedown, sharingOff, onTakedown, onChanged }: Props) {
  const [asking, setAsking] = useState(false);
  const version = versionOf(record);
  const title = numberedName(record);

  return (
    <div className="min-w-0">
      <Link
        to="/board/$boardId"
        params={{ boardId: record.id }}
        aria-label={`Open ${title}`}
        className="relative block rounded-[3px] transition-opacity duration-200 ease-out hover:opacity-90 focus-visible:outline-hidden focus-visible:ring-3 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
      >
        {version > 1 && <Pages />}
        <PhotoUrlsProvider boardId={record.id} ownerId={record.ownerId}>
          <BoardPreview board={record.board} />
        </PhotoUrlsProvider>
      </Link>
      <div className="mt-3 flex items-start gap-1">
        <div className="min-w-0 flex-1">
          <p className="flex gap-1 text-base font-semibold text-foreground">
            <span className="truncate">{record.name}</span>
            {/* Never cut off, however long the name is. */}
            {version > 1 && <span className="shrink-0">v{version}</span>}
          </p>
          {takedown ? (
            <>
              <p className="text-base font-medium text-foreground">Taken down</p>
              <button
                type="button"
                className="cursor-pointer text-left text-base font-medium text-primary underline-offset-4 hover:underline"
                onClick={() => setAsking(true)}
              >
                {takedown.asked ? "You asked for it back" : "See why"}
              </button>
            </>
          ) : (
            <p className="text-base text-muted-foreground">
              {sharingOff ? "Private" : whoCanSee(record)}
            </p>
          )}
        </div>
        <BoardMenu record={record} onRenamed={onChanged} onDeleted={onChanged}>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            className="-mr-2 -mt-1.5 shrink-0"
            aria-label={`Options for ${record.name}`}
            title="Options"
          >
            <Ellipsis aria-hidden="true" />
          </Button>
        </BoardMenu>
      </div>
      {asking && takedown && (
        <TakenDownDialog
          takedown={takedown}
          inGallery={record.details?.isPublic ?? false}
          onAsked={onTakedown}
          onClose={() => setAsking(false)}
        />
      )}
    </div>
  );
}
