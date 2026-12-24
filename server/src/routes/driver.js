import { Router } from "express";
import { pool } from "../config/db.js";
import { requireAuth, requireRole } from "../middleware/auth.js";

const router = Router();
router.use(requireAuth, requireRole("driver"));

async function getActiveAssignment(driverId) {
  const [rows] = await pool.query(
    `SELECT
       a.id AS assignmentId,
       b.id AS busId,
       b.bus_number AS busNumber,
       b.registration_no AS registrationNo,
       r.id AS routeId,
       r.code AS routeCode,
       r.name AS routeName,
       r.color AS routeColor
     FROM assignments a
     JOIN buses b ON b.id = a.bus_id
     JOIN routes r ON r.id = a.route_id
     WHERE a.driver_id = ?
       AND a.is_active = TRUE
       AND b.is_active = TRUE
       AND r.is_active = TRUE
     ORDER BY a.id DESC
     LIMIT 1`,
    [driverId],
  );
  return rows[0] || null;
}

// GET /api/driver/assignment
router.get("/assignment", async (req, res, next) => {
  try {
    const assignment = await getActiveAssignment(req.user.id);
    if (!assignment) {
      return res.status(404).json({
        error: {
          code: "NO_ASSIGNMENT",
          message: "No bus and route assigned yet. Ask an admin to assign one.",
        },
      });
    }

    const [stopRows] = await pool.query(
      `SELECT s.id, s.name, s.lat, s.lng
       FROM route_stops rs
       JOIN stops s ON s.id = rs.stop_id
       WHERE rs.route_id = ? AND s.is_active = TRUE
       ORDER BY rs.stop_order`,
      [assignment.routeId],
    );

    res.json({
      busNumber: assignment.busNumber,
      registrationNo: assignment.registrationNo || "N/A",
      route: {
        id: assignment.routeId,
        code: assignment.routeCode,
        name: assignment.routeName,
        color: assignment.routeColor,
        stops: stopRows.map((s) => ({
          id: s.id,
          name: s.name,
          lat: Number(s.lat),
          lng: Number(s.lng),
        })),
      },
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/driver/trip
router.get("/trip", async (req, res, next) => {
  try {
    const [rows] = await pool.query(
      `SELECT id, started_at AS startedAt
       FROM trips
       WHERE driver_id = ? AND status = 'running'
       ORDER BY id DESC
       LIMIT 1`,
      [req.user.id],
    );

    if (rows.length === 0) {
      return res.json({ status: "idle", startedAt: null });
    }

    return res.json({
      status: "running",
      tripId: rows[0].id,
      startedAt: new Date(rows[0].startedAt).toISOString(),
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/driver/trip/start
router.post("/trip/start", async (req, res, next) => {
  try {
    const assignment = await getActiveAssignment(req.user.id);
    if (!assignment) {
      return res.status(400).json({
        error: {
          code: "NO_ASSIGNMENT",
          message: "No bus and route assigned to your account.",
        },
      });
    }

    const [running] = await pool.query(
      `SELECT id FROM trips
       WHERE status = 'running' AND (driver_id = ? OR bus_id = ?)
       LIMIT 1`,
      [req.user.id, assignment.busId],
    );

    if (running.length > 0) {
      return res.status(409).json({
        error: {
          code: "TRIP_ALREADY_RUNNING",
          message: "A trip is already running for this driver or bus.",
        },
      });
    }

    const [result] = await pool.query(
      `INSERT INTO trips (bus_id, route_id, driver_id, status, started_at)
       VALUES (?, ?, ?, 'running', NOW())`,
      [assignment.busId, assignment.routeId, req.user.id],
    );

    const [created] = await pool.query(
      "SELECT id, started_at AS startedAt FROM trips WHERE id = ?",
      [result.insertId],
    );

    res.status(201).json({
      status: "running",
      tripId: created[0].id,
      startedAt: new Date(created[0].startedAt).toISOString(),
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/driver/trip/end
router.post("/trip/end", async (req, res, next) => {
  try {
    const [running] = await pool.query(
      "SELECT id, bus_id AS busId FROM trips WHERE driver_id = ? AND status = 'running' ORDER BY id DESC LIMIT 1",
      [req.user.id],
    );

    if (running.length === 0) {
      return res.json({ status: "idle", startedAt: null });
    }

    const { id: tripId, busId } = running[0];
    await pool.query(
      "UPDATE trips SET status = 'ended', ended_at = NOW() WHERE id = ?",
      [tripId],
    );
    await pool.query("DELETE FROM bus_live WHERE trip_id = ?", [tripId]);

    req.app.get("io")?.to("live:all").emit("trip:ended", { tripId, busId });

    res.json({ status: "idle", startedAt: null });
  } catch (err) {
    next(err);
  }
});

export default router;
