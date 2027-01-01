import { useEffect, useState } from "react";
import type { Session } from "@supabase/supabase-js";

import { supabase } from "@/integrations/supabase/client";

// Every useAuth() listener sees the same sign-in; only the first one should count it.
let lastSignIn: string | null = null;

/**
 * The person currently signed in, or null. Starts as null while the stored
 * session is read back, so `loading` tells the difference between "nobody yet"
 * and "still finding out".
 */
export function useAuth() {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;

    supabase.auth.getSession().then(({ data }) => {
      if (!active) return;
      setSession(data.session);
      setLoading(false);
    });

    const { data: authState } = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (!active) return;
      const signInKey = nextSession
        ? `${nextSession.user.id}:${nextSession.expires_at ?? ""}`
        : null;
      const attemptedAt = Number(window.localStorage.getItem("out-loud-sign-in-attempt"));
      const attempted =
        attemptedAt > 0 && Date.now() - attemptedAt >= 0 && Date.now() - attemptedAt < 86_400_000;
      if (event === "SIGNED_IN" && nextSession && attempted && signInKey !== lastSignIn) {
        lastSignIn = signInKey;
        window.localStorage.removeItem("out-loud-sign-in-attempt");
        window.__lovableEvents?.track?.("project.sign_in_completed", {
          is_owner: window.localStorage.getItem("out-loud-owner") === "1",
        });
      }
      setSession(nextSession);
      setLoading(false);
    });

    return () => {
      active = false;
      authState.subscription.unsubscribe();
    };
  }, []);

  return { session, user: session?.user ?? null, loading };
}
