import { describe, expect, it } from "vitest";

import { saveWay } from "@/lib/board/save-picture";

const IPHONE =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko)";
const MAC =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Safari/605.1.15";
const ANDROID =
  "Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36";
const ANDROID_APP =
  "Mozilla/5.0 (Linux; Android 15; Pixel 9 Build/X; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/140.0.0.0 Mobile Safari/537.36";

describe("how a picture is saved", () => {
  it("uses the share sheet on iPhone and iPad", () => {
    expect(saveWay({ userAgent: IPHONE, touchPoints: 5, canShare: true })).toBe("share");
    expect(saveWay({ userAgent: MAC, touchPoints: 5, canShare: true })).toBe("share");
  });

  it("never downloads on an iPhone that can't share, because that opens the picture instead", () => {
    expect(saveWay({ userAgent: IPHONE, touchPoints: 5, canShare: false })).toBe("elsewhere");
  });

  it("downloads on Android, where the share sheet can't save", () => {
    expect(saveWay({ userAgent: ANDROID, touchPoints: 5, canShare: true })).toBe("download");
  });

  it("never downloads inside another Android app", () => {
    expect(saveWay({ userAgent: ANDROID_APP, touchPoints: 5, canShare: false })).toBe("elsewhere");
  });

  it("downloads on a computer", () => {
    expect(saveWay({ userAgent: MAC, touchPoints: 0, canShare: true })).toBe("download");
  });
});
