import { createFileRoute } from "@tanstack/react-router";

import { MyBoardsScreen } from "@/components/boards/my-boards-screen";
import { APP_NAME } from "@/lib/app-config";

export const Route = createFileRoute("/my-boards")({
  head: () => ({
    meta: [
      { title: `My boards | ${APP_NAME}` },
      { name: "description", content: "Your vision boards, all in one calm place." },
      { property: "og:title", content: `My boards | ${APP_NAME}` },
      { property: "og:description", content: "Your vision boards, all in one calm place." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: MyBoardsScreen,
});
