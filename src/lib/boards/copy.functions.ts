import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

/** Copies a public board to the person's own boards. Returns the new board's id. */
export const copyPublicBoard = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator(z.object({ id: z.uuid() }))
  .handler(async ({ data, context }) => {
    const { copyBoardFor } = await import("./copy.server");
    return copyBoardFor(context.userId, data.id);
  });
