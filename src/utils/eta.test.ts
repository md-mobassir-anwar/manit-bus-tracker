import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { bearingDeg, calculateStopEta } from "./eta.ts";
import type { LiveBus, Route } from "../types/index.ts";

// Square loop around MANIT (~1 km per side)
const sampleRoute: Route = {
  id: 1,
  code: "R1",
  name: "Test Loop",
  color: "#2563EB",
  stops: [
    { id: 1, name: "Stop 1 (SW)", lat: 23.210, lng: 77.400 },
    { id: 2, name: "Stop 2 (NW)", lat: 23.220, lng: 77.400 },
    { id: 3, name: "Stop 3 (NE)", lat: 23.220, lng: 77.410 },
    { id: 4, name: "Stop 4 (SE)", lat: 23.210, lng: 77.410 },
  ],
};

const now = Date.parse("2026-12-24T12:00:00.000Z");

function makeBus(overrides: Partial<LiveBus> = {}): LiveBus {
  return {
    busId: 1,
    busNumber: "MANIT-01",
    routeId: 1,
    lat: 23.215,
    lng: 77.400,
    heading: Math.round(bearingDeg(23.210, 77.400, 23.220, 77.400)), // North (~0 deg)
    speedKmh: 24,
    nextStopId: 2,
    nextStopName: "Stop 2 (NW)",
    updatedAt: new Date(now - 5_000).toISOString(),
    ...overrides,
  };
}

describe("calculateStopEta", () => {
  it("calculates distance along the route in direction of travel", () => {
    // Bus is halfway between Stop 1 and Stop 2 (~556 m from Stop 2, ~1580 m from Stop 3)
    const bus = makeBus({ speedKmh: 20 });
    const etaStop2 = calculateStopEta(bus, sampleRoute, 2, now);
    const etaStop3 = calculateStopEta(bus, sampleRoute, 3, now);

    assert.equal(etaStop2.status, "ok");
    assert.equal(etaStop3.status, "ok");
    if (etaStop2.status === "ok" && etaStop3.status === "ok") {
      assert.ok(etaStop3.distanceM > etaStop2.distanceM + 800);
      assert.ok(etaStop3.minutes > etaStop2.minutes);
    }
  });

  it("handles loop wrap-around when bus already passed the stop", () => {
    // Bus is on segment Stop 2 -> Stop 3 heading East; Stop 1 is behind it on the loop
    const bus = makeBus({
      lat: 23.220,
      lng: 77.405,
      heading: Math.round(bearingDeg(23.220, 77.400, 23.220, 77.410)), // East (~90 deg)
      speedKmh: 20,
    });
    const etaStop1 = calculateStopEta(bus, sampleRoute, 1, now);

    assert.equal(etaStop1.status, "ok");
    if (etaStop1.status === "ok") {
      // Must go Stop 3 -> Stop 4 -> Stop 1 (~2.6 km)
      assert.ok(etaStop1.distanceM > 2000);
      assert.ok(etaStop1.minutes >= 6);
    }
  });

  it("uses sensible default speed when stopped or speed is missing", () => {
    const stoppedBus = makeBus({ speedKmh: 0 });
    const noSpeedBus = makeBus({ speedKmh: null });

    const etaStopped = calculateStopEta(stoppedBus, sampleRoute, 3, now);
    const etaNoSpeed = calculateStopEta(noSpeedBus, sampleRoute, 3, now);

    assert.equal(etaStopped.status, "ok");
    assert.equal(etaNoSpeed.status, "ok");
    if (etaStopped.status === "ok" && etaNoSpeed.status === "ok") {
      assert.equal(etaStopped.minutes, etaNoSpeed.minutes);
    }
  });

  it("returns Arriving when bus is very close to the stop", () => {
    const bus = makeBus({ lat: 23.2198, lng: 77.400 }); // ~22 m before Stop 2
    const eta = calculateStopEta(bus, sampleRoute, 2, now);

    assert.equal(eta.status, "arriving");
    assert.equal(eta.label, "Arriving");
  });

  it("returns ETA unavailable when location is old", () => {
    const oldBus = makeBus({ updatedAt: new Date(now - 90_000).toISOString() });
    const eta = calculateStopEta(oldBus, sampleRoute, 2, now);

    assert.equal(eta.status, "unavailable");
    if (eta.status === "unavailable") {
      assert.equal(eta.reason, "old_location");
    }
  });

  it("returns ETA unavailable when bus is off its route", () => {
    const offRouteBus = makeBus({ lat: 23.250, lng: 77.450 }); // several km away
    const eta = calculateStopEta(offRouteBus, sampleRoute, 2, now);

    assert.equal(eta.status, "unavailable");
    if (eta.status === "unavailable") {
      assert.equal(eta.reason, "off_route");
    }
  });

  it("returns ETA unavailable when direction is unknown", () => {
    const unknownHeadingBus = makeBus({ heading: null });
    const eta = calculateStopEta(unknownHeadingBus, sampleRoute, 2, now);

    assert.equal(eta.status, "unavailable");
    if (eta.status === "unavailable") {
      assert.equal(eta.reason, "unknown_direction");
    }
  });
});
