// Things settle lightly where they line up: in the middle of the board, or perfectly straight.

/** What a gesture remembers about one line, so that it is as easy to leave as to find. */
export type Grip = { on: boolean; passed: boolean };

export const newGrip = (): Grip => ({ on: false, passed: false });

/**
 * Whether something `distance` away from its line settles on it. Once someone has moved past
 * the line it only catches from very near, so that things can also be put right beside it.
 * Moving well away makes it catch as before.
 */
export function settles(grip: Grip, distance: number, reach: number): boolean {
  const away = Math.abs(distance);
  if (away > reach * 3) grip.passed = false;
  const on = away <= (grip.passed ? reach / 3 : reach);
  if (grip.on && !on && away <= reach * 3) grip.passed = true;
  grip.on = on;
  return on;
}
