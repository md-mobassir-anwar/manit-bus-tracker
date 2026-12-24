import { useEffect, useRef, useState } from "react";
import type { AuthUser, DriverAssignment, DriverTrip } from "../../types";
import {
  connectDriverSocket,
  endDriverTrip,
  getDriverAssignment,
  getDriverTrip,
  staffLogout,
  startDriverTrip,
} from "../../services/api";
import { clockTime } from "../../utils/time";

interface DriverHomePageProps {
  driver: AuthUser;
  onAuthError?: (err: unknown) => boolean;
  onLoggedOut: () => void;
}

function formatGpsError(err: GeolocationPositionError): string {
  if (err.code === err.PERMISSION_DENIED) {
    return "Location permission denied. Please allow location access in your browser.";
  }
  if (err.code === err.POSITION_UNAVAILABLE) {
    return "GPS location is unavailable right now. Check your device location settings.";
  }
  if (err.code === err.TIMEOUT) {
    return "GPS timed out. Make sure location is turned on and try again.";
  }
  return "Could not read GPS location.";
}

export default function DriverHomePage({
  driver,
  onAuthError,
  onLoggedOut,
}: DriverHomePageProps) {
  const [assignment, setAssignment] = useState<DriverAssignment | null>(null);
  const [trip, setTrip] = useState<DriverTrip>({ status: "idle", startedAt: null });
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [errorMsg, setErrorMsg] = useState("");
  const [actionError, setActionError] = useState<string | null>(null);
  const [gpsState, setGpsState] = useState<"off" | "waiting" | "sending" | "error">("off");
  const [gpsError, setGpsError] = useState<string | null>(null);
  const [serverAck, setServerAck] = useState<{
    state: "pending" | "accepted" | "rejected";
    message?: string;
    at?: string;
  }>({ state: "pending" });
  const [busy, setBusy] = useState(false);
  const [confirmEnd, setConfirmEnd] = useState(false);
  const lastSendMsRef = useRef(0);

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
        if (onAuthError?.(err)) return;
        setErrorMsg(err instanceof Error ? err.message : "Could not load driver assignment.");
        setStatus("error");
      });

    return () => {
      cancelled = true;
    };
  }, [onAuthError]);

  // Send GPS over Socket.IO and keep screen awake while a trip is running.
  useEffect(() => {
    if (trip.status !== "running" || !trip.tripId) {
      setGpsState("off");
      setGpsError(null);
      setServerAck({ state: "pending" });
      return;
    }

    if (!("geolocation" in navigator)) {
      setGpsState("error");
      setGpsError("This browser does not support GPS location.");
      return;
    }

    setGpsState("waiting");
    setGpsError(null);
    setServerAck({ state: "pending" });
    lastSendMsRef.current = 0;

    const socketHandle = connectDriverSocket(trip.tripId, (info) => {
      if (info.ackState === "accepted") {
        setServerAck({ state: "accepted", at: info.at });
      } else if (info.ackState === "rejected") {
        setServerAck({
          state: "rejected",
          message: info.error || "Location rejected by server.",
          at: info.at,
        });
      } else if (!info.connected && info.error) {
        setServerAck({ state: "rejected", message: info.error });
      }
    });

    const sendIfReady = (pos: GeolocationPosition) => {
      const nowMs = Date.now();
      if (nowMs - lastSendMsRef.current < 3500) return;
      lastSendMsRef.current = nowMs;
      setGpsState("sending");
      setGpsError(null);
      socketHandle.sendLocation(pos);
    };

    const watchId = navigator.geolocation.watchPosition(
      sendIfReady,
      (err) => {
        setGpsState("error");
        setGpsError(formatGpsError(err));
      },
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 10000 },
    );

    const pollTimer = setInterval(() => {
      navigator.geolocation.getCurrentPosition(
        sendIfReady,
        () => {
          // watchPosition error callback handles user-facing GPS errors
        },
        { enableHighAccuracy: true, maximumAge: 5000, timeout: 8000 },
      );
    }, 4500);

    // Best-effort Wake Lock to keep screen on
    let wakeLock: WakeLockSentinel | null = null;
    const requestWakeLock = async () => {
      try {
        if ("wakeLock" in navigator && document.visibilityState === "visible") {
          wakeLock = await navigator.wakeLock.request("screen");
        }
      } catch {
        // Ignore if unsupported or denied; the UI notice still reminds the driver.
      }
    };
    requestWakeLock();
    const onVisibility = () => {
      if (document.visibilityState === "visible") requestWakeLock();
    };
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      navigator.geolocation.clearWatch(watchId);
      clearInterval(pollTimer);
      socketHandle.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
      wakeLock?.release().catch(() => {});
    };
  }, [trip.status, trip.tripId]);

  async function handleStartTrip() {
    setActionError(null);
    setBusy(true);
    try {
      const updated = await startDriverTrip();
      setTrip(updated);
      setConfirmEnd(false);
    } catch (err) {
      if (onAuthError?.(err)) return;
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
      if (onAuthError?.(err)) return;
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

              {isRunning && (
                <div className="gps-status-box" role="status">
                  <div className="gps-status-row">
                    <strong>
                      {gpsState === "sending" && "GPS: Reading location"}
                      {gpsState === "waiting" && "GPS: Waiting for location…"}
                      {gpsState === "error" && "GPS: Location error"}
                      {gpsState === "off" && "GPS: Off"}
                    </strong>
                    {serverAck.at && (
                      <span className="muted">{clockTime(serverAck.at)}</span>
                    )}
                  </div>

                  {serverAck.state === "accepted" && (
                    <p className="driver-success">
                      Last location accepted by server
                      {serverAck.at ? ` (${clockTime(serverAck.at)})` : ""}.
                    </p>
                  )}
                  {serverAck.state === "rejected" && (
                    <p className="driver-error" role="alert">
                      Last location rejected: {serverAck.message}
                    </p>
                  )}
                  {serverAck.state === "pending" && !gpsError && (
                    <p className="driver-note">Waiting to send first location to server…</p>
                  )}

                  <p className="gps-screen-tip">
                    Please keep your screen on and this page open while driving.
                  </p>
                  {gpsError && (
                    <p className="driver-error" role="alert">
                      {gpsError}
                    </p>
                  )}
                </div>
              )}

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
