// THE ONLY PLACE THAT GETS DATA.
// Pages and components must call these functions, never mock.ts directly.
//
// Now:   sample data + a fake movement timer.
// Later: getRoutes()        -> fetch(`${API_URL}/api/public/routes`)
//        getLiveBuses()     -> fetch(`${API_URL}/api/public/live/buses`)
//        subscribeToLiveBuses() -> Socket.IO "live:subscribe" + "bus:location"
// Keep the function names and return shapes the same, so pages keep working.

import type {
  BusTiming,
  DemoDriverUser,
  DriverAssignment,
  DriverTrip,
  LiveBus,
  Route,
} from "../types";
import {
  mockDriverAssignment,
  mockDriverUser,
  mockRoutes,
  mockTimings,
} from "../data/mock";
import { currentPositions, step } from "../data/simulator";

/** How often the fake GPS updates, in milliseconds (real drivers: every 5 s). */
const FAKE_UPDATE_MS = 2000;

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export async function getRoutes(): Promise<Route[]> {
  await wait(300); // pretend network delay
  return structuredClone(mockRoutes);
}

export async function getLiveBuses(): Promise<LiveBus[]> {
  await wait(300);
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
  await wait(300);
  return structuredClone(mockTimings);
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
