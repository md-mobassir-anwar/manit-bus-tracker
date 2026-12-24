// SAMPLE DATA ONLY. Real buses, routes and stops are not confirmed yet.
// Positions are approximate and only for testing the map.
// Only src/services/api.ts may import this file.

import type { Route } from "../types";

const mainGate = { id: 1, name: "MANIT Main Gate", lat: 23.2128, lng: 77.4093 };

export const mockRoutes: Route[] = [
  {
    id: 1,
    code: "R1",
    name: "Campus Loop (sample)",
    color: "#2563EB",
    stops: [
      mainGate,
      { id: 2, name: "Academic Block (sample)", lat: 23.2150, lng: 77.4068 },
      { id: 3, name: "Central Library (sample)", lat: 23.2172, lng: 77.4058 },
      { id: 4, name: "Hostel Area (sample)", lat: 23.2186, lng: 77.4098 },
    ],
  },
  {
    id: 2,
    code: "R2",
    name: "City Line (sample)",
    color: "#EA580C",
    stops: [
      mainGate,
      { id: 5, name: "City Stop A (sample)", lat: 23.2108, lng: 77.4165 },
      { id: 6, name: "City Stop B (sample)", lat: 23.2150, lng: 77.4195 },
      { id: 7, name: "City Stop C (sample)", lat: 23.2205, lng: 77.4150 },
    ],
  },
];

/** Sample buses. startProgress = 0..1 along the route loop. speedMps = metres per second (9 m/s ≈ 32 km/h). */
export const mockBuses = [
  { busId: 1, busNumber: "MANIT-01", routeId: 1, startProgress: 0.0, speedMps: 9 },
  { busId: 2, busNumber: "MANIT-02", routeId: 1, startProgress: 0.5, speedMps: 8 },
  { busId: 3, busNumber: "MANIT-03", routeId: 2, startProgress: 0.2, speedMps: 11 },
];
