import { pool } from "../config/db.js";

/**
 * Automatically ends running trips that have not sent any GPS update
 * within INACTIVE_TRIP_MINUTES (default 15 minutes).
 */
export async function endInactiveTrips(io) {
  const rawMinutes = Number(process.env.INACTIVE_TRIP_MINUTES || 15);
  const timeoutMinutes = Number.isFinite(rawMinutes) && rawMinutes >= 1 ? rawMinutes : 15;

  const [staleTrips] = await pool.query(
    `SELECT t.id AS tripId, t.bus_id AS busId
     FROM trips t
     LEFT JOIN bus_live bl ON bl.trip_id = t.id
     WHERE t.status = 'running'
       AND COALESCE(bl.updated_at, t.started_at) < DATE_SUB(NOW(), INTERVAL ? MINUTE)`,
    [timeoutMinutes],
  );

  if (staleTrips.length === 0) return 0;

  for (const trip of staleTrips) {
    await pool.query(
      "UPDATE trips SET status = 'force_ended', ended_at = NOW() WHERE id = ? AND status = 'running'",
      [trip.tripId],
    );
    await pool.query("DELETE FROM bus_live WHERE trip_id = ?", [trip.tripId]);
    io?.to("live:all").emit("trip:ended", { tripId: trip.tripId, busId: trip.busId });
  }

  console.log(`Auto-ended ${staleTrips.length} inactive trip(s) (> ${timeoutMinutes} min idle).`);
  return staleTrips.length;
}

export function startInactiveTripJob(io) {
  const timer = setInterval(() => {
    endInactiveTrips(io).catch((err) => {
      console.error("Inactive trip cleanup failed:", err?.message || err);
    });
  }, 60_000);

  return () => clearInterval(timer);
}
