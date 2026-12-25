import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { detectPanelSwipe } from "./panelGesture.ts";

describe("detectPanelSwipe", () => {
  it("returns collapse on upward vertical swipe", () => {
    assert.equal(detectPanelSwipe(4, -40), "collapse");
  });

  it("returns expand on downward vertical swipe", () => {
    assert.equal(detectPanelSwipe(-5, 42), "expand");
  });

  it("ignores small jitter below threshold", () => {
    assert.equal(detectPanelSwipe(0, -15), null);
    assert.equal(detectPanelSwipe(2, 18), null);
  });

  it("ignores horizontal drags", () => {
    assert.equal(detectPanelSwipe(60, -35), null);
  });
});
