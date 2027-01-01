import { createFileRoute } from "@tanstack/react-router";

import { GalleryScreen, type GalleryPage } from "@/components/boards/gallery-screen";
import { MyBoardsScreen } from "@/components/boards/my-boards-screen";
import { APP_DESCRIPTION, APP_NAME, GALLERY_OPEN } from "@/lib/app-config";
import { listGallery } from "@/lib/boards/gallery";

export const Route = createFileRoute("/")({
  loader: async (): Promise<GalleryPage> => {
    if (!GALLERY_OPEN) return { boards: [], more: false, failed: false };
    try {
      return { ...(await listGallery()), failed: false };
    } catch (error) {
      console.error(error);
      return { boards: [], more: false, failed: true };
    }
  },
  head: () => ({
    meta: [
      { title: `${APP_NAME} | Dream it out loud` },
      { name: "description", content: APP_DESCRIPTION },
      { property: "og:title", content: `${APP_NAME} | Dream it out loud` },
      { property: "og:description", content: APP_DESCRIPTION },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: GALLERY_OPEN ? HomePage : MyBoardsScreen,
});

function HomePage() {
  return <GalleryScreen first={Route.useLoaderData()} />;
}
