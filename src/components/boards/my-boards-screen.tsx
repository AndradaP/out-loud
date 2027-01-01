import { Link } from "@tanstack/react-router";
import { Plus } from "lucide-react";
import { useCallback, useEffect, useState } from "react";

import { SignInDialog } from "@/components/auth/sign-in-dialog";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/use-auth";
import { boardLibrary, type BoardList } from "@/lib/boards/library";
import type { Takedown } from "@/lib/boards/types";

import { BoardTile } from "./board-tile";
import { SharingOff } from "./taken-down";

const find = (userId: string | null): Promise<BoardList> =>
  boardLibrary()
    .list(userId)
    .catch((error: unknown) => {
      console.error(error);
      return { boards: [], online: false };
    });

type Limits = { takedowns: Takedown[]; sharingOff: boolean };
const NO_LIMITS: Limits = { takedowns: [], sharingOff: false };

/** What the admin has decided. Not knowing is no reason to hold back the boards themselves. */
async function findLimits(userId: string | null): Promise<Limits> {
  if (!userId) return NO_LIMITS;
  try {
    const library = boardLibrary();
    const [takedowns, sharingOff] = await Promise.all([library.takedowns(), library.sharingOff()]);
    return { takedowns, sharingOff };
  } catch (error) {
    console.warn("Can't tell whether anything was taken down", error);
    return NO_LIMITS;
  }
}

export function MyBoardsScreen() {
  const { user, loading } = useAuth();
  const userId = user?.id ?? null;
  const [list, setList] = useState<BoardList | null>(null);
  const [limits, setLimits] = useState(NO_LIMITS);
  const [signInOpen, setSignInOpen] = useState(false);

  const load = useCallback(async () => {
    setList(await find(userId));
  }, [userId]);

  const changeTakedown = (next: Takedown) =>
    setLimits((now) => ({
      ...now,
      takedowns: now.takedowns.map((old) => (old.boardId === next.boardId ? next : old)),
    }));

  useEffect(() => {
    if (loading) return;
    let active = true;
    void find(userId).then((found) => active && setList(found));
    void findLimits(userId).then((found) => active && setLimits(found));
    return () => {
      active = false;
    };
  }, [userId, loading]);

  const boards = list?.boards ?? [];

  return (
    <div className="mx-auto w-full max-w-7xl px-5 py-10 sm:px-8 sm:py-14 lg:px-12">
      <h1 className="font-display text-4xl font-medium tracking-[-0.02em] text-foreground sm:text-5xl">
        My boards
      </h1>
      {list && boards.length === 0 && list.online && (
        <p className="mt-3 text-base text-muted-foreground">Start your first board.</p>
      )}
      {list && !list.online && (
        <p role="status" className="mt-3 text-base text-muted-foreground">
          Your saved boards can't be reached right now.{" "}
          <button
            type="button"
            className="cursor-pointer font-medium text-primary underline-offset-4 hover:underline"
            onClick={() => void load()}
          >
            Try again
          </button>
        </p>
      )}
      {!loading && !user && (
        <p className="mt-3 text-base text-muted-foreground">
          <button
            type="button"
            className="cursor-pointer font-medium text-primary underline-offset-4 hover:underline"
            onClick={() => setSignInOpen(true)}
          >
            Log in
          </button>{" "}
          to see your saved boards.
        </p>
      )}

      {limits.sharingOff && (
        <div className="mt-6 max-w-xl">
          <SharingOff />
        </div>
      )}

      <div className="mt-8 grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 sm:gap-x-6 lg:grid-cols-4">
        <Button
          asChild
          variant="outline"
          className="aspect-[4/5] h-auto w-full flex-col gap-3 rounded-[3px] border-dashed border-soft-ink/50 bg-transparent p-6 text-primary shadow-none hover:bg-accent [&_svg]:size-8"
        >
          <Link
            to="/board/new"
            onClick={() =>
              window.__lovableEvents?.track?.("project.board_started", {
                source: "my_boards",
                is_owner: window.localStorage.getItem("out-loud-owner") === "1",
              })
            }
          >
            <Plus strokeWidth={1.5} aria-hidden="true" />
            <span className="text-base font-medium">New board</span>
          </Link>
        </Button>
        {boards.map((record) => (
          <BoardTile
            key={record.id}
            record={record}
            takedown={limits.takedowns.find(({ boardId }) => boardId === record.id)}
            sharingOff={limits.sharingOff}
            onTakedown={changeTakedown}
            onChanged={load}
          />
        ))}
      </div>
      <SignInDialog open={signInOpen} onOpenChange={setSignInOpen} />
    </div>
  );
}
