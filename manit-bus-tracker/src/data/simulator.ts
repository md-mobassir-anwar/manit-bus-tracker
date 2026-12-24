// Fake "live tracking": moves the sample buses slowly along their routes.
// Used only by src/services/api.ts. Will be replaced by Socket.IO later.

import type { LiveBus, Route } from "../types";
import { bearingDeg, distanceM } from "../utils/geo";
import { mockBuses, mockRoutes } from "./mock";

interface Segment {
  fromLat: number;
  fromLng: number;
  toLat: number;
  toLng: number;
  toStopId: number;
  toStopName: string;
  lengthM: number;
}

/** Turns a route into a closed loop of straight segments (last stop → first stop). */
function buildLoop(route: Route): { segments: Segment[]; totalM: number } {
  const s = route.stops;
  const segments: Segment[] = s.map((from, i) => {
    const to = s[(i + 1) % s.length];
    return {
      fromLat: from.lat,
      fromLng: from.lng,
      toLat: to.lat,
      toLng: to.lng,
      toStopId: to.id,
      toStopName: to.name,
      lengthM: distanceM(from.lat, from.lng, to.lat, to.lng),
    };
  });
  return { segments, totalM: segments.reduce((sum, seg) => sum + seg.lengthM, 0) };
}

const loops = new Map(mockRoutes.map((r) => [r.id, buildLoop(r)]));

// Distance travelled (metres) for each bus.
const travelled = new Map(
  mockBuses.map((b) => [b.busId, b.startProgress * loops.get(b.routeId)!.totalM]),
);

function positionOf(bus: (typeof mockBuses)[number], updatedAt: string): LiveBus {
  const loop = loops.get(bus.routeId)!;
  let d = travelled.get(bus.busId)! % loop.totalM;
  let seg = loop.segments[0];
  for (const s of loop.segments) {
    seg = s;
    if (d <= s.lengthM) break;
    d -= s.lengthM;
  }
  const t = seg.lengthM === 0 ? 0 : d / seg.lengthM;
  return {
    busId: bus.busId,
    busNumber: bus.busNumber,
    routeId: bus.routeId,
    lat: seg.fromLat + (seg.toLat - seg.fromLat) * t,
    lng: seg.fromLng + (seg.toLng - seg.fromLng) * t,
    heading: Math.round(bearingDeg(seg.fromLat, seg.fromLng, seg.toLat, seg.toLng)),
    nextStopId: seg.toStopId,
    nextStopName: seg.toStopName,
    updatedAt,
  };
}

export function currentPositions(): LiveBus[] {
  const now = new Date().toISOString();
  return mockBuses.map((b) => positionOf(b, now));
}

/** Moves every bus forward by its speed × seconds. */
export function step(seconds: number): LiveBus[] {
  for (const b of mockBuses) {
    travelled.set(b.busId, travelled.get(b.busId)! + b.speedMps * seconds);
  }
  return currentPositions();
}
