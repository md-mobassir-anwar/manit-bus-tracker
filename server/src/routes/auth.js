import { Router } from "express";
import bcrypt from "bcryptjs";
import { pool } from "../config/db.js";
import { clearAuthCookie, requireAuth, setAuthCookie } from "../middleware/auth.js";
import { loginLimiter } from "../middleware/rateLimit.js";

const router = Router();

// POST /api/auth/login
router.post("/login", loginLimiter, async (req, res, next) => {
  try {
    const email = typeof req.body?.email === "string" ? req.body.email.trim().toLowerCase() : "";
    const password = typeof req.body?.password === "string" ? req.body.password : "";
    const expectedRole = req.body?.expectedRole;

    if (!email || email.length > 150 || !email.includes("@") || !password || password.length > 200) {
      return res.status(400).json({
        error: { code: "BAD_INPUT", message: "Valid email and password are required." },
      });
    }
    if (expectedRole != null && expectedRole !== "driver" && expectedRole !== "admin") {
      return res.status(400).json({
        error: { code: "BAD_INPUT", message: "Invalid role." },
      });
    }

    const [rows] = await pool.query(
      "SELECT id, name, email, role, password_hash, is_active, token_version FROM users WHERE email = ?",
      [email],
    );
    const user = rows[0];

    if (!user || !user.is_active || !user.password_hash) {
      return res.status(401).json({
        error: { code: "INVALID_CREDENTIALS", message: "Invalid email or password." },
      });
    }

    const ok = await bcrypt.compare(password, user.password_hash);
    if (!ok) {
      return res.status(401).json({
        error: { code: "INVALID_CREDENTIALS", message: "Invalid email or password." },
      });
    }

    if (expectedRole && user.role !== expectedRole) {
      return res.status(403).json({
        error: {
          code: "NOT_ALLOWED",
          message: `This account does not have ${expectedRole} access.`,
        },
      });
    }

    await pool.query("UPDATE users SET last_login_at = NOW() WHERE id = ?", [user.id]);
    setAuthCookie(res, user);

    res.json({
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/auth/logout
router.post("/logout", (_req, res) => {
  clearAuthCookie(res);
  res.json({ ok: true });
});

// GET /api/auth/me
router.get("/me", requireAuth, (req, res) => {
  res.json(req.user);
});

export default router;
