import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  buildNearbyNotificationPayload,
  evaluateNearbyBusAlerts,
  haversineKm,
  requestAlertPermission,
  type NotificationApiLike,
} from "./nearbyAlerts.ts";
import { startLocationWatcher, type GeolocationLike } from "../hooks/useUserLocation.ts";
import type { LiveBus } from "../types/index.ts";

const now = Date.parse("2026-12-25T10:00:00.000Z");
const user = { lat: 23.2128, lng: 77.4093 }; // MANIT Main Gate

function makeBus(overrides: Partial<LiveBus> = {}): LiveBus {
  return {
    busId: 1,
    busNumber: "MANIT-01",
    routeId: 1,
    lat: 23.2178, // ~0.556 km north of user
    lng: 77.4093,
    heading: 0,
    speedKmh: 20,
    nextStopId: 2,
    nextStopName: "Academic Block",
    updatedAt: new Date(now - 5_000).toISOString(),
    ...overrides,
  };
}

describe("haversineKm", () => {
  it("calculates Haversine distance accurately in kilometres", () => {
    const km = haversineKm(23.2128, 77.4093, 23.2218, 77.4093); // ~0.009 deg lat ≈ 1.00 km
    assert.ok(km !== null);
    assert.ok(km > 0.98 && km < 1.02, `Expected ~1.00 km, got ${km}`);
  });

  it("returns null for invalid coordinates", () => {
    assert.equal(haversineKm(NaN, 77.4, 23.2, 77.4), null);
    assert.equal(haversineKm(0, 0, 23.2, 77.4), null);
    assert.equal(haversineKm(95, 77.4, 23.2, 77.4), null);
  });
});

describe("evaluateNearbyBusAlerts", () => {
  it("detects bus inside vs outside the selected radius", () => {
    const nearBus = makeBus({ busId: 1, lat: 23.2178, lng: 77.4093 }); // ~0.56 km
    const farBus = makeBus({ busId: 2, busNumber: "MANIT-02", lat: 23.2268, lng: 77.4093 }); // ~1.56 km

    const res = evaluateNearbyBusAlerts({
      userLocation: user,
      buses: [nearBus, farBus],
      radiusKm: 1.25,
      previouslyInsideBusIds: new Set(),
      now,
    });

    assert.equal(res.nextInsideBusIds.has(1), true);
    assert.equal(res.nextInsideBusIds.has(2), false);
    assert.equal(res.newlyEnteredBuses.length, 1);
    assert.equal(res.newlyEnteredBuses[0].bus.busNumber, "MANIT-01");

    const payload = buildNearbyNotificationPayload(nearBus);
    assert.ok(payload.body.includes("This bus is nearby you!"));
    assert.ok(payload.body.includes("MANIT-01"));
  });

  it("does not repeat notifications while the bus stays inside the zone", () => {
    const bus = makeBus({ busId: 1, lat: 23.2178, lng: 77.4093 });

    const first = evaluateNearbyBusAlerts({
      userLocation: user,
      buses: [bus],
      radiusKm: 1,
      previouslyInsideBusIds: new Set(),
      now,
    });
    assert.equal(first.newlyEnteredBuses.length, 1);

    const second = evaluateNearbyBusAlerts({
      userLocation: user,
      buses: [{ ...bus, lat: 23.2168 }], // moved closer, still inside
      radiusKm: 1,
      previouslyInsideBusIds: first.nextInsideBusIds,
      now: now + 5_000,
    });
    assert.equal(second.newlyEnteredBuses.length, 0);
    assert.equal(second.nextInsideBusIds.has(1), true);
  });

  it("fires a new notification after the bus exits and re-enters the zone", () => {
    const insideBus = makeBus({ busId: 1, lat: 23.2178, lng: 77.4093 }); // ~0.56 km
    const outsideBus = makeBus({ busId: 1, lat: 23.2300, lng: 77.4093 }); // ~1.91 km

    const enter1 = evaluateNearbyBusAlerts({
      userLocation: user,
      buses: [insideBus],
      radiusKm: 1,
      previouslyInsideBusIds: new Set(),
      now,
    });
    assert.equal(enter1.newlyEnteredBuses.length, 1);

    const exit = evaluateNearbyBusAlerts({
      userLocation: user,
      buses: [outsideBus],
      radiusKm: 1,
      previouslyInsideBusIds: enter1.nextInsideBusIds,
      now: now + 10_000,
    });
    assert.equal(exit.newlyEnteredBuses.length, 0);
    assert.equal(exit.nextInsideBusIds.has(1), false);

    const reEnter = evaluateNearbyBusAlerts({
      userLocation: user,
      buses: [insideBus],
      radiusKm: 1,
      previouslyInsideBusIds: exit.nextInsideBusIds,
      now: now + 20_000,
    });
    assert.equal(reEnter.newlyEnteredBuses.length, 1);
  });

  it("ignores invalid or stale bus GPS coordinates", () => {
    const staleBus = makeBus({ busId: 1, updatedAt: new Date(now - 90_000).toISOString() });
    const invalidBus = makeBus({ busId: 2, lat: NaN, lng: 77.4093 });

    const res = evaluateNearbyBusAlerts({
      userLocation: user,
      buses: [staleBus, invalidBus],
      radiusKm: 1.5,
      previouslyInsideBusIds: new Set(),
      now,
    });

    assert.equal(res.newlyEnteredBuses.length, 0);
    assert.equal(res.nextInsideBusIds.size, 0);
  });
});

describe("permissions and watcher cleanup", () => {
  it("handles notification permission denied", async () => {
    const mockNotification: NotificationApiLike = {
      permission: "default",
      requestPermission: async () => "denied",
    };

    const result = await requestAlertPermission(mockNotification);
    assert.equal(result.granted, false);
    assert.equal(result.permission, "denied");
    assert.ok(result.message && result.message.length > 0);
  });

  it("handles geolocation permission denied and cleans up watcher on stop", () => {
    let clearedId: number | null = null;
    let capturedError: string | null = null;

    const mockGeo: GeolocationLike = {
      watchPosition: (_onSuccess, onError) => {
        onError({ code: 1, PERMISSION_DENIED: 1, POSITION_UNAVAILABLE: 2, TIMEOUT: 3 });
        return 42;
      },
      clearWatch: (id) => {
        clearedId = id;
      },
    };

    const stop = startLocationWatcher(mockGeo, {
      onLocation: () => {},
      onError: (msg) => {
        capturedError = msg;
      },
    });

    assert.ok(capturedError && capturedError.includes("denied"));
    stop();
    assert.equal(clearedId, 42);
  });
});
