import type { LiveBus } from "../types";

export const ALERT_RADII_KM = [1, 1.25, 1.5] as const;
export type AlertRadiusKm = (typeof ALERT_RADII_KM)[number];

export const DEFAULT_STALE_BUS_MS = 60_000;
const EARTH_RADIUS_KM = 6_371;
const toRad = (deg: number) => (deg * Math.PI) / 180;

export interface Coordinates {
  lat: number;
  lng: number;
}

export function isValidCoordinate(lat: number, lng: number): boolean {
  return (
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= -90 &&
    lat <= 90 &&
    lng >= -180 &&
    lng <= 180 &&
    !(lat === 0 && lng === 0)
  );
}

/** Haversine distance between two coordinates in kilometres. Returns null for invalid coordinates. */
export function haversineKm(
  aLat: number,
  aLng: number,
  bLat: number,
  bLng: number,
): number | null {
  if (!isValidCoordinate(aLat, aLng) || !isValidCoordinate(bLat, bLng)) {
    return null;
  }

  const dLat = toRad(bLat - aLat);
  const dLng = toRad(bLng - aLng);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(aLat)) * Math.cos(toRad(bLat)) * Math.sin(dLng / 2) ** 2;

  return 2 * EARTH_RADIUS_KM * Math.asin(Math.sqrt(h));
}

export function formatDistanceKm(km: number): string {
  if (km < 1) {
    return `${Math.round(km * 1000)} m`;
  }
  return `${km.toFixed(2)} km`;
}

export function isValidLiveBus(
  bus: LiveBus,
  now = Date.now(),
  staleAfterMs = DEFAULT_STALE_BUS_MS,
): boolean {
  if (!isValidCoordinate(bus.lat, bus.lng)) return false;
  const updatedMs = new Date(bus.updatedAt).getTime();
  if (!Number.isFinite(updatedMs)) return false;
  return now - updatedMs <= staleAfterMs;
}

export interface EvaluateAlertsInput {
  userLocation: Coordinates | null;
  buses: LiveBus[];
  radiusKm: AlertRadiusKm;
  previouslyInsideBusIds: ReadonlySet<number>;
  now?: number;
  staleAfterMs?: number;
}

export interface EvaluateAlertsResult {
  nextInsideBusIds: Set<number>;
  newlyEnteredBuses: Array<{ bus: LiveBus; distanceKm: number }>;
  distancesByBusId: Map<number, number>;
}

/**
 * Evaluates which active buses are inside the selected radius and which ones
 * newly entered the proximity zone since the previous check.
 */
export function evaluateNearbyBusAlerts({
  userLocation,
  buses,
  radiusKm,
  previouslyInsideBusIds,
  now = Date.now(),
  staleAfterMs = DEFAULT_STALE_BUS_MS,
}: EvaluateAlertsInput): EvaluateAlertsResult {
  const nextInsideBusIds = new Set<number>();
  const newlyEnteredBuses: Array<{ bus: LiveBus; distanceKm: number }> = [];
  const distancesByBusId = new Map<number, number>();

  if (!userLocation || !isValidCoordinate(userLocation.lat, userLocation.lng)) {
    return { nextInsideBusIds, newlyEnteredBuses, distancesByBusId };
  }

  for (const bus of buses) {
    if (!isValidLiveBus(bus, now, staleAfterMs)) continue;

    const distanceKm = haversineKm(userLocation.lat, userLocation.lng, bus.lat, bus.lng);
    if (distanceKm === null) continue;

    distancesByBusId.set(bus.busId, distanceKm);

    if (distanceKm <= radiusKm) {
      nextInsideBusIds.add(bus.busId);
      if (!previouslyInsideBusIds.has(bus.busId)) {
        newlyEnteredBuses.push({ bus, distanceKm });
      }
    }
  }

  return { nextInsideBusIds, newlyEnteredBuses, distancesByBusId };
}

export function buildNearbyNotificationPayload(bus: LiveBus): {
  title: string;
  body: string;
  tag: string;
} {
  return {
    title: `Bus ${bus.busNumber}`,
    body: `This bus is nearby you! (${bus.busNumber})`,
    tag: `nearby-bus-${bus.busId}`,
  };
}

export interface NotificationApiLike {
  permission: NotificationPermission;
  requestPermission: () => Promise<NotificationPermission>;
}

export async function requestAlertPermission(
  notificationApi: NotificationApiLike | undefined,
): Promise<{
  granted: boolean;
  permission: NotificationPermission | "unsupported";
  message: string | null;
}> {
  if (!notificationApi) {
    return {
      granted: false,
      permission: "unsupported",
      message: "Browser notifications are not supported on this device/browser.",
    };
  }

  let perm = notificationApi.permission;
  if (perm === "default") {
    try {
      perm = await notificationApi.requestPermission();
    } catch {
      return {
        granted: false,
        permission: "denied",
        message: "Could not request notification permission.",
      };
    }
  }

  if (perm === "granted") {
    return { granted: true, permission: "granted", message: null };
  }

  return {
    granted: false,
    permission: perm,
    message:
      "Browser notifications are blocked. Allow notifications in your browser site settings to receive nearby bus alerts.",
  };
}
