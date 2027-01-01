import { createFileRoute } from "@tanstack/react-router";

import { ReportsScreen } from "@/components/boards/reports-screen";
import { APP_NAME } from "@/lib/app-config";

export const Route = createFileRoute("/reports")({
  head: () => ({
    meta: [{ title: `Reports | ${APP_NAME}` }, { name: "robots", content: "noindex" }],
  }),
  component: ReportsScreen,
});
