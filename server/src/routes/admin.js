import { Router } from "express";
import bcrypt from "bcryptjs";
import { pool } from "../config/db.js";
import { requireAuth, requireRole } from "../middleware/auth.js";

const router = Router();
router.use(requireAuth, requireRole("admin"));

function parseId(raw) {
  const id = Number(raw);
  return Number.isInteger(id) && id > 0 ? id : null;
}

const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;

// ---------- Helpers ----------
async function fetchBuses() {
  const [rows] = await pool.query(
    `SELECT id, bus_number AS busNumber, COALESCE(registration_no, '') AS registrationNo,
            COALESCE(capacity, 40) AS capacity, is_active AS isActive
     FROM buses
     ORDER BY id`,
  );
  return rows.map((r) => ({ ...r, isActive: Boolean(r.isActive) }));
}

async function fetchStops() {
  const [rows] = await pool.query(
    "SELECT id, name, lat, lng FROM stops WHERE is_active = TRUE ORDER BY id",
  );
  return rows.map((s) => ({
    id: s.id,
    name: s.name,
    lat: Number(s.lat),
    lng: Number(s.lng),
  }));
}

async function fetchRoutes() {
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

  return routeRows.map((r) => ({
    id: r.id,
    code: r.code,
    name: r.name,
    color: r.color,
    stops: stopsByRoute.get(r.id) || [],
  }));
}

async function fetchDrivers() {
  const [rows] = await pool.query(
    `SELECT
       u.id,
       u.name,
       u.email,
       u.is_active AS isActive,
       (
         SELECT a.bus_id FROM assignments a
         WHERE a.driver_id = u.id AND a.is_active = TRUE
         ORDER BY a.id DESC LIMIT 1
       ) AS assignedBusId,
       (
         SELECT a.route_id FROM assignments a
         WHERE a.driver_id = u.id AND a.is_active = TRUE
         ORDER BY a.id DESC LIMIT 1
       ) AS assignedRouteId
     FROM users u
     WHERE u.role = 'driver'
     ORDER BY u.id`,
  );
  return rows.map((d) => ({
    id: d.id,
    name: d.name,
    email: d.email,
    isActive: Boolean(d.isActive),
    assignedBusId: d.assignedBusId ?? null,
    assignedRouteId: d.assignedRouteId ?? null,
  }));
}

// ---------- Buses ----------
router.get("/buses", async (_req, res, next) => {
  try {
    res.json(await fetchBuses());
  } catch (err) {
    next(err);
  }
});

router.post("/buses", async (req, res, next) => {
  try {
    const busNumber = typeof req.body?.busNumber === "string" ? req.body.busNumber.trim() : "";
    const registrationNo =
      typeof req.body?.registrationNo === "string" ? req.body.registrationNo.trim() : "";
    const capacity = Number(req.body?.capacity) || 40;
    const isActive = req.body?.isActive !== false;

    if (!busNumber || busNumber.length > 20 || registrationNo.length > 20 || capacity < 1 || capacity > 200) {
      return res.status(400).json({ error: { code: "BAD_INPUT", message: "Valid bus number, registration, and capacity (1-200) are required." } });
    }

    await pool.query(
      "INSERT INTO buses (bus_number, registration_no, capacity, is_active) VALUES (?, ?, ?, ?)",
      [busNumber, registrationNo || null, capacity, isActive],
    );
    res.status(201).json(await fetchBuses());
  } catch (err) {
    if (err && err.code === "ER_DUP_ENTRY") {
      return res.status(409).json({ error: { code: "DUPLICATE", message: "Bus number already exists." } });
    }
    next(err);
  }
});

router.patch("/buses/:id", async (req, res, next) => {
  try {
    const id = parseId(req.params.id);
    if (!id) return res.status(400).json({ error: { code: "BAD_ID", message: "Invalid bus ID." } });
    const busNumber = typeof req.body?.busNumber === "string" ? req.body.busNumber.trim() : "";
    const registrationNo =
      typeof req.body?.registrationNo === "string" ? req.body.registrationNo.trim() : "";
    const capacity = Number(req.body?.capacity) || 40;
    const isActive = req.body?.isActive !== false;

    if (!busNumber || busNumber.length > 20 || registrationNo.length > 20 || capacity < 1 || capacity > 200) {
      return res.status(400).json({ error: { code: "BAD_INPUT", message: "Valid bus number, registration, and capacity (1-200) are required." } });
    }

    await pool.query(
      "UPDATE buses SET bus_number = ?, registration_no = ?, capacity = ?, is_active = ? WHERE id = ?",
      [busNumber, registrationNo || null, capacity, isActive, id],
    );
    res.json(await fetchBuses());
  } catch (err) {
    if (err && err.code === "ER_DUP_ENTRY") {
      return res.status(409).json({ error: { code: "DUPLICATE", message: "Bus number already exists." } });
    }
    next(err);
  }
});

router.delete("/buses/:id", async (req, res, next) => {
  try {
    const id = parseId(req.params.id);
    if (!id) return res.status(400).json({ error: { code: "BAD_ID", message: "Invalid bus ID." } });
    try {
      await pool.query("DELETE FROM buses WHERE id = ?", [id]);
    } catch (fkErr) {
      if (fkErr && fkErr.code === "ER_ROW_IS_REFERENCED_2") {
        await pool.query("UPDATE buses SET is_active = FALSE WHERE id = ?", [id]);
      } else {
        throw fkErr;
      }
    }
    res.json(await fetchBuses());
  } catch (err) {
    next(err);
  }
});

// ---------- Stops ----------
router.get("/stops", async (_req, res, next) => {
  try {
    res.json(await fetchStops());
  } catch (err) {
    next(err);
  }
});

router.post("/stops", async (req, res, next) => {
  try {
    const name = typeof req.body?.name === "string" ? req.body.name.trim() : "";
    const lat = Number(req.body?.lat);
    const lng = Number(req.body?.lng);

    if (!name || name.length > 100 || !Number.isFinite(lat) || lat < -90 || lat > 90 || !Number.isFinite(lng) || lng < -180 || lng > 180) {
      return res.status(400).json({ error: { code: "BAD_INPUT", message: "Valid stop name and coordinates are required." } });
    }

    await pool.query("INSERT INTO stops (name, lat, lng, is_active) VALUES (?, ?, ?, TRUE)", [
      name,
      lat,
      lng,
    ]);
    res.status(201).json(await fetchStops());
  } catch (err) {
    next(err);
  }
});

router.patch("/stops/:id", async (req, res, next) => {
  try {
    const id = parseId(req.params.id);
    if (!id) return res.status(400).json({ error: { code: "BAD_ID", message: "Invalid stop ID." } });
    const name = typeof req.body?.name === "string" ? req.body.name.trim() : "";
    const lat = Number(req.body?.lat);
    const lng = Number(req.body?.lng);

    if (!name || name.length > 100 || !Number.isFinite(lat) || lat < -90 || lat > 90 || !Number.isFinite(lng) || lng < -180 || lng > 180) {
      return res.status(400).json({ error: { code: "BAD_INPUT", message: "Valid stop name and coordinates are required." } });
    }

    await pool.query("UPDATE stops SET name = ?, lat = ?, lng = ? WHERE id = ?", [name, lat, lng, id]);
    res.json(await fetchStops());
  } catch (err) {
    next(err);
  }
});

router.delete("/stops/:id", async (req, res, next) => {
  try {
    const id = parseId(req.params.id);
    if (!id) return res.status(400).json({ error: { code: "BAD_ID", message: "Invalid stop ID." } });
    await pool.query("DELETE FROM route_stops WHERE stop_id = ?", [id]);
    try {
      await pool.query("DELETE FROM stops WHERE id = ?", [id]);
    } catch (fkErr) {
      if (fkErr && fkErr.code === "ER_ROW_IS_REFERENCED_2") {
        await pool.query("UPDATE stops SET is_active = FALSE WHERE id = ?", [id]);
      } else {
        throw fkErr;
      }
    }
    res.json(await fetchStops());
  } catch (err) {
    next(err);
  }
});

// ---------- Routes ----------
router.get("/routes", async (_req, res, next) => {
  try {
    res.json(await fetchRoutes());
  } catch (err) {
    next(err);
  }
});

router.post("/routes", async (req, res, next) => {
  const conn = await pool.getConnection();
  try {
    const code = typeof req.body?.code === "string" ? req.body.code.trim() : "";
    const name = typeof req.body?.name === "string" ? req.body.name.trim() : "";
    const color = typeof req.body?.color === "string" ? req.body.color.trim() : "#2563EB";
    const stopIds = Array.isArray(req.body?.stopIds) ? req.body.stopIds.map(Number).filter(Boolean) : [];

    if (!code || code.length > 20 || !name || name.length > 100 || !HEX_COLOR_RE.test(color)) {
      return res.status(400).json({ error: { code: "BAD_INPUT", message: "Valid route code, name, and hex colour are required." } });
    }

    await conn.beginTransaction();
    const [result] = await conn.query(
      "INSERT INTO routes (code, name, color, is_active) VALUES (?, ?, ?, TRUE)",
      [code, name, color],
    );
    const routeId = result.insertId;
    for (let i = 0; i < stopIds.length; i++) {
      await conn.query(
        "INSERT INTO route_stops (route_id, stop_id, stop_order) VALUES (?, ?, ?)",
        [routeId, stopIds[i], i + 1],
      );
    }
    await conn.commit();
    res.status(201).json(await fetchRoutes());
  } catch (err) {
    await conn.rollback().catch(() => {});
    if (err && err.code === "ER_DUP_ENTRY") {
      return res.status(409).json({ error: { code: "DUPLICATE", message: "Route code already exists." } });
    }
    next(err);
  } finally {
    conn.release();
  }
});

router.patch("/routes/:id", async (req, res, next) => {
  const conn = await pool.getConnection();
  try {
    const id = parseId(req.params.id);
    if (!id) return res.status(400).json({ error: { code: "BAD_ID", message: "Invalid route ID." } });
    const code = typeof req.body?.code === "string" ? req.body.code.trim() : "";
    const name = typeof req.body?.name === "string" ? req.body.name.trim() : "";
    const color = typeof req.body?.color === "string" ? req.body.color.trim() : "#2563EB";
    const stopIds = Array.isArray(req.body?.stopIds) ? req.body.stopIds.map(Number).filter(Boolean) : [];

    if (!code || code.length > 20 || !name || name.length > 100 || !HEX_COLOR_RE.test(color)) {
      return res.status(400).json({ error: { code: "BAD_INPUT", message: "Valid route code, name, and hex colour are required." } });
    }

    await conn.beginTransaction();
    await conn.query("UPDATE routes SET code = ?, name = ?, color = ? WHERE id = ?", [
      code,
      name,
      color,
      id,
    ]);
    await conn.query("DELETE FROM route_stops WHERE route_id = ?", [id]);
    for (let i = 0; i < stopIds.length; i++) {
      await conn.query(
        "INSERT INTO route_stops (route_id, stop_id, stop_order) VALUES (?, ?, ?)",
        [id, stopIds[i], i + 1],
      );
    }
    await conn.commit();
    res.json(await fetchRoutes());
  } catch (err) {
    await conn.rollback().catch(() => {});
    if (err && err.code === "ER_DUP_ENTRY") {
      return res.status(409).json({ error: { code: "DUPLICATE", message: "Route code already exists." } });
    }
    next(err);
  } finally {
    conn.release();
  }
});

router.delete("/routes/:id", async (req, res, next) => {
  try {
    const id = parseId(req.params.id);
    if (!id) return res.status(400).json({ error: { code: "BAD_ID", message: "Invalid route ID." } });
    try {
      await pool.query("DELETE FROM routes WHERE id = ?", [id]);
    } catch (fkErr) {
      if (fkErr && fkErr.code === "ER_ROW_IS_REFERENCED_2") {
        await pool.query("UPDATE routes SET is_active = FALSE WHERE id = ?", [id]);
      } else {
        throw fkErr;
      }
    }
    res.json(await fetchRoutes());
  } catch (err) {
    next(err);
  }
});

// ---------- Drivers ----------
async function syncDriverAssignment(conn, driverId, busId, routeId) {
  await conn.query("UPDATE assignments SET is_active = FALSE WHERE driver_id = ?", [driverId]);
  if (busId && routeId) {
    await conn.query(
      "INSERT INTO assignments (driver_id, bus_id, route_id, is_active) VALUES (?, ?, ?, TRUE)",
      [driverId, busId, routeId],
    );
  }
}

router.get("/drivers", async (_req, res, next) => {
  try {
    res.json(await fetchDrivers());
  } catch (err) {
    next(err);
  }
});

router.post("/drivers", async (req, res, next) => {
  const conn = await pool.getConnection();
  try {
    const name = typeof req.body?.name === "string" ? req.body.name.trim() : "";
    const email = typeof req.body?.email === "string" ? req.body.email.trim().toLowerCase() : "";
    const password = typeof req.body?.password === "string" ? req.body.password : "";
    const isActive = req.body?.isActive !== false;
    const assignedBusId = req.body?.assignedBusId ? Number(req.body.assignedBusId) : null;
    const assignedRouteId = req.body?.assignedRouteId ? Number(req.body.assignedRouteId) : null;

    if (!name || name.length > 100 || !email || email.length > 150 || !email.includes("@") || password.length < 8 || password.length > 200) {
      return res.status(400).json({
        error: {
          code: "BAD_INPUT",
          message: "Valid name, email, and a password (8-200 characters) are required.",
        },
      });
    }
    if (Boolean(assignedBusId) !== Boolean(assignedRouteId)) {
      return res.status(400).json({
        error: {
          code: "BAD_INPUT",
          message: "Please select both a bus and a route to assign, or leave both empty.",
        },
      });
    }

    const passwordHash = await bcrypt.hash(password, 12);

    await conn.beginTransaction();
    const [result] = await conn.query(
      `INSERT INTO users (name, email, role, password_hash, is_active)
       VALUES (?, ?, 'driver', ?, ?)`,
      [name, email, passwordHash, isActive],
    );
    await syncDriverAssignment(conn, result.insertId, assignedBusId, assignedRouteId);
    await conn.commit();

    res.status(201).json(await fetchDrivers());
  } catch (err) {
    await conn.rollback().catch(() => {});
    if (err && err.code === "ER_DUP_ENTRY") {
      return res.status(409).json({ error: { code: "DUPLICATE", message: "Email already exists." } });
    }
    next(err);
  } finally {
    conn.release();
  }
});

router.patch("/drivers/:id", async (req, res, next) => {
  const conn = await pool.getConnection();
  try {
    const id = parseId(req.params.id);
    if (!id) return res.status(400).json({ error: { code: "BAD_ID", message: "Invalid driver ID." } });
    const name = typeof req.body?.name === "string" ? req.body.name.trim() : "";
    const email = typeof req.body?.email === "string" ? req.body.email.trim().toLowerCase() : "";
    const password = typeof req.body?.password === "string" ? req.body.password : "";
    const isActive = req.body?.isActive !== false;
    const assignedBusId = req.body?.assignedBusId ? Number(req.body.assignedBusId) : null;
    const assignedRouteId = req.body?.assignedRouteId ? Number(req.body.assignedRouteId) : null;

    if (!name || name.length > 100 || !email || email.length > 150 || !email.includes("@")) {
      return res.status(400).json({ error: { code: "BAD_INPUT", message: "Valid name and email are required." } });
    }
    if (password && (password.length < 8 || password.length > 200)) {
      return res.status(400).json({
        error: { code: "BAD_INPUT", message: "New password must be 8-200 characters." },
      });
    }
    if (Boolean(assignedBusId) !== Boolean(assignedRouteId)) {
      return res.status(400).json({
        error: {
          code: "BAD_INPUT",
          message: "Please select both a bus and a route to assign, or leave both empty.",
        },
      });
    }

    await conn.beginTransaction();
    if (password) {
      const passwordHash = await bcrypt.hash(password, 12);
      await conn.query(
        `UPDATE users
         SET name = ?, email = ?, password_hash = ?, is_active = ?, token_version = token_version + 1
         WHERE id = ? AND role = 'driver'`,
        [name, email, passwordHash, isActive, id],
      );
    } else {
      await conn.query(
        `UPDATE users
         SET name = ?, email = ?, is_active = ?
         ${isActive ? "" : ", token_version = token_version + 1"}
         WHERE id = ? AND role = 'driver'`,
        [name, email, isActive, id],
      );
    }

    await syncDriverAssignment(conn, id, assignedBusId, assignedRouteId);
    await conn.commit();

    res.json(await fetchDrivers());
  } catch (err) {
    await conn.rollback().catch(() => {});
    if (err && err.code === "ER_DUP_ENTRY") {
      return res.status(409).json({ error: { code: "DUPLICATE", message: "Email already exists." } });
    }
    next(err);
  } finally {
    conn.release();
  }
});

router.delete("/drivers/:id", async (req, res, next) => {
  try {
    const id = parseId(req.params.id);
    if (!id) return res.status(400).json({ error: { code: "BAD_ID", message: "Invalid driver ID." } });
    await pool.query("DELETE FROM assignments WHERE driver_id = ?", [id]);
    try {
      await pool.query("DELETE FROM users WHERE id = ? AND role = 'driver'", [id]);
    } catch (fkErr) {
      if (fkErr && fkErr.code === "ER_ROW_IS_REFERENCED_2") {
        await pool.query(
          "UPDATE users SET is_active = FALSE, token_version = token_version + 1 WHERE id = ? AND role = 'driver'",
          [id],
        );
      } else {
        throw fkErr;
      }
    }
    res.json(await fetchDrivers());
  } catch (err) {
    next(err);
  }
});

// ---------- Live trips ----------
router.get("/live-trips", async (_req, res, next) => {
  try {
    const [rows] = await pool.query(
      `SELECT
         t.id AS tripId,
         u.name AS driverName,
         b.bus_number AS busNumber,
         r.code AS routeCode,
         r.name AS routeName,
         r.color AS routeColor,
         t.started_at AS startedAt,
         bl.updated_at AS lastUpdatedAt
       FROM trips t
       JOIN users u ON u.id = t.driver_id
       JOIN buses b ON b.id = t.bus_id
       JOIN routes r ON r.id = t.route_id
       LEFT JOIN bus_live bl ON bl.trip_id = t.id
       WHERE t.status = 'running'
       ORDER BY t.started_at DESC`,
    );

    res.json(
      rows.map((row) => ({
        tripId: row.tripId,
        driverName: row.driverName,
        busNumber: row.busNumber,
        routeCode: row.routeCode,
        routeName: row.routeName,
        routeColor: row.routeColor,
        startedAt: new Date(row.startedAt).toISOString(),
        lastUpdatedAt: row.lastUpdatedAt ? new Date(row.lastUpdatedAt).toISOString() : null,
      })),
    );
  } catch (err) {
    next(err);
  }
});

export default router;
