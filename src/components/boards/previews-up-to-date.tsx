import { useEffect, useState } from "react";

import { useAuth } from "@/hooks/use-auth";

type Maker = typeof import("./preview-maker").PreviewMaker;

/** Only people who are signed in have boards to share, so nobody else loads this. */
export function PreviewsUpToDate() {
  const { user } = useAuth();
  const userId = user?.id;
  const [loaded, setLoaded] = useState<{ PreviewMaker: Maker } | null>(null);

  // Not with `lazy`: waiting for it during the move to My boards upsets the router.
  useEffect(() => {
    if (!userId) return;
    import("./preview-maker")
      .then(({ PreviewMaker }) => setLoaded({ PreviewMaker }))
      .catch((error: unknown) => console.warn("Previews can't be kept up to date", error));
  }, [userId]);

  return userId && loaded ? <loaded.PreviewMaker key={userId} userId={userId} /> : null;
}
