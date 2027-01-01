// Signing in leaves the app for a moment. This remembers which page to come back to.
const KEY = "out-loud-return";
const LIFETIME_MS = 60 * 60 * 1000;

export function rememberReturnPath() {
  try {
    const path = window.location.pathname + window.location.search;
    localStorage.setItem(KEY, JSON.stringify({ path, at: Date.now() }));
  } catch {
    // Without storage people land on My boards instead.
  }
}

export function takeReturnPath(): string | null {
  try {
    const saved = localStorage.getItem(KEY);
    localStorage.removeItem(KEY);
    if (!saved) return null;
    const { path, at } = JSON.parse(saved) as { path: unknown; at: unknown };
    const fresh = typeof at === "number" && Date.now() - at < LIFETIME_MS;
    // Only ever a page of this app, never another site.
    return fresh && typeof path === "string" && /^\/(?!\/)/.test(path) ? path : null;
  } catch {
    return null;
  }
}
