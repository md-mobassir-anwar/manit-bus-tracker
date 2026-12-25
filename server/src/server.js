import "dotenv/config";
import http from "node:http";
import app from "./app.js";
import { initSocket } from "./socket/index.js";
import { startInactiveTripJob } from "./jobs/inactiveTrips.js";

if (!process.env.JWT_SECRET) {
  console.error("FATAL: JWT_SECRET is not set in server/.env");
  process.exit(1);
}

const port = Number(process.env.PORT || 4000);
const httpServer = http.createServer(app);
const io = initSocket(httpServer, app);
startInactiveTripJob(io);

httpServer.listen(port, () => {
  const outsideAllowed =
    process.env.NODE_ENV !== "production" && process.env.ALLOW_OUTSIDE_BHOPAL === "true";
  console.log(`MANIT Bus Tracker server listening on http://localhost:${port}`);
  if (outsideAllowed) {
    console.log("Dev mode: ALLOW_OUTSIDE_BHOPAL=true (Bhopal area check skipped)");
  }
});
