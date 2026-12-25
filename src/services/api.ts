// THE ONLY PLACE THAT GETS DATA.
// Pages and components must call these functions, never mock.ts directly.

import { io, type Socket } from "socket.io-client";
import type {
  AdminBus,
  AdminDriver,
  AdminLiveTrip,
  AuthUser,
  BusTiming,
  DriverAssignment,
  DriverTrip,
  LiveBus,
  Route,
  Stop,
} from "../types";

const API_BASE =
  import.meta.env.VITE_API_URL ||
  (window.location.port === "5173"
    ? `http://${window.location.hostname || "localhost"}:4000`
    : "");

export class AuthError extends Error {
  status: number;
  code?: string;

  constructor(message: string, status: number, code?: string) {
    super(message);
    this.name = "AuthError";
    this.status = status;
    this.code = code;
  }
}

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
    let code: string | undefined;
    try {
      const body = (await res.json()) as { error?: { code?: string; message?: string } };
      if (body?.error?.message) message = body.error.message;
      if (body?.error?.code) code = body.error.code;
    } catch {
      // ignore non-JSON error body
    }
    if (res.status === 401 || res.status === 403) {
      throw new AuthError(message, res.status, code);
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
  return requestJson<LiveBus[]>("/api/public/live/buses");
}

export interface LiveBusCallbacks {
  onUpdate: (buses: LiveBus[]) => void;
  onConnectionChange?: (state: "connected" | "reconnecting") => void;
}

/**
 * Listens for real-time bus updates over Socket.IO and reconnects automatically.
 * Returns a function that closes the connection.
 */
export function subscribeToLiveBuses({
  onUpdate,
  onConnectionChange,
}: LiveBusCallbacks): () => void {
  const byBusId = new Map<number, LiveBus>();
  const socket: Socket = io(API_BASE, {
    withCredentials: true,
    reconnection: true,
  });

  const emitList = () => onUpdate(Array.from(byBusId.values()));

  const subscribe = () => {
    onConnectionChange?.("connected");
    socket.emit("live:subscribe", {}, (ack?: { ok?: boolean; buses?: LiveBus[] }) => {
      if (ack?.ok && Array.isArray(ack.buses)) {
        byBusId.clear();
        for (const b of ack.buses) byBusId.set(b.busId, b);
        emitList();
      }
    });
  };

  socket.on("connect", subscribe);
  socket.on("disconnect", () => onConnectionChange?.("reconnecting"));
  socket.on("connect_error", () => onConnectionChange?.("reconnecting"));

  socket.on("bus:location", (bus: LiveBus) => {
    byBusId.set(bus.busId, bus);
    emitList();
  });

  socket.on("trip:ended", (payload: { busId: number }) => {
    if (byBusId.delete(payload.busId)) {
      emitList();
    }
  });

  return () => {
    socket.disconnect();
  };
}

export interface DriverLocationAckStatus {
  connected: boolean;
  ackState?: "accepted" | "rejected";
  error?: string;
  at?: string;
}

export interface DriverSocketHandle {
  sendLocation: (pos: GeolocationPosition) => void;
  disconnect: () => void;
}

export function connectDriverSocket(
  tripId: number,
  onStatus: (info: DriverLocationAckStatus) => void,
): DriverSocketHandle {
  const socket: Socket = io(API_BASE, {
    withCredentials: true,
    reconnection: true,
  });

  let pendingPos: GeolocationPosition | null = null;

  const emitPosition = (pos: GeolocationPosition) => {
    const speedKmh =
      pos.coords.speed != null && Number.isFinite(pos.coords.speed)
        ? Math.round(pos.coords.speed * 3.6)
        : null;
    const heading =
      pos.coords.heading != null && Number.isFinite(pos.coords.heading)
        ? Math.round(pos.coords.heading)
        : null;

    socket.emit(
      "driver:location",
      {
        tripId,
        lat: pos.coords.latitude,
        lng: pos.coords.longitude,
        accuracy: pos.coords.accuracy,
        speed: speedKmh,
        heading,
        recordedAt: new Date(pos.timestamp).toISOString(),
      },
      (ack?: { ok?: boolean; error?: string }) => {
        const at = new Date().toISOString();
        if (ack?.ok) {
          onStatus({ connected: socket.connected, ackState: "accepted", at });
        } else {
          onStatus({
            connected: socket.connected,
            ackState: "rejected",
            error: ack?.error || "Server rejected location.",
            at,
          });
        }
      },
    );
  };

  socket.on("connect", () => {
    onStatus({ connected: true });
    if (pendingPos) {
      const queued = pendingPos;
      pendingPos = null;
      emitPosition(queued);
    }
  });
  socket.on("disconnect", () =>
    onStatus({ connected: false, error: "Connection lost. Reconnecting…" }),
  );
  socket.on("connect_error", () =>
    onStatus({ connected: false, error: "Cannot reach server. Reconnecting…" }),
  );

  return {
    sendLocation(pos: GeolocationPosition) {
      if (!socket.connected) {
        pendingPos = pos;
        onStatus({ connected: false, error: "Connecting to server…" });
        return;
      }
      emitPosition(pos);
    },
    disconnect() {
      pendingPos = null;
      socket.disconnect();
    },
  };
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

export async function getAdminLiveTrips(): Promise<AdminLiveTrip[]> {
  return requestJson<AdminLiveTrip[]>("/api/admin/live-trips");
}
