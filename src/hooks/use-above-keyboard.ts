import { useEffect, useState, type CSSProperties } from "react";

const GAP = 12;

/**
 * Moves a window to the top of the part of the screen that is left while a phone's keyboard
 * is open, so that its buttons aren't behind the keyboard. Undefined while there is none.
 */
export function useAboveKeyboard(): CSSProperties | undefined {
  const [area, setArea] = useState<{ top: number; height: number } | null>(null);
  useEffect(() => {
    const viewport = window.visualViewport;
    if (!viewport) return;
    const measure = () => {
      const covered = document.documentElement.clientHeight - viewport.height;
      // Zooming in also leaves less of the page in view, but isn't a keyboard.
      const keyboard = covered > 150 && viewport.scale < 1.05;
      setArea(keyboard ? { top: viewport.offsetTop, height: viewport.height } : null);
    };
    measure();
    viewport.addEventListener("resize", measure);
    viewport.addEventListener("scroll", measure);
    return () => {
      viewport.removeEventListener("resize", measure);
      viewport.removeEventListener("scroll", measure);
    };
  }, []);
  if (!area) return undefined;
  return {
    top: area.top + GAP,
    translate: "-50% 0",
    maxHeight: area.height - 2 * GAP,
    overflowY: "auto",
  };
}
