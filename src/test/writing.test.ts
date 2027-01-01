import { describe, expect, it } from "vitest";

import { amendHistory, commitHistory, createHistory, undoHistory } from "@/lib/board/history";
import { alignOf } from "@/lib/board/types";

describe("sliding a size", () => {
  it("is taken back in one go", () => {
    let history = commitHistory(createHistory(40), 41);
    history = amendHistory(history, 45);
    history = amendHistory(history, 60);
    expect(history.present).toBe(60);
    expect(undoHistory(history).present).toBe(40);
  });
});

describe("aligning", () => {
  it("is in the middle unless chosen otherwise, also on older boards", () => {
    expect(alignOf({})).toBe("center");
    expect(alignOf({ align: "right" })).toBe("right");
    expect(alignOf({ align: "justify" as never })).toBe("center");
  });
});
