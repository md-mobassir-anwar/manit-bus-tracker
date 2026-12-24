import { useEffect, useState } from "react";
import type { AuthUser, DriverAssignment, DriverTrip } from "../../types";
import {
  endDriverTrip,
  getDriverAssignment,
  getDriverTrip,
  staffLogout,
  startDriverTrip,
} from "../../services/api";
import { clockTime } from "../../utils/time";

interface DriverHomePageProps {
  driver: AuthUser;
  onLoggedOut: () => void;
}

export default function DriverHomePage({ driver, onLoggedOut }: DriverHomePageProps) {
  const [assignment, setAssignment] = useState<DriverAssignment | null>(null);
  const [trip, setTrip] = useState<DriverTrip>({ status: "idle", startedAt: null });
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [errorMsg, setErrorMsg] = useState("");
  const [actionError, setActionError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirmEnd, setConfirmEnd] = useState(false);

  useEffect(() => {
    let cancelled = false;

    Promise.all([getDriverAssignment(), getDriverTrip()])
      .then(([a, t]) => {
        if (cancelled) return;
        setAssignment(a);
        setTrip(t);
        setStatus("ready");
      })
      .catch((err) => {
        if (cancelled) return;
        setErrorMsg(err instanceof Error ? err.message : "Could not load driver assignment.");
        setStatus("error");
      });

    return () => {
      cancelled = true;
    };
  }, []);

  async function handleStartTrip() {
    setActionError(null);
    setBusy(true);
    try {
      const updated = await startDriverTrip();
      setTrip(updated);
      setConfirmEnd(false);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Could not start trip.");
    } finally {
      setBusy(false);
    }
  }

  async function handleConfirmEndTrip() {
    setActionError(null);
    setBusy(true);
    try {
      const updated = await endDriverTrip();
      setTrip(updated);
      setConfirmEnd(false);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Could not end trip.");
    } finally {
      setBusy(false);
    }
  }

  async function handleLogout() {
    setBusy(true);
    try {
      await staffLogout();
      onLoggedOut();
    } finally {
      setBusy(false);
    }
  }

  const isRunning = trip.status === "running";

  return (
    <div className="driver-page driver-home">
      <div className="driver-shell">
        <header className="driver-header">
          <div>
            <div className="title">
              <h1>Driver Console</h1>
            </div>
            <p className="driver-signed-in">Signed in as {driver.email}</p>
          </div>
          <button
            type="button"
            className="btn-outline"
            onClick={handleLogout}
            disabled={busy}
          >
            Log out
          </button>
        </header>

        {status === "loading" && <p className="routes-status">Loading assignment…</p>}
        {status === "error" && <p className="routes-status error">{errorMsg}</p>}

        {status === "ready" && assignment && (
          <>
            <section className="driver-panel" aria-label="Assigned bus and route">
              <h2 className="driver-section-title">Today&apos;s Assignment</h2>
              <dl className="driver-details">
                <div>
                  <dt>Bus</dt>
                  <dd>
                    {assignment.busNumber}{" "}
                    <span className="muted">({assignment.registrationNo})</span>
                  </dd>
                </div>
                <div>
                  <dt>Route</dt>
                  <dd>
                    <span
                      className="dot"
                      style={{ background: assignment.route.color }}
                    />
                    {assignment.route.code} · {assignment.route.name}
                  </dd>
                </div>
              </dl>
            </section>

            <section className="driver-panel" aria-label="Trip status and controls">
              <div className="trip-status-head">
                <h2 className="driver-section-title">Trip Status</h2>
                <span className={`trip-badge${isRunning ? " is-running" : ""}`}>
                  {isRunning ? "Trip running" : "Not started"}
                </span>
              </div>

              <p className="driver-note">
                {isRunning && trip.startedAt
                  ? `Started at ${clockTime(trip.startedAt)}.`
                  : "Press Start Trip when you are ready to begin."}
              </p>

              {actionError && (
                <p className="driver-error" role="alert" style={{ marginTop: 10 }}>
                  {actionError}
                </p>
              )}

              {!isRunning ? (
                <button
                  type="button"
                  className="btn-trip btn-start"
                  onClick={handleStartTrip}
                  disabled={busy}
                >
                  {busy ? "Starting…" : "Start Trip"}
                </button>
              ) : confirmEnd ? (
                <div className="confirm-box" role="alertdialog" aria-label="Confirm end trip">
                  <p className="confirm-text">Are you sure you want to end this trip?</p>
                  <div className="confirm-actions">
                    <button
                      type="button"
                      className="btn-trip btn-end"
                      onClick={handleConfirmEndTrip}
                      disabled={busy}
                    >
                      {busy ? "Ending…" : "Yes, End Trip"}
                    </button>
                    <button
                      type="button"
                      className="btn-outline"
                      onClick={() => setConfirmEnd(false)}
                      disabled={busy}
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  className="btn-trip btn-end"
                  onClick={() => setConfirmEnd(true)}
                  disabled={busy}
                >
                  End Trip
                </button>
              )}
            </section>
          </>
        )}
      </div>
    </div>
  );
}
