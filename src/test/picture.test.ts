import { describe, expect, it } from "vitest";

import { pictureFileName } from "@/lib/board/picture";

describe("the saved picture's file name", () => {
  it("uses the board's name", () => {
    expect(pictureFileName("Țara mea")).toBe("Țara mea.png");
  });

  it("leaves out characters that files can't have", () => {
    expect(pictureFileName('My/board: "2027"?\n')).toBe("Myboard 2027.png");
    expect(pictureFileName("..hidden")).toBe("hidden.png");
  });

  it("still has a name when nothing is left", () => {
    expect(pictureFileName(" // ")).toBe("Vision board.png");
  });
});
