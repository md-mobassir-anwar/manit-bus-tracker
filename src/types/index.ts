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
  /** 0–359 degrees, 0 = north */
  heading: number;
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


export interface DemoDriverUser {
  id: number;
  name: string;
  email: string;
  role: "driver";
}

export interface DriverAssignment {
  busNumber: string;
  registrationNo: string;
  route: Route;
}

export interface DriverTrip {
  status: "idle" | "running";
  startedAt: string | null;
}


export interface DemoAdminUser {
  id: number;
  name: string;
  email: string;
  role: "admin";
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
}
