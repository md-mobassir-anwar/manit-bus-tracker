// THE ONLY PLACE THAT GETS DATA.
// Pages and components must call these functions, never mock.ts directly.
//
// Now:   sample data + a fake movement timer.
// Later: getRoutes()        -> fetch(`${API_URL}/api/public/routes`)
//        getLiveBuses()     -> fetch(`${API_URL}/api/public/live/buses`)
//        subscribeToLiveBuses() -> Socket.IO "live:subscribe" + "bus:location"
// Keep the function names and return shapes the same, so pages keep working.

import type {
  AdminBus,
  AdminDriver,
  BusTiming,
  DemoAdminUser,
  DemoDriverUser,
  DriverAssignment,
  DriverTrip,
  LiveBus,
  Route,
  Stop,
} from "../types";
import {
  mockAdminBuses,
  mockAdminDrivers,
  mockAdminUser,
  mockDriverAssignment,
  mockDriverUser,
  mockRoutes,
} from "../data/mock";
import { currentPositions, step } from "../data/simulator";

/** How often the fake GPS updates, in milliseconds (real drivers: every 5 s). */
const FAKE_UPDATE_MS = 2000;

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

const API_BASE =
  import.meta.env.VITE_API_URL ||
  `http://${window.location.hostname || "localhost"}:4000`;

async function fetchPublicJson<T>(path: string): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`);
  if (!res.ok) {
    throw new Error(`Request failed (${res.status})`);
  }
  return (await res.json()) as T;
}

export async function getRoutes(): Promise<Route[]> {
  return fetchPublicJson<Route[]>("/api/public/routes");
}

export async function getLiveBuses(): Promise<LiveBus[]> {
  await fetchPublicJson("/api/public/buses");
  return currentPositions();
}

/**
 * Calls onUpdate with fresh bus positions every few seconds.
 * Returns a function that stops the updates.
 */
export function subscribeToLiveBuses(onUpdate: (buses: LiveBus[]) => void): () => void {
  const timer = setInterval(() => onUpdate(step(FAKE_UPDATE_MS / 1000)), FAKE_UPDATE_MS);
  return () => clearInterval(timer);
}

export async function getTimings(): Promise<BusTiming[]> {
  return fetchPublicJson<BusTiming[]>("/api/public/timings");
}


const DEMO_DRIVER_KEY = "manit_demo_driver";
let demoTripState: DriverTrip = { status: "idle", startedAt: null };

export function getDemoDriver(): DemoDriverUser | null {
  try {
    const raw = sessionStorage.getItem(DEMO_DRIVER_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as DemoDriverUser;
  } catch {
    return null;
  }
}

export async function demoDriverLogin(email: string): Promise<DemoDriverUser> {
  await wait(250);
  // Password is never stored. Save only non-sensitive demo profile in sessionStorage.
  const user: DemoDriverUser = {
    ...mockDriverUser,
    email: email.trim().toLowerCase(),
  };
  sessionStorage.setItem(DEMO_DRIVER_KEY, JSON.stringify(user));
  return user;
}

export async function demoDriverGoogleLogin(): Promise<DemoDriverUser> {
  await wait(250);
  sessionStorage.setItem(DEMO_DRIVER_KEY, JSON.stringify(mockDriverUser));
  return structuredClone(mockDriverUser);
}

export async function demoDriverLogout(): Promise<void> {
  await wait(150);
  sessionStorage.removeItem(DEMO_DRIVER_KEY);
  demoTripState = { status: "idle", startedAt: null };
}

export async function getDriverAssignment(): Promise<DriverAssignment> {
  await wait(250);
  return structuredClone(mockDriverAssignment);
}

export async function getDriverTrip(): Promise<DriverTrip> {
  await wait(150);
  return { ...demoTripState };
}

export async function startDriverTrip(): Promise<DriverTrip> {
  await wait(200);
  demoTripState = { status: "running", startedAt: new Date().toISOString() };
  return { ...demoTripState };
}

export async function endDriverTrip(): Promise<DriverTrip> {
  await wait(200);
  demoTripState = { status: "idle", startedAt: null };
  return { ...demoTripState };
}


// ---------- Demo Admin (in-memory CRUD, no backend yet) ----------
const DEMO_ADMIN_KEY = "manit_demo_admin";

function initialAdminStops(): Stop[] {
  const byId = new Map<number, Stop>();
  for (const r of mockRoutes) {
    for (const s of r.stops) {
      if (!byId.has(s.id)) byId.set(s.id, { ...s });
    }
  }
  return Array.from(byId.values());
}

let adminBuses: AdminBus[] = structuredClone(mockAdminBuses);
let adminStops: Stop[] = initialAdminStops();
let adminRoutes: Route[] = structuredClone(mockRoutes);
let adminDrivers: AdminDriver[] = structuredClone(mockAdminDrivers);

const nextId = (items: { id: number }[]) =>
  items.reduce((max, item) => Math.max(max, item.id), 0) + 1;

export function getDemoAdmin(): DemoAdminUser | null {
  try {
    const raw = sessionStorage.getItem(DEMO_ADMIN_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as DemoAdminUser;
  } catch {
    return null;
  }
}

export async function demoAdminLogin(email: string): Promise<DemoAdminUser> {
  await wait(250);
  // Password is never stored. Save only non-sensitive demo profile in sessionStorage.
  const user: DemoAdminUser = {
    ...mockAdminUser,
    email: email.trim().toLowerCase(),
  };
  sessionStorage.setItem(DEMO_ADMIN_KEY, JSON.stringify(user));
  return user;
}

export async function demoAdminGoogleLogin(): Promise<DemoAdminUser> {
  await wait(250);
  sessionStorage.setItem(DEMO_ADMIN_KEY, JSON.stringify(mockAdminUser));
  return structuredClone(mockAdminUser);
}

export async function demoAdminLogout(): Promise<void> {
  await wait(150);
  sessionStorage.removeItem(DEMO_ADMIN_KEY);
}

export async function getAdminBuses(): Promise<AdminBus[]> {
  await wait(200);
  return structuredClone(adminBuses);
}

export async function saveAdminBus(input: Omit<AdminBus, "id"> & { id?: number }): Promise<AdminBus[]> {
  await wait(150);
  if (input.id) {
    adminBuses = adminBuses.map((b) => (b.id === input.id ? { ...b, ...input, id: input.id } : b));
  } else {
    adminBuses = [...adminBuses, { ...input, id: nextId(adminBuses) }];
  }
  return structuredClone(adminBuses);
}

export async function deleteAdminBus(id: number): Promise<AdminBus[]> {
  await wait(150);
  adminBuses = adminBuses.filter((b) => b.id !== id);
  return structuredClone(adminBuses);
}

export async function getAdminStops(): Promise<Stop[]> {
  await wait(200);
  return structuredClone(adminStops);
}

export async function saveAdminStop(input: Omit<Stop, "id"> & { id?: number }): Promise<Stop[]> {
  await wait(150);
  if (input.id) {
    const updated: Stop = { ...input, id: input.id };
    adminStops = adminStops.map((s) => (s.id === input.id ? updated : s));
    adminRoutes = adminRoutes.map((r) => ({
      ...r,
      stops: r.stops.map((s) => (s.id === input.id ? updated : s)),
    }));
  } else {
    adminStops = [...adminStops, { ...input, id: nextId(adminStops) }];
  }
  return structuredClone(adminStops);
}

export async function deleteAdminStop(id: number): Promise<Stop[]> {
  await wait(150);
  adminStops = adminStops.filter((s) => s.id !== id);
  adminRoutes = adminRoutes.map((r) => ({
    ...r,
    stops: r.stops.filter((s) => s.id !== id),
  }));
  return structuredClone(adminStops);
}

export async function getAdminRoutes(): Promise<Route[]> {
  await wait(200);
  return structuredClone(adminRoutes);
}

export async function saveAdminRoute(
  input: Omit<Route, "id"> & { id?: number },
): Promise<Route[]> {
  await wait(150);
  if (input.id) {
    adminRoutes = adminRoutes.map((r) => (r.id === input.id ? { ...input, id: input.id } : r));
  } else {
    adminRoutes = [...adminRoutes, { ...input, id: nextId(adminRoutes) }];
  }
  return structuredClone(adminRoutes);
}

export async function deleteAdminRoute(id: number): Promise<Route[]> {
  await wait(150);
  adminRoutes = adminRoutes.filter((r) => r.id !== id);
  return structuredClone(adminRoutes);
}

export async function getAdminDrivers(): Promise<AdminDriver[]> {
  await wait(200);
  return structuredClone(adminDrivers);
}

export async function saveAdminDriver(
  input: Omit<AdminDriver, "id"> & { id?: number },
): Promise<AdminDriver[]> {
  await wait(150);
  if (input.id) {
    adminDrivers = adminDrivers.map((d) =>
      d.id === input.id ? { ...d, ...input, id: input.id } : d,
    );
  } else {
    adminDrivers = [...adminDrivers, { ...input, id: nextId(adminDrivers) }];
  }
  return structuredClone(adminDrivers);
}

export async function deleteAdminDriver(id: number): Promise<AdminDriver[]> {
  await wait(150);
  adminDrivers = adminDrivers.filter((d) => d.id !== id);
  return structuredClone(adminDrivers);
}
