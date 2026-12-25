import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import cookieParser from "cookie-parser";
import { testDbConnection } from "./config/db.js";
import { isAllowedOrigin } from "./config/origins.js";
import { apiLimiter } from "./middleware/rateLimit.js";
import publicRouter from "./routes/public.js";
import authRouter from "./routes/auth.js";
import driverRouter from "./routes/driver.js";
import adminRouter from "./routes/admin.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const clientDistDir = path.resolve(__dirname, "../../dist");
const clientIndexHtml = path.join(clientDistDir, "index.html");

const app = express();

if (process.env.NODE_ENV === "production" || process.env.TRUST_PROXY === "true") {
  app.set("trust proxy", 1);
}

app.use(
  helmet({
    referrerPolicy: { policy: "strict-origin-when-cross-origin" },
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'"],
        styleSrc: ["'self'", "'unsafe-inline'"],
        imgSrc: [
          "'self'",
          "data:",
          "blob:",
          "https://tile.openstreetmap.org",
        ],
        connectSrc: ["'self'", "ws:", "wss:", "http:", "https:"],
      },
    },
  }),
);

app.use((req, res, next) => {
  const reqHost = req.get("host") || null;
  cors({
    origin(origin, callback) {
      return callback(null, isAllowedOrigin(origin, reqHost));
    },
    credentials: true,
  })(req, res, next);
});

// CSRF check: reject state-changing API requests from untrusted Origin/Referer
app.use("/api", (req, res, next) => {
  if (req.method === "GET" || req.method === "HEAD" || req.method === "OPTIONS") {
    return next();
  }
  const reqHost = req.get("host") || null;
  const origin = req.get("origin");
  if (origin && !isAllowedOrigin(origin, reqHost)) {
    return res.status(403).json({
      error: { code: "CSRF_BLOCKED", message: "Cross-site request blocked." },
    });
  }
  return next();
});

app.use(cookieParser());
app.use(express.json({ limit: "64kb" }));

app.get("/api/health", async (_req, res) => {
  try {
    await testDbConnection();
    res.json({ ok: true, db: "ok" });
  } catch {
    res.json({ ok: true, db: "not_connected" });
  }
});

app.use("/api/public", apiLimiter, publicRouter);
app.use("/api/auth", authRouter);
app.use("/api/driver", apiLimiter, driverRouter);
app.use("/api/admin", apiLimiter, adminRouter);

app.use("/api", (_req, res) => {
  res.status(404).json({
    error: {
      code: "NOT_FOUND",
      message: "Route not found",
    },
  });
});

// Serve built React app in production (or whenever dist/ exists)
if (fs.existsSync(clientIndexHtml)) {
  app.use(express.static(clientDistDir));
  app.get("*", (req, res, next) => {
    if (req.path.startsWith("/api") || req.path.startsWith("/socket.io")) {
      return next();
    }
    return res.sendFile(clientIndexHtml);
  });
} else {
  app.use((_req, res) => {
    res.status(404).json({
      error: {
        code: "NOT_FOUND",
        message: "Route not found",
      },
    });
  });
}

app.use((err, req, res, _next) => {
  console.error(`[${req.method} ${req.originalUrl}]`, err?.code || "", err?.message || err);
  res.status(500).json({
    error: {
      code: "SERVER_ERROR",
      message: "Could not process request.",
    },
  });
});

export default app;
