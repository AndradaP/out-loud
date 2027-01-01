import { useRouter } from "@tanstack/react-router";
import { useEffect, useRef } from "react";

import { useAuth } from "@/hooks/use-auth";
import { takeReturnPath } from "@/lib/return-path";

const VISITED_KEY = "out-loud-visited";

function firstVisitInThisTab() {
  try {
    if (sessionStorage.getItem(VISITED_KEY)) return false;
    sessionStorage.setItem(VISITED_KEY, "yes");
    return true;
  } catch {
    return false;
  }
}

/**
 * After signing in, brings people back to the page they were on. Someone who arrives
 * already signed in starts at My boards; the Gallery tab still works as usual.
 */
export function useLanding() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const userId = user?.id;
  const arrivedHome = useRef<boolean | null>(null);

  useEffect(() => {
    arrivedHome.current ??= firstVisitInThisTab() && window.location.pathname === "/";
    if (loading) return;
    const startAtBoards = arrivedHome.current;
    arrivedHome.current = false;
    if (!userId) return;
    const back = takeReturnPath();
    const target = back ?? (startAtBoards ? "/my-boards" : null);
    const here = window.location.pathname + window.location.search;
    if (target && target !== here) router.history.replace(target);
  }, [userId, loading, router]);
}
