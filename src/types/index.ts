// Shared data shapes. The real server (later) must return the same shapes.
// Public types never contain driver details.

export interface Stop {
  id: number;
  name: string;
  lat: number;
  lng: number;
}

export interface Route {
  id: number;
  code: string; // e.g. "R1"
  name: string;
  color: string; // e.g. "#2563EB"
  /** Stops in travel order. The bus goes from the last stop back to the first. */
  stops: Stop[];
}

/** Latest public position of one running bus. */
export interface LiveBus {
  busId: number;
  busNumber: string;
  routeId: number;
  lat: number;
  lng: number;
  /** 0–359 degrees, 0 = north, null if unknown */
  heading: number | null;
  /** Recent average speed in km/h, null if unknown */
  speedKmh?: number | null;
  nextStopId: number;
  nextStopName: string;
  /** ISO time of the last GPS update */
  updatedAt: string;
}

export interface BusTiming {
  id: number;
  routeId: number;
  /** 24-hour "HH:MM" in India time (IST) */
  departureTime: string;
  fromStopName: string;
  note?: string;
}

export interface AuthUser {
  id: number;
  name: string;
  email: string;
  role: "driver" | "admin";
}

export interface DriverAssignment {
  busNumber: string;
  registrationNo: string;
  route: Route;
}

export interface DriverTrip {
  status: "idle" | "running";
  tripId?: number;
  startedAt: string | null;
}

export interface AdminBus {
  id: number;
  busNumber: string;
  registrationNo: string;
  capacity: number;
  isActive: boolean;
}

export interface AdminDriver {
  id: number;
  name: string;
  email: string;
  isActive: boolean;
  assignedBusId: number | null;
  assignedRouteId: number | null;
}

export interface AdminLiveTrip {
  tripId: number;
  driverName: string;
  busNumber: string;
  routeCode: string;
  routeName: string;
  routeColor: string;
  startedAt: string;
  lastUpdatedAt: string | null;
}
