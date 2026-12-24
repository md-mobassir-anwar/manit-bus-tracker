import { Server } from "socket.io";
import jwt from "jsonwebtoken";
import { pool } from "../config/db.js";

const COOKIE_NAME = "manit_token";
const allowedOriginPattern = /^http:\/\/(localhost|127\.0\.0\.1|\d{1,3}(?:\.\d{1,3}){3}):5173$/;

// Bhopal area bounding box (approx.)
const BHOPAL_BOX = { minLat: 23.0, maxLat: 23.5, minLng: 77.1, maxLng: 77.7 };
const MIN_UPDATE_MS = 1500;
const MAX_SPEED_MPS = 33.4; // ~120 km/h

function parseCookies(cookieHeader = "") {
  const out = {};
  for (const part of cookieHeader.split(";")) {
    const idx = part.indexOf("=");
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) out[key] = decodeURIComponent(val);
  }
  return out;
}

function distanceM(aLat, aLng, bLat, bLng) {
  const R = 6371000;
  const rad = (d) => (d * Math.PI) / 180;
  const dLat = rad(bLat - aLat);
  const dLng = rad(bLng - aLng);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(rad(aLat)) * Math.cos(rad(bLat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

async function findNextStop(routeId, lat, lng) {
  const [stops] = await pool.query(
    `SELECT s.id, s.name, s.lat, s.lng
     FROM route_stops rs
     JOIN stops s ON s.id = rs.stop_id
     WHERE rs.route_id = ? AND s.is_active = TRUE
     ORDER BY rs.stop_order`,
    [routeId],
  );
  if (stops.length === 0) {
    return { nextStopId: 0, nextStopName: "Route stop" };
  }
  let closestIdx = 0;
  let bestDist = Infinity;
  for (let i = 0; i < stops.length; i++) {
    const d = distanceM(lat, lng, Number(stops[i].lat), Number(stops[i].lng));
    if (d < bestDist) {
      bestDist = d;
      closestIdx = i;
    }
  }
  const next = stops[(closestIdx + 1) % stops.length];
  return { nextStopId: next.id, nextStopName: next.name };
}

function bearingDeg(aLat, aLng, bLat, bLng) {
  const rad = (d) => (d * Math.PI) / 180;
  const y = Math.sin(rad(bLng - aLng)) * Math.cos(rad(bLat));
  const x =
    Math.cos(rad(aLat)) * Math.sin(rad(bLat)) -
    Math.sin(rad(aLat)) * Math.cos(rad(bLat)) * Math.cos(rad(bLng - aLng));
  return Math.round(((Math.atan2(y, x) * 180) / Math.PI + 360) % 360);
}

async function getRecentAverageSpeedKmh(tripId, fallbackSpeedKmh) {
  const [rows] = await pool.query(
    `SELECT AVG(speed_kmh) AS avgSpeed
     FROM (
       SELECT speed_kmh
       FROM trip_locations
       WHERE trip_id = ? AND speed_kmh IS NOT NULL
       ORDER BY id DESC
       LIMIT 5
     ) recent`,
    [tripId],
  );
  const avg = rows[0]?.avgSpeed;
  if (avg != null && Number.isFinite(Number(avg))) {
    return Math.round(Number(avg));
  }
  return fallbackSpeedKmh != null && Number.isFinite(Number(fallbackSpeedKmh))
    ? Math.round(Number(fallbackSpeedKmh))
    : null;
}

/** Public list of currently running trips with their latest position (no driver details). */
export async function getLiveBusesFromDb() {
  const [rows] = await pool.query(
    `SELECT
       t.id AS tripId,
       b.id AS busId,
       b.bus_number AS busNumber,
       t.route_id AS routeId,
       bl.lat,
       bl.lng,
       bl.heading AS heading,
       bl.speed_kmh AS speedKmh,
       bl.updated_at AS updatedAt
     FROM trips t
     JOIN buses b ON b.id = t.bus_id
     JOIN bus_live bl ON bl.bus_id = t.bus_id AND bl.trip_id = t.id
     WHERE t.status = 'running' AND b.is_active = TRUE
     ORDER BY b.id`,
  );

  return Promise.all(
    rows.map(async (row) => {
      const lat = Number(row.lat);
      const lng = Number(row.lng);
      const { nextStopId, nextStopName } = await findNextStop(row.routeId, lat, lng);
      const speedKmh = await getRecentAverageSpeedKmh(row.tripId, row.speedKmh);
      return {
        busId: row.busId,
        busNumber: row.busNumber,
        routeId: row.routeId,
        lat,
        lng,
        heading: row.heading != null ? Number(row.heading) : null,
        speedKmh,
        nextStopId,
        nextStopName,
        updatedAt: new Date(row.updatedAt).toISOString(),
      };
    }),
  );
}

export function initSocket(httpServer, app) {
  const io = new Server(httpServer, {
    cors: {
      origin(origin, callback) {
        if (!origin) return callback(null, true);
        if (origin === process.env.CLIENT_URL || allowedOriginPattern.test(origin)) {
          return callback(null, true);
        }
        return callback(null, false);
      },
      credentials: true,
    },
  });

  app.set("io", io);

  // Authenticate staff cookie if present; students remain anonymous listeners.
  io.use(async (socket, next) => {
    try {
      const cookies = parseCookies(socket.handshake.headers.cookie);
      const token = cookies[COOKIE_NAME];
      if (!token || !process.env.JWT_SECRET) {
        socket.data.user = null;
        return next();
      }
      const payload = jwt.verify(token, process.env.JWT_SECRET);
      const [rows] = await pool.query(
        "SELECT id, name, email, role, is_active, token_version FROM users WHERE id = ?",
        [payload.userId],
      );
      const user = rows[0];
      if (user && user.is_active && user.token_version === payload.tokenVersion) {
        socket.data.user = { id: user.id, name: user.name, email: user.email, role: user.role };
      } else {
        socket.data.user = null;
      }
      return next();
    } catch {
      socket.data.user = null;
      return next();
    }
  });

  const lastAcceptedByTrip = new Map();

  io.on("connection", (socket) => {
    socket.on("live:subscribe", async (_payload, ack) => {
      socket.join("live:all");
      if (typeof ack === "function") {
        try {
          const buses = await getLiveBusesFromDb();
          ack({ ok: true, buses });
        } catch {
          ack({ ok: false, buses: [] });
        }
      }
    });

    socket.on("driver:location", async (payload, ack) => {
      const reply = (res) => {
        if (typeof ack === "function") ack(res);
      };

      const user = socket.data.user;
      if (!user || user.role !== "driver") {
        return reply({ ok: false, error: "Not authorized to send GPS locations." });
      }

      const tripId = Number(payload?.tripId);
      const lat = Number(payload?.lat);
      const lng = Number(payload?.lng);
      const accuracy = payload?.accuracy != null ? Number(payload.accuracy) : null;
      const speedKmh =
        payload?.speed != null && Number.isFinite(Number(payload.speed))
          ? Math.max(0, Math.round(Number(payload.speed)))
          : null;
      let heading =
        payload?.heading != null && Number.isFinite(Number(payload.heading))
          ? ((Math.round(Number(payload.heading)) % 360) + 360) % 360
          : null;
      const recordedMs = payload?.recordedAt ? Date.parse(payload.recordedAt) : Date.now();

      const allowOutsideBhopal =
        process.env.NODE_ENV !== "production" && process.env.ALLOW_OUTSIDE_BHOPAL === "true";

      if (!Number.isInteger(tripId) || tripId <= 0) {
        return reply({ ok: false, error: "Invalid trip ID." });
      }
      if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
        return reply({ ok: false, error: "Invalid GPS coordinates." });
      }
      if (
        !allowOutsideBhopal &&
        (lat < BHOPAL_BOX.minLat ||
          lat > BHOPAL_BOX.maxLat ||
          lng < BHOPAL_BOX.minLng ||
          lng > BHOPAL_BOX.maxLng)
      ) {
        return reply({ ok: false, error: "GPS location is outside the Bhopal service area." });
      }
      if (accuracy !== null && (!Number.isFinite(accuracy) || accuracy < 0 || accuracy > 200)) {
        return reply({ ok: false, error: "GPS accuracy is too low (> 200 m)." });
      }
      if (!Number.isFinite(recordedMs) || recordedMs > Date.now() + 60_000) {
        return reply({ ok: false, error: "Invalid GPS timestamp." });
      }

      const nowMs = Date.now();
      const prevTime = lastAcceptedByTrip.get(tripId) || 0;
      if (nowMs - prevTime < MIN_UPDATE_MS) {
        return reply({ ok: true }); // quietly throttle rapid duplicates
      }

      try {
        const [tripRows] = await pool.query(
          `SELECT t.id, t.bus_id AS busId, t.route_id AS routeId, b.bus_number AS busNumber
           FROM trips t
           JOIN buses b ON b.id = t.bus_id
           WHERE t.id = ? AND t.driver_id = ? AND t.status = 'running'
           LIMIT 1`,
          [tripId, user.id],
        );

        const trip = tripRows[0];
        if (!trip) {
          return reply({ ok: false, error: "No active trip found for your account." });
        }

        const [prevRows] = await pool.query(
          "SELECT lat, lng, heading, updated_at AS updatedAt FROM bus_live WHERE bus_id = ? AND trip_id = ?",
          [trip.busId, trip.id],
        );
        if (prevRows.length > 0) {
          const prevLat = Number(prevRows[0].lat);
          const prevLng = Number(prevRows[0].lng);
          const dtSec = (nowMs - new Date(prevRows[0].updatedAt).getTime()) / 1000;
          const dist = distanceM(prevLat, prevLng, lat, lng);
          if (dtSec > 0.5 && dist / dtSec > MAX_SPEED_MPS) {
            return reply({ ok: false, error: "Ignored unrealistic GPS jump (> 120 km/h)." });
          }
          if (heading == null) {
            if (dist >= 5) {
              heading = bearingDeg(prevLat, prevLng, lat, lng);
            } else if (prevRows[0].heading != null) {
              heading = Number(prevRows[0].heading);
            }
          }
        }

        const recordedDate = new Date(recordedMs);
        const nowDate = new Date(nowMs);

        await pool.query(
          `INSERT INTO trip_locations (trip_id, lat, lng, accuracy_m, speed_kmh, heading, recorded_at)
           VALUES (?, ?, ?, ?, ?, ?, ?)`,
          [
            trip.id,
            lat,
            lng,
            accuracy !== null ? Math.round(accuracy) : null,
            speedKmh,
            heading,
            recordedDate,
          ],
        );

        await pool.query(
          `INSERT INTO bus_live (bus_id, trip_id, lat, lng, speed_kmh, heading, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?)
           ON DUPLICATE KEY UPDATE
             trip_id = VALUES(trip_id),
             lat = VALUES(lat),
             lng = VALUES(lng),
             speed_kmh = VALUES(speed_kmh),
             heading = VALUES(heading),
             updated_at = VALUES(updated_at)`,
          [trip.busId, trip.id, lat, lng, speedKmh, heading, nowDate],
        );

        lastAcceptedByTrip.set(tripId, nowMs);

        const { nextStopId, nextStopName } = await findNextStop(trip.routeId, lat, lng);
        const avgSpeedKmh = await getRecentAverageSpeedKmh(trip.id, speedKmh);
        const liveBus = {
          busId: trip.busId,
          busNumber: trip.busNumber,
          routeId: trip.routeId,
          lat,
          lng,
          heading,
          speedKmh: avgSpeedKmh,
          nextStopId,
          nextStopName,
          updatedAt: nowDate.toISOString(),
        };

        io.to("live:all").emit("bus:location", liveBus);
        return reply({ ok: true });
      } catch (err) {
        console.error("driver:location error:", err);
        return reply({ ok: false, error: "Server could not save GPS location." });
      }
    });
  });

  return io;
}
