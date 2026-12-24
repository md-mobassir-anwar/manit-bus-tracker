// THE ONLY PLACE THAT GETS DATA.
// Pages and components must call these functions, never mock.ts directly.

import type {
  AdminBus,
  AdminDriver,
  AuthUser,
  BusTiming,
  DriverAssignment,
  DriverTrip,
  LiveBus,
  Route,
  Stop,
} from "../types";
import { currentPositions, step } from "../data/simulator";

/** How often the fake GPS updates, in milliseconds (real drivers: every 5 s). */
const FAKE_UPDATE_MS = 2000;

const API_BASE =
  import.meta.env.VITE_API_URL ||
  `http://${window.location.hostname || "localhost"}:4000`;

async function requestJson<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
  });

  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    try {
      const body = (await res.json()) as { error?: { message?: string } };
      if (body?.error?.message) message = body.error.message;
    } catch {
      // ignore non-JSON error body
    }
    throw new Error(message);
  }

  return (await res.json()) as T;
}

// ---------- Student (public, no login) ----------

export async function getRoutes(): Promise<Route[]> {
  return requestJson<Route[]>("/api/public/routes");
}

export async function getLiveBuses(): Promise<LiveBus[]> {
  await requestJson("/api/public/buses");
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
  return requestJson<BusTiming[]>("/api/public/timings");
}

// ---------- Staff Auth (driver & admin) ----------

export async function getAuthUser(): Promise<AuthUser | null> {
  try {
    return await requestJson<AuthUser>("/api/auth/me");
  } catch {
    return null;
  }
}

export async function staffLogin(
  email: string,
  password: string,
  expectedRole: "driver" | "admin",
): Promise<AuthUser> {
  return requestJson<AuthUser>("/api/auth/login", {
    method: "POST",
    body: JSON.stringify({ email, password, expectedRole }),
  });
}

export async function staffLogout(): Promise<void> {
  await requestJson("/api/auth/logout", { method: "POST" });
}

// ---------- Driver ----------

export async function getDriverAssignment(): Promise<DriverAssignment> {
  return requestJson<DriverAssignment>("/api/driver/assignment");
}

export async function getDriverTrip(): Promise<DriverTrip> {
  return requestJson<DriverTrip>("/api/driver/trip");
}

export async function startDriverTrip(): Promise<DriverTrip> {
  return requestJson<DriverTrip>("/api/driver/trip/start", { method: "POST" });
}

export async function endDriverTrip(): Promise<DriverTrip> {
  return requestJson<DriverTrip>("/api/driver/trip/end", { method: "POST" });
}

// ---------- Admin ----------

export async function getAdminBuses(): Promise<AdminBus[]> {
  return requestJson<AdminBus[]>("/api/admin/buses");
}

export async function saveAdminBus(
  input: Omit<AdminBus, "id"> & { id?: number },
): Promise<AdminBus[]> {
  if (input.id) {
    return requestJson<AdminBus[]>(`/api/admin/buses/${input.id}`, {
      method: "PATCH",
      body: JSON.stringify(input),
    });
  }
  return requestJson<AdminBus[]>("/api/admin/buses", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export async function deleteAdminBus(id: number): Promise<AdminBus[]> {
  return requestJson<AdminBus[]>(`/api/admin/buses/${id}`, { method: "DELETE" });
}

export async function getAdminStops(): Promise<Stop[]> {
  return requestJson<Stop[]>("/api/admin/stops");
}

export async function saveAdminStop(
  input: Omit<Stop, "id"> & { id?: number },
): Promise<Stop[]> {
  if (input.id) {
    return requestJson<Stop[]>(`/api/admin/stops/${input.id}`, {
      method: "PATCH",
      body: JSON.stringify(input),
    });
  }
  return requestJson<Stop[]>("/api/admin/stops", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export async function deleteAdminStop(id: number): Promise<Stop[]> {
  return requestJson<Stop[]>(`/api/admin/stops/${id}`, { method: "DELETE" });
}

export async function getAdminRoutes(): Promise<Route[]> {
  return requestJson<Route[]>("/api/admin/routes");
}

export async function saveAdminRoute(input: {
  id?: number;
  code: string;
  name: string;
  color: string;
  stopIds: number[];
}): Promise<Route[]> {
  if (input.id) {
    return requestJson<Route[]>(`/api/admin/routes/${input.id}`, {
      method: "PATCH",
      body: JSON.stringify(input),
    });
  }
  return requestJson<Route[]>("/api/admin/routes", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export async function deleteAdminRoute(id: number): Promise<Route[]> {
  return requestJson<Route[]>(`/api/admin/routes/${id}`, { method: "DELETE" });
}

export async function getAdminDrivers(): Promise<AdminDriver[]> {
  return requestJson<AdminDriver[]>("/api/admin/drivers");
}

export async function saveAdminDriver(input: {
  id?: number;
  name: string;
  email: string;
  password?: string;
  isActive: boolean;
  assignedBusId: number | null;
  assignedRouteId: number | null;
}): Promise<AdminDriver[]> {
  if (input.id) {
    return requestJson<AdminDriver[]>(`/api/admin/drivers/${input.id}`, {
      method: "PATCH",
      body: JSON.stringify(input),
    });
  }
  return requestJson<AdminDriver[]>("/api/admin/drivers", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export async function deleteAdminDriver(id: number): Promise<AdminDriver[]> {
  return requestJson<AdminDriver[]>(`/api/admin/drivers/${id}`, { method: "DELETE" });
}
