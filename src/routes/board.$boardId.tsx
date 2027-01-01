import { createFileRoute } from "@tanstack/react-router";

import { BoardScreen } from "@/components/boards/board-screen";
import { APP_NAME } from "@/lib/app-config";

export const Route = createFileRoute("/board/$boardId")({
  head: () => ({
    meta: [{ title: `Board | ${APP_NAME}` }, { name: "robots", content: "noindex" }],
  }),
  /** `edit` opens the board with its tools; without it the board is only shown. */
  validateSearch: (search: Record<string, unknown>): { edit?: true } =>
    search["edit"] ? { edit: true } : {},
  component: BoardPage,
});

function BoardPage() {
  const { boardId } = Route.useParams();
  const { edit = false } = Route.useSearch();
  return <BoardScreen key={boardId} id={boardId} edit={edit} />;
}
