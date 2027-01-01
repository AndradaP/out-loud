// Puts the cursor where someone taps in a text they are writing. Browsers do this by themselves
// only for a tap right on the letters, which on a phone are often smaller than a fingertip.

/** What someone has written in a text so far. */
export function readText(node: HTMLElement) {
  return (node.innerText ?? node.textContent ?? "").replace(/\u00a0/g, " ").replace(/\n+$/, "");
}

type Spot = {
  node: Text;
  offset: number;
  /** Whether the place is level with a line of writing, and not above or below it. */
  level: boolean;
};

/** The place between two letters that lies nearest to a place on the page. */
export function nearestSpot(field: HTMLElement, x: number, y: number): Spot | null {
  const walker = document.createTreeWalker(field, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  let best: (Spot & { down: number; across: number }) | null = null;
  for (let node = walker.nextNode() as Text | null; node; node = walker.nextNode() as Text | null) {
    for (let at = 0; at < node.length; at++) {
      range.setStart(node, at);
      range.setEnd(node, at + 1);
      for (const { left, right, top, bottom } of range.getClientRects()) {
        // The nearest line comes first, then the nearest letter on it.
        const down = Math.max(top - y, y - bottom, 0);
        const across = Math.max(left - x, x - right, 0);
        if (best && (down > best.down || (down === best.down && across >= best.across))) continue;
        const after = x > (left + right) / 2 && node.data[at] !== "\n";
        best = { node, offset: at + (after ? 1 : 0), level: down === 0, down, across };
      }
    }
  }
  return best && { node: best.node, offset: best.offset, level: best.level };
}

/** Puts the cursor at the place nearest to one on the page. */
export function putCursor(field: HTMLElement, x: number, y: number) {
  const spot = nearestSpot(field, x, y);
  if (spot) window.getSelection()?.collapse(spot.node, spot.offset);
}
