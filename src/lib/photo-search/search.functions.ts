import { createServerFn } from "@tanstack/react-start";
import { setResponseHeader } from "@tanstack/react-start/server";
import { z } from "zod";

export const searchPhotos = createServerFn({ method: "GET" })
  .validator(
    z.object({
      query: z.string().trim().min(1).max(100),
      page: z.number().int().min(1).max(20),
    }),
  )
  .handler(async ({ data }) => {
    const { searchPixabay } = await import("./pixabay.server");
    const { result, seconds } = await searchPixabay(data.query, data.page);
    // The same search again within a day comes from the person's own browser.
    if (seconds > 0) setResponseHeader("Cache-Control", `private, max-age=${seconds}`);
    return result;
  });

/** Pixabay's key only searches its free photos, so browsers may have it. No other key may. */
export const photoSearchKey = createServerFn({ method: "GET" }).handler(async () => {
  const { pixabayKey } = await import("./pixabay.server");
  return pixabayKey();
});
