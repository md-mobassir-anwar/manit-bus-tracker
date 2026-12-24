// SAMPLE DATA ONLY. Real buses, routes and stops are not confirmed yet.
// Positions are approximate and only for testing the map.
// Only src/services/api.ts may import this file.

import type {
  AdminBus,
  AdminDriver,
  BusTiming,
  DemoAdminUser,
  DemoDriverUser,
  DriverAssignment,
  Route,
} from "../types";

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


/** Sample bus departure times (24-hour IST). Replace with real timetable later. */
export const mockTimings: BusTiming[] = [
  { id: 1, routeId: 1, departureTime: "07:45", fromStopName: "MANIT Main Gate" },
  { id: 2, routeId: 1, departureTime: "08:30", fromStopName: "MANIT Main Gate" },
  { id: 3, routeId: 1, departureTime: "09:30", fromStopName: "MANIT Main Gate" },
  { id: 4, routeId: 1, departureTime: "11:00", fromStopName: "MANIT Main Gate" },
  { id: 5, routeId: 1, departureTime: "13:30", fromStopName: "MANIT Main Gate" },
  { id: 6, routeId: 1, departureTime: "16:15", fromStopName: "MANIT Main Gate" },
  { id: 7, routeId: 1, departureTime: "17:30", fromStopName: "MANIT Main Gate" },
  { id: 8, routeId: 1, departureTime: "19:00", fromStopName: "MANIT Main Gate", note: "Last campus loop" },

  { id: 9, routeId: 2, departureTime: "08:00", fromStopName: "MANIT Main Gate" },
  { id: 10, routeId: 2, departureTime: "10:00", fromStopName: "MANIT Main Gate" },
  { id: 11, routeId: 2, departureTime: "12:30", fromStopName: "MANIT Main Gate" },
  { id: 12, routeId: 2, departureTime: "15:00", fromStopName: "MANIT Main Gate" },
  { id: 13, routeId: 2, departureTime: "17:15", fromStopName: "MANIT Main Gate" },
  { id: 14, routeId: 2, departureTime: "18:45", fromStopName: "MANIT Main Gate" },
  { id: 15, routeId: 2, departureTime: "20:30", fromStopName: "MANIT Main Gate", note: "Last city bus" },
];


/** Demo driver user and assignment (no real auth or GPS yet). */
export const mockDriverUser: DemoDriverUser = {
  id: 1,
  name: "Demo Driver",
  email: "driver.demo@manit.ac.in",
  role: "driver",
};

export const mockDriverAssignment: DriverAssignment = {
  busNumber: mockBuses[0].busNumber,
  registrationNo: "MP04 XX 0001 (sample)",
  route: mockRoutes[0],
};


/** Demo admin user and sample admin management lists. */
export const mockAdminUser: DemoAdminUser = {
  id: 1,
  name: "Demo Admin",
  email: "admin.demo@manit.ac.in",
  role: "admin",
};

export const mockAdminBuses: AdminBus[] = [
  { id: 1, busNumber: "MANIT-01", registrationNo: "MP04 XX 0001", capacity: 45, isActive: true },
  { id: 2, busNumber: "MANIT-02", registrationNo: "MP04 XX 0002", capacity: 45, isActive: true },
  { id: 3, busNumber: "MANIT-03", registrationNo: "MP04 XX 0003", capacity: 40, isActive: true },
];

export const mockAdminDrivers: AdminDriver[] = [
  { id: 1, name: "Ramesh Kumar (sample)", email: "driver1.demo@manit.ac.in", isActive: true },
  { id: 2, name: "Suresh Verma (sample)", email: "driver2.demo@manit.ac.in", isActive: true },
];
