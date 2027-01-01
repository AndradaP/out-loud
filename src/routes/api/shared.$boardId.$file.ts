import { createFileRoute } from "@tanstack/react-router";

/**
 * Photos and previews of shared boards. The storage itself is private, so this is the only
 * way others reach a file, and the database says each time whether they may.
 */
export const Route = createFileRoute("/api/shared/$boardId/$file")({
  server: {
    handlers: {
      GET: async ({ params, request }) => {
        const { sharedFile } = await import("@/lib/boards/shared-file.server");
        return sharedFile(params.boardId, params.file, request.headers.get("authorization"));
      },
    },
  },
});
