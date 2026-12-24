import express from "express";
import cors from "cors";
import helmet from "helmet";
import cookieParser from "cookie-parser";
import { testDbConnection } from "./config/db.js";
import publicRouter from "./routes/public.js";
import authRouter from "./routes/auth.js";
import driverRouter from "./routes/driver.js";
import adminRouter from "./routes/admin.js";

const app = express();

const allowedOriginPattern = /^http:\/\/(localhost|127\.0\.0\.1|\d{1,3}(?:\.\d{1,3}){3}):5173$/;

app.use(helmet());
app.use(
  cors({
    origin(origin, callback) {
      if (!origin) return callback(null, true);
      if (origin === process.env.CLIENT_URL || allowedOriginPattern.test(origin)) {
        return callback(null, true);
      }
      return callback(null, false);
    },
    credentials: true,
  }),
);
app.use(cookieParser());
app.use(express.json());

app.get("/api/health", async (_req, res) => {
  try {
    await testDbConnection();
    res.json({ ok: true, db: "ok" });
  } catch {
    res.json({ ok: true, db: "not_connected" });
  }
});

app.use("/api/public", publicRouter);
app.use("/api/auth", authRouter);
app.use("/api/driver", driverRouter);
app.use("/api/admin", adminRouter);

app.use((_req, res) => {
  res.status(404).json({
    error: {
      code: "NOT_FOUND",
      message: "Route not found",
    },
  });
});

app.use((err, req, res, _next) => {
  console.error(`[${req.method} ${req.originalUrl}]`, err?.code || "", err?.message || err);
  res.status(500).json({
    error: {
      code: "SERVER_ERROR",
      message: "Could not load data from the server.",
    },
  });
});

export default app;
