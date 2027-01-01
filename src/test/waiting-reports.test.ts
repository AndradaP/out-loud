import { expect, it } from "vitest";

import { waiting } from "@/lib/boards/reported";

it("counts reported boards that still need a decision", () => {
  expect(waiting([])).toBe(0);
  expect(
    waiting([
      { hidden: false, asked: false, reports: 5 },
      { hidden: false, asked: false, reports: 1 },
      { hidden: true, asked: false, reports: 3 },
      { hidden: true, asked: true, reports: 0 },
    ]),
  ).toBe(3);
});
