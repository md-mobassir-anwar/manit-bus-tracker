import { Router } from "express";
import { pool } from "../config/db.js";
import { getLiveBusesFromDb } from "../socket/index.js";

const router = Router();

// GET /api/public/routes — all active routes with ordered stops
router.get("/routes", async (_req, res, next) => {
  try {
    const [routeRows] = await pool.query(
      "SELECT id, code, name, color FROM routes WHERE is_active = TRUE ORDER BY id",
    );
    const [stopRows] = await pool.query(
      `SELECT rs.route_id AS routeId, s.id, s.name, s.lat, s.lng
       FROM route_stops rs
       JOIN stops s ON s.id = rs.stop_id
       WHERE s.is_active = TRUE
       ORDER BY rs.route_id, rs.stop_order`,
    );

    const stopsByRoute = new Map();
    for (const row of stopRows) {
      const list = stopsByRoute.get(row.routeId) || [];
      list.push({
        id: row.id,
        name: row.name,
        lat: Number(row.lat),
        lng: Number(row.lng),
      });
      stopsByRoute.set(row.routeId, list);
    }

    const routes = routeRows.map((r) => ({
      id: r.id,
      code: r.code,
      name: r.name,
      color: r.color,
      stops: stopsByRoute.get(r.id) || [],
    }));

    res.json(routes);
  } catch (err) {
    next(err);
  }
});

// GET /api/public/routes/:id — single active route with ordered stops
router.get("/routes/:id", async (req, res, next) => {
  try {
    const routeId = Number(req.params.id);
    if (!Number.isInteger(routeId) || routeId <= 0) {
      return res.status(400).json({ error: { code: "BAD_ID", message: "Invalid route ID" } });
    }

    const [routeRows] = await pool.query(
      "SELECT id, code, name, color FROM routes WHERE id = ? AND is_active = TRUE",
      [routeId],
    );
    if (routeRows.length === 0) {
      return res.status(404).json({ error: { code: "NOT_FOUND", message: "Route not found" } });
    }

    const [stopRows] = await pool.query(
      `SELECT s.id, s.name, s.lat, s.lng
       FROM route_stops rs
       JOIN stops s ON s.id = rs.stop_id
       WHERE rs.route_id = ? AND s.is_active = TRUE
       ORDER BY rs.stop_order`,
      [routeId],
    );

    const r = routeRows[0];
    res.json({
      id: r.id,
      code: r.code,
      name: r.name,
      color: r.color,
      stops: stopRows.map((s) => ({
        id: s.id,
        name: s.name,
        lat: Number(s.lat),
        lng: Number(s.lng),
      })),
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/public/stops?search= — active stops
router.get("/stops", async (req, res, next) => {
  try {
    const rawSearch = typeof req.query.search === "string" ? req.query.search.trim() : "";
    const search = rawSearch.slice(0, 100);
    const [rows] = search
      ? await pool.query(
          "SELECT id, name, lat, lng FROM stops WHERE is_active = TRUE AND name LIKE ? ORDER BY id",
          [`%${search}%`],
        )
      : await pool.query("SELECT id, name, lat, lng FROM stops WHERE is_active = TRUE ORDER BY id");

    res.json(
      rows.map((s) => ({
        id: s.id,
        name: s.name,
        lat: Number(s.lat),
        lng: Number(s.lng),
      })),
    );
  } catch (err) {
    next(err);
  }
});

// GET /api/public/buses — active buses (no driver details)
router.get("/buses", async (_req, res, next) => {
  try {
    const [rows] = await pool.query(
      "SELECT id, bus_number AS busNumber, registration_no AS registrationNo, capacity FROM buses WHERE is_active = TRUE ORDER BY id",
    );
    res.json(rows);
  } catch (err) {
    next(err);
  }
});

// GET /api/public/live/buses — currently running trips (no driver details)
router.get("/live/buses", async (_req, res, next) => {
  try {
    res.json(await getLiveBusesFromDb());
  } catch (err) {
    next(err);
  }
});

// GET /api/public/timings?routeId= — bus timetable (no driver details)
router.get("/timings", async (req, res, next) => {
  try {
    let routeId = null;
    if (req.query.routeId != null && req.query.routeId !== "") {
      routeId = Number(req.query.routeId);
      if (!Number.isInteger(routeId) || routeId <= 0) {
        return res.status(400).json({ error: { code: "BAD_ID", message: "Invalid route ID" } });
      }
    }
    const sql = `
      SELECT
        t.id,
        t.route_id AS routeId,
        TIME_FORMAT(t.departure_time, '%H:%i') AS departureTime,
        s.name AS fromStopName,
        t.note
      FROM timings t
      JOIN routes r ON r.id = t.route_id
      JOIN stops s ON s.id = t.from_stop_id
      WHERE r.is_active = TRUE
        ${routeId ? "AND t.route_id = ?" : ""}
      ORDER BY t.route_id, t.departure_time
    `;
    const [rows] = await pool.query(sql, routeId ? [routeId] : []);
    res.json(
      rows.map((row) => ({
        id: row.id,
        routeId: row.routeId,
        departureTime: row.departureTime,
        fromStopName: row.fromStopName,
        ...(row.note ? { note: row.note } : {}),
      })),
    );
  } catch (err) {
    next(err);
  }
});

export default router;
