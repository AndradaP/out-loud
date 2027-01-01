import { describe, expect, it } from "vitest";

import { isInApp } from "@/lib/in-app";

const IPHONE =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko)";
const ANDROID = "Mozilla/5.0 (Linux; Android 15; Pixel 9";
const CHROME = "AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/143.0.0.0 Mobile";
const check = (userAgent: string, standalone = false) => isInApp({ userAgent, standalone });

describe("isInApp", () => {
  it.each([
    ["LinkedIn on iPhone", `${IPHONE} Mobile/15E148 [LinkedInApp]/9.31`],
    ["X on iPhone", `${IPHONE} Mobile/15E148 Twitter for iPhone/11.50`],
    ["X on iPhone, saying Safari", `${IPHONE} Mobile/15E148 Safari/604.1 Twitter for iPhone`],
    ["Instagram on iPhone", `${IPHONE} Mobile/22F76 Instagram 400.0.0`],
    ["an unknown app on iPhone", `${IPHONE} Mobile/15E148`],
    ["LinkedIn on Android", `${ANDROID} Build/AP4A; wv) ${CHROME} Safari/537.36 [LinkedInApp]`],
    ["an unknown app on Android", `${ANDROID} Build/AP4A; wv) ${CHROME} Safari/537.36`],
  ])("recognises %s", (_name, userAgent) => expect(check(userAgent)).toBe(true));

  it.each([
    ["Safari on iPhone", `${IPHONE} Version/18.5 Mobile/15E148 Safari/604.1`],
    ["Chrome on iPhone", `${IPHONE} CriOS/143.0.0.0 Mobile/15E148 Safari/604.1`],
    ["Chrome on Android", "Mozilla/5.0 (Linux; Android 10; K) Chrome/143.0.0.0 Safari/537.36"],
    [
      "Safari on a Mac",
      "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Safari/605.1.15",
    ],
  ])("leaves %s alone", (_name, userAgent) => expect(check(userAgent)).toBe(false));

  it("leaves the app on an iPhone's home screen alone", () =>
    expect(check(`${IPHONE} Mobile/15E148`, true)).toBe(false));
});
