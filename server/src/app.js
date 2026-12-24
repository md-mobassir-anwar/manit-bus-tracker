import express from "express";
import cors from "cors";
import helmet from "helmet";
import { testDbConnection } from "./config/db.js";

const app = express();

app.use(helmet());
app.use(
  cors({
    origin: process.env.CLIENT_URL || "http://localhost:5173",
    credentials: true,
  }),
);
app.use(express.json());

app.get("/api/health", async (_req, res) => {
  try {
    await testDbConnection();
    res.json({ ok: true, db: "ok" });
  } catch {
    res.json({ ok: true, db: "not_connected" });
  }
});

app.use((_req, res) => {
  res.status(404).json({
    error: {
      code: "NOT_FOUND",
      message: "Route not found",
    },
  });
});

export default app;
