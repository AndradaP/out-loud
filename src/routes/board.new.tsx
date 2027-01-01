import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef } from "react";

import { useAuth } from "@/hooks/use-auth";
import { APP_NAME } from "@/lib/app-config";
import { boardLibrary } from "@/lib/boards/library";

export const Route = createFileRoute("/board/new")({
  head: () => ({
    meta: [
      { title: `New board | ${APP_NAME}` },
      { name: "description", content: "A blank vision board, ready for your ideas." },
      { property: "og:title", content: `New board | ${APP_NAME}` },
      { property: "og:description", content: "A blank vision board, ready for your ideas." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: NewBoardPage,
});

/** Gives the new board its own address right away, so a reload always finds it again. */
function NewBoardPage() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const started = useRef(false);

  useEffect(() => {
    if (loading || started.current) return;
    started.current = true;
    void boardLibrary()
      .create(user?.id ?? null)
      .then((boardId) =>
        navigate({
          to: "/board/$boardId",
          params: { boardId },
          search: { edit: true },
          replace: true,
        }),
      );
  }, [user, loading, navigate]);

  return <div className="min-h-[60vh]" aria-busy="true" />;
}
