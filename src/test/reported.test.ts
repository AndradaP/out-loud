import { renderHook } from "@testing-library/react";
import { act } from "react";
import { expect, it } from "vitest";

import { forgetReported, rememberReported, useReported } from "@/lib/boards/reported";

it("leaves a reported board out until the admin finds it fine in the same browser", () => {
  const { result } = renderHook(useReported);
  act(() => rememberReported("a"));
  act(() => rememberReported("b"));
  expect(result.current).toEqual(["b", "a"]);
  act(() => forgetReported("a"));
  expect(result.current).toEqual(["b"]);
  expect(localStorage.getItem("out-loud-reported")).toBe('["b"]');
});
