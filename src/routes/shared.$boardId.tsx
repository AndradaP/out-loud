import { createFileRoute } from "@tanstack/react-router";
import { createIsomorphicFn } from "@tanstack/react-start";
import { getRequestHost } from "@tanstack/react-start/server";

import { SharedScreen } from "@/components/boards/shared-screen";
import { APP_NAME } from "@/lib/app-config";
import { sharedFileUrl } from "@/lib/boards/photo-urls";
import { PREVIEW_HEIGHT, PREVIEW_WIDTH } from "@/lib/boards/preview";
import { getSharedBoard, sharedPath } from "@/lib/boards/shared";

/** Link previews need whole addresses, with the site's name in them. */
const siteOrigin = createIsomorphicFn()
  .server(() => `https://${getRequestHost({ xForwardedHost: true })}`)
  .client(() => window.location.origin);

export const Route = createFileRoute("/shared/$boardId")({
  /** `copy` carries on with copying the board after signing in. */
  validateSearch: (search: Record<string, unknown>): { copy?: true } =>
    search["copy"] ? { copy: true } : {},
  loader: async ({ params }) => ({
    board: await getSharedBoard(params.boardId),
    origin: siteOrigin(),
  }),
  head: ({ loaderData, params }) => {
    const board = loaderData?.board;
    if (!board) return { meta: [{ title: APP_NAME }, { name: "robots", content: "noindex" }] };
    const title = board.makerName ? `${board.name} by ${board.makerName}` : board.name;
    const description = `A vision board made with ${APP_NAME}.`;
    const image =
      board.previewFile &&
      `${loaderData.origin}${sharedFileUrl(params.boardId, board.previewFile)}`;
    return {
      meta: [
        { title: `${title} | ${APP_NAME}` },
        { name: "description", content: description },
        ...(board.isPublic ? [] : [{ name: "robots", content: "noindex" }]),
        { property: "og:title", content: title },
        { property: "og:description", content: description },
        { property: "og:type", content: "website" },
        { property: "og:site_name", content: APP_NAME },
        { property: "og:url", content: `${loaderData.origin}${sharedPath(params.boardId)}` },
        { name: "twitter:card", content: "summary_large_image" },
        { name: "twitter:title", content: title },
        { name: "twitter:description", content: description },
        ...(image
          ? [
              { property: "og:image", content: image },
              { property: "og:image:type", content: "image/jpeg" },
              { property: "og:image:width", content: String(PREVIEW_WIDTH) },
              { property: "og:image:height", content: String(PREVIEW_HEIGHT) },
              { property: "og:image:alt", content: title },
              { name: "twitter:image", content: image },
            ]
          : []),
      ],
    };
  },
  component: SharedPage,
});

function SharedPage() {
  const { boardId } = Route.useParams();
  const { board } = Route.useLoaderData();
  const { copy = false } = Route.useSearch();
  return <SharedScreen key={boardId} id={boardId} first={board} copy={copy} />;
}
