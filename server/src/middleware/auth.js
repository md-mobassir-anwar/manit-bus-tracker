import jwt from "jsonwebtoken";
import { pool } from "../config/db.js";

const COOKIE_NAME = "manit_token";

function getJwtSecret() {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new Error("JWT_SECRET is not set in server/.env");
  }
  return secret;
}

export function setAuthCookie(res, user) {
  const token = jwt.sign(
    { userId: user.id, role: user.role, tokenVersion: user.token_version ?? 0 },
    getJwtSecret(),
    { expiresIn: "12h" },
  );

  res.cookie(COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.COOKIE_SECURE === "true",
    maxAge: 12 * 60 * 60 * 1000,
    path: "/",
  });
}

export function clearAuthCookie(res) {
  res.clearCookie(COOKIE_NAME, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.COOKIE_SECURE === "true",
    path: "/",
  });
}

export async function requireAuth(req, res, next) {
  const token = req.cookies?.[COOKIE_NAME];
  if (!token) {
    return res.status(401).json({
      error: { code: "UNAUTHORIZED", message: "Please sign in." },
    });
  }

  try {
    const payload = jwt.verify(token, getJwtSecret());
    const [rows] = await pool.query(
      "SELECT id, name, email, role, is_active, token_version FROM users WHERE id = ?",
      [payload.userId],
    );

    const user = rows[0];
    if (!user || !user.is_active || user.token_version !== payload.tokenVersion) {
      clearAuthCookie(res);
      return res.status(401).json({
        error: { code: "UNAUTHORIZED", message: "Session expired. Please sign in again." },
      });
    }

    req.user = {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
    };
    return next();
  } catch {
    return res.status(401).json({
      error: { code: "UNAUTHORIZED", message: "Invalid or expired session." },
    });
  }
}

export function requireRole(role) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        error: { code: "UNAUTHORIZED", message: "Please sign in." },
      });
    }
    if (req.user.role !== role) {
      return res.status(403).json({
        error: { code: "NOT_ALLOWED", message: "Not allowed for this account role." },
      });
    }
    return next();
  };
}
