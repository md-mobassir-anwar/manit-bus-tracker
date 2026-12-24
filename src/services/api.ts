// THE ONLY PLACE THAT GETS DATA.
// Pages and components must call these functions, never mock.ts directly.
//
// Now:   sample data + a fake movement timer.
// Later: getRoutes()        -> fetch(`${API_URL}/api/public/routes`)
//        getLiveBuses()     -> fetch(`${API_URL}/api/public/live/buses`)
//        subscribeToLiveBuses() -> Socket.IO "live:subscribe" + "bus:location"
// Keep the function names and return shapes the same, so pages keep working.

import type { BusTiming, LiveBus, Route } from "../types";
import { mockRoutes, mockTimings } from "../data/mock";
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
