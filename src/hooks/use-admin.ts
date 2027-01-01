import { useEffect, useState } from "react";

import { useAuth } from "@/hooks/use-auth";
import { isAdmin } from "@/lib/boards/admin";

/** Whether to show the admin's buttons. The database checks again before doing anything. */
export function useAdmin() {
  const { user, loading } = useAuth();
  const userId = user?.id;
  const [admin, setAdmin] = useState<{ userId: string; is: boolean } | null>(null);
  useEffect(() => {
    if (!userId) return;
    let active = true;
    isAdmin()
      .then((is) => active && setAdmin({ userId, is }))
      .catch((error: unknown) => {
        console.warn(error);
        if (active) setAdmin({ userId, is: false });
      });
    return () => {
      active = false;
    };
  }, [userId]);
  const known = admin !== null && admin.userId === userId;
  return { admin: known && admin.is, loading: loading || (userId !== undefined && !known) };
}
