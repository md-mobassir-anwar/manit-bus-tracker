import type { LiveBus, Route } from "../types";

export const STALE_LOCATION_MS = 60_000;
export const OFF_ROUTE_MAX_M = 250;
export const ARRIVING_DISTANCE_M = 60;
export const DEFAULT_BUS_SPEED_KMH = 20;

const EARTH_RADIUS_M = 6_371_000;
const toRad = (d: number) => (d * Math.PI) / 180;

function distanceM(aLat: number, aLng: number, bLat: number, bLng: number): number {
  const dLat = toRad(bLat - aLat);
  const dLng = toRad(bLng - aLng);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(aLat)) * Math.cos(toRad(bLat)) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.sqrt(h));
}

export function bearingDeg(aLat: number, aLng: number, bLat: number, bLng: number): number {
  const y = Math.sin(toRad(bLng - aLng)) * Math.cos(toRad(bLat));
  const x =
    Math.cos(toRad(aLat)) * Math.sin(toRad(bLat)) -
    Math.sin(toRad(aLat)) * Math.cos(toRad(bLat)) * Math.cos(toRad(bLng - aLng));
  return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
}

export type EtaResult =
  | {
      status: "arriving";
      label: "Arriving";
      minutes: 0;
      distanceM: number;
      estimated: true;
    }
  | {
      status: "ok";
      label: string;
      minutes: number;
      distanceM: number;
      estimated: true;
    }
  | {
      status: "unavailable";
      label: "ETA unavailable";
      reason: "old_location" | "off_route" | "unknown_direction" | "invalid_route";
    };

function angularDiffDeg(a: number, b: number): number {
  const diff = Math.abs(a - b) % 360;
  return diff > 180 ? 360 - diff : diff;
}

/**
 * Projects point P onto segment AB using local equirectangular metres.
 * Returns { t in [0, 1], distM }.
 */
function projectPointOnSegment(
  pLat: number,
  pLng: number,
  aLat: number,
  aLng: number,
  bLat: number,
  bLng: number,
): { t: number; distM: number } {
  const cosLat = Math.cos((pLat * Math.PI) / 180);
  const mPerDegLat = 111_320;
  const mPerDegLng = 111_320 * cosLat;

  const ax = (aLng - pLng) * mPerDegLng;
  const ay = (aLat - pLat) * mPerDegLat;
  const bx = (bLng - pLng) * mPerDegLng;
  const by = (bLat - pLat) * mPerDegLat;

  const dx = bx - ax;
  const dy = by - ay;
  const lenSq = dx * dx + dy * dy;

  if (lenSq === 0) {
    return { t: 0, distM: Math.hypot(ax, ay) };
  }

  const t = Math.max(0, Math.min(1, -(ax * dx + ay * dy) / lenSq));
  const projX = ax + t * dx;
  const projY = ay + t * dy;
  return { t, distM: Math.hypot(projX, projY) };
}

/**
 * Estimates bus arrival time at targetStopId along the route loop
 * in the bus's direction of travel.
 */
export function calculateStopEta(
  bus: LiveBus,
  route: Route,
  targetStopId: number,
  now = Date.now(),
): EtaResult {
  if (!route || route.stops.length < 2) {
    return { status: "unavailable", label: "ETA unavailable", reason: "invalid_route" };
  }

  const targetIdx = route.stops.findIndex((s) => s.id === targetStopId);
  if (targetIdx === -1) {
    return { status: "unavailable", label: "ETA unavailable", reason: "invalid_route" };
  }

  const updatedMs = new Date(bus.updatedAt).getTime();
  if (!Number.isFinite(updatedMs) || now - updatedMs > STALE_LOCATION_MS) {
    return { status: "unavailable", label: "ETA unavailable", reason: "old_location" };
  }

  if (bus.heading == null || !Number.isFinite(bus.heading)) {
    return { status: "unavailable", label: "ETA unavailable", reason: "unknown_direction" };
  }

  const stops = route.stops;
  const n = stops.length;

  // Build loop segments: stops[i] -> stops[(i + 1) % n]
  const cumDist: number[] = [0];
  const segments = stops.map((from, i) => {
    const to = stops[(i + 1) % n];
    const lengthM = distanceM(from.lat, from.lng, to.lat, to.lng);
    cumDist.push(cumDist[i] + lengthM);
    return {
      idx: i,
      from,
      to,
      lengthM,
      bearing: bearingDeg(from.lat, from.lng, to.lat, to.lng),
      proj: projectPointOnSegment(bus.lat, bus.lng, from.lat, from.lng, to.lat, to.lng),
    };
  });

  const totalLoopM = cumDist[n];
  if (totalLoopM <= 0) {
    return { status: "unavailable", label: "ETA unavailable", reason: "invalid_route" };
  }

  const minDistToRoute = Math.min(...segments.map((s) => s.proj.distM));
  if (minDistToRoute > OFF_ROUTE_MAX_M) {
    return { status: "unavailable", label: "ETA unavailable", reason: "off_route" };
  }

  // Pick the closest nearby segment that matches the bus's direction of travel.
  const nearby = segments.filter((s) => s.proj.distM <= OFF_ROUTE_MAX_M);
  const aligned = nearby.filter((s) => angularDiffDeg(bus.heading!, s.bearing) <= 95);

  if (aligned.length === 0) {
    return { status: "unavailable", label: "ETA unavailable", reason: "unknown_direction" };
  }

  aligned.sort((a, b) => {
    const scoreA = a.proj.distM + angularDiffDeg(bus.heading!, a.bearing) * 0.5;
    const scoreB = b.proj.distM + angularDiffDeg(bus.heading!, b.bearing) * 0.5;
    return scoreA - scoreB;
  });

  const best = aligned[0];
  const busDistAlongLoop = cumDist[best.idx] + best.proj.t * best.lengthM;
  const targetDistAlongLoop = cumDist[targetIdx];

  let remainingM = targetDistAlongLoop - busDistAlongLoop;
  if (remainingM < -ARRIVING_DISTANCE_M) {
    // Bus already passed the target stop on this loop; wrap around the loop.
    remainingM += totalLoopM;
  } else if (remainingM < 0) {
    remainingM = 0;
  }

  if (remainingM <= ARRIVING_DISTANCE_M) {
    return {
      status: "arriving",
      label: "Arriving",
      minutes: 0,
      distanceM: Math.round(remainingM),
      estimated: true,
    };
  }

  const speedKmh =
    bus.speedKmh != null && Number.isFinite(bus.speedKmh) && bus.speedKmh >= 5
      ? Math.min(bus.speedKmh, 60)
      : DEFAULT_BUS_SPEED_KMH;
  const speedMps = (speedKmh * 1000) / 3600;
  const minutes = Math.max(1, Math.round(remainingM / speedMps / 60));

  return {
    status: "ok",
    label: `~${minutes} min`,
    minutes,
    distanceM: Math.round(remainingM),
    estimated: true,
  };
}
