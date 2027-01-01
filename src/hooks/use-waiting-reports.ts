import { useCallback, useEffect, useState } from "react";

import { listReported, onReportsChanged } from "@/lib/boards/admin";
import { waiting } from "@/lib/boards/reported";

/** How many reported boards the admin still has to decide about. Looks again whenever `page` changes. */
export function useWaitingReports(admin: boolean, page: string) {
  const [count, setCount] = useState(0);
  const [asked, setAsked] = useState(0);
  const refresh = useCallback(() => setAsked((times) => times + 1), []);

  useEffect(() => (admin ? onReportsChanged(refresh) : undefined), [admin, refresh]);
  useEffect(() => {
    if (!admin) return;
    let active = true;
    listReported()
      .then((boards) => active && setCount(waiting(boards)))
      .catch((error: unknown) => console.warn("The reports can't be counted right now", error));
    return () => {
      active = false;
    };
  }, [admin, page, asked]);

  return { count: admin ? count : 0, refresh };
}
