import { createFileRoute } from "@tanstack/react-router";

/**
 * Passes a searched photo through the app, for when the browser can't read it straight from
 * Pixabay. Only the photo's number is sent; the app looks up its address itself.
 */
export const Route = createFileRoute("/api/photo/$id")({
  server: {
    handlers: {
      GET: async ({ params }) => {
        if (!/^\d{1,12}$/.test(params.id)) return new Response("Not found", { status: 404 });
        const { fetchPixabayPhoto } = await import("@/lib/photo-search/pixabay.server");
        const { photo, problem } = await fetchPixabayPhoto(Number(params.id));
        if (!photo)
          return new Response(problem, {
            status: 404,
            headers: { "Content-Type": "text/plain", "Cache-Control": "no-store" },
          });
        return new Response(photo.bytes, {
          headers: {
            "Content-Type": photo.type,
            "Cache-Control": "public, max-age=604800",
            "X-Content-Type-Options": "nosniff",
          },
        });
      },
    },
  },
});
