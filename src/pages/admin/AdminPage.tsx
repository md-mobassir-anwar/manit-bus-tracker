import { useEffect, useState, type FormEvent } from "react";
import type {
  AdminBus,
  AdminDriver,
  AdminLiveTrip,
  AuthUser,
  Route,
  Stop,
} from "../../types";
import {
  deleteAdminBus,
  deleteAdminDriver,
  deleteAdminRoute,
  deleteAdminStop,
  getAdminBuses,
  getAdminDrivers,
  getAdminLiveTrips,
  getAdminRoutes,
  getAdminStops,
  saveAdminBus,
  saveAdminDriver,
  saveAdminRoute,
  saveAdminStop,
  staffLogout,
} from "../../services/api";
import { clockTime, timeAgo } from "../../utils/time";

type AdminTab = "buses" | "routes" | "stops" | "drivers" | "live-trips";

interface AdminPageProps {
  admin: AuthUser;
  onAuthError?: (err: unknown) => boolean;
  onLoggedOut: () => void;
}

export default function AdminPage({ admin, onAuthError, onLoggedOut }: AdminPageProps) {
  const [tab, setTab] = useState<AdminTab>("buses");
  const [buses, setBuses] = useState<AdminBus[]>([]);
  const [routes, setRoutes] = useState<Route[]>([]);
  const [stops, setStops] = useState<Stop[]>([]);
  const [drivers, setDrivers] = useState<AdminDriver[]>([]);
  const [liveTrips, setLiveTrips] = useState<AdminLiveTrip[]>([]);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Bus form
  const [busEditId, setBusEditId] = useState<number | null>(null);
  const [busNumber, setBusNumber] = useState("");
  const [busReg, setBusReg] = useState("");
  const [busCap, setBusCap] = useState("45");
  const [busActive, setBusActive] = useState(true);

  // Stop form
  const [stopEditId, setStopEditId] = useState<number | null>(null);
  const [stopName, setStopName] = useState("");
  const [stopLat, setStopLat] = useState("23.2140");
  const [stopLng, setStopLng] = useState("77.4080");

  // Route form
  const [routeEditId, setRouteEditId] = useState<number | null>(null);
  const [routeCode, setRouteCode] = useState("");
  const [routeName, setRouteName] = useState("");
  const [routeColor, setRouteColor] = useState("#2563EB");
  const [routeStopIds, setRouteStopIds] = useState<number[]>([]);

  // Driver form
  const [driverEditId, setDriverEditId] = useState<number | null>(null);
  const [driverName, setDriverName] = useState("");
  const [driverEmail, setDriverEmail] = useState("");
  const [driverPassword, setDriverPassword] = useState("");
  const [driverActive, setDriverActive] = useState(true);
  const [driverBusId, setDriverBusId] = useState<string>("");
  const [driverRouteId, setDriverRouteId] = useState<string>("");

  useEffect(() => {
    let cancelled = false;

    Promise.all([
      getAdminBuses(),
      getAdminRoutes(),
      getAdminStops(),
      getAdminDrivers(),
      getAdminLiveTrips(),
    ])
      .then(([b, r, s, d, lt]) => {
        if (cancelled) return;
        setBuses(b);
        setRoutes(r);
        setStops(s);
        setDrivers(d);
        setLiveTrips(lt);
        setStatus("ready");
      })
      .catch((err) => {
        if (cancelled) return;
        if (onAuthError?.(err)) return;
        setStatus("error");
      });

    return () => {
      cancelled = true;
    };
  }, []);

  // Auto-refresh Live trips tab every 10 s
  useEffect(() => {
    if (tab !== "live-trips") return;
    let cancelled = false;
    const loadTrips = () => {
      getAdminLiveTrips()
        .then((lt) => {
          if (!cancelled) setLiveTrips(lt);
        })
        .catch((err) => {
          if (!cancelled) onAuthError?.(err);
        });
    };
    loadTrips();
    const timer = setInterval(loadTrips, 10_000);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [tab, onAuthError]);

  async function handleLogout() {
    setBusy(true);
    try {
      await staffLogout();
      onLoggedOut();
    } finally {
      setBusy(false);
    }
  }

  // ---------- Bus handlers ----------
  function resetBusForm() {
    setBusEditId(null);
    setBusNumber("");
    setBusReg("");
    setBusCap("45");
    setBusActive(true);
  }

  async function handleSaveBus(e: FormEvent) {
    e.preventDefault();
    if (!busNumber.trim()) return;
    setActionError(null);
    setBusy(true);
    try {
      const updated = await saveAdminBus({
        id: busEditId ?? undefined,
        busNumber: busNumber.trim(),
        registrationNo: busReg.trim(),
        capacity: Number(busCap) || 40,
        isActive: busActive,
      });
      setBuses(updated);
      resetBusForm();
    } catch (err) {
      if (onAuthError?.(err)) return;
      setActionError(err instanceof Error ? err.message : "Could not save bus.");
    } finally {
      setBusy(false);
    }
  }

  // ---------- Stop handlers ----------
  function resetStopForm() {
    setStopEditId(null);
    setStopName("");
    setStopLat("23.2140");
    setStopLng("77.4080");
  }

  async function handleSaveStop(e: FormEvent) {
    e.preventDefault();
    if (!stopName.trim()) return;
    setActionError(null);
    setBusy(true);
    try {
      const updated = await saveAdminStop({
        id: stopEditId ?? undefined,
        name: stopName.trim(),
        lat: Number(stopLat) || 23.214,
        lng: Number(stopLng) || 77.408,
      });
      setStops(updated);
      setRoutes(await getAdminRoutes());
      resetStopForm();
    } catch (err) {
      if (onAuthError?.(err)) return;
      setActionError(err instanceof Error ? err.message : "Could not save stop.");
    } finally {
      setBusy(false);
    }
  }

  // ---------- Route handlers ----------
  function resetRouteForm() {
    setRouteEditId(null);
    setRouteCode("");
    setRouteName("");
    setRouteColor("#2563EB");
    setRouteStopIds([]);
  }

  function toggleRouteStop(stopId: number) {
    setRouteStopIds((prev) =>
      prev.includes(stopId) ? prev.filter((id) => id !== stopId) : [...prev, stopId],
    );
  }

  async function handleSaveRoute(e: FormEvent) {
    e.preventDefault();
    if (!routeCode.trim() || !routeName.trim()) return;
    setActionError(null);
    setBusy(true);
    try {
      const updated = await saveAdminRoute({
        id: routeEditId ?? undefined,
        code: routeCode.trim(),
        name: routeName.trim(),
        color: routeColor,
        stopIds: routeStopIds,
      });
      setRoutes(updated);
      resetRouteForm();
    } catch (err) {
      if (onAuthError?.(err)) return;
      setActionError(err instanceof Error ? err.message : "Could not save route.");
    } finally {
      setBusy(false);
    }
  }

  // ---------- Driver handlers ----------
  function resetDriverForm() {
    setDriverEditId(null);
    setDriverName("");
    setDriverEmail("");
    setDriverPassword("");
    setDriverActive(true);
    setDriverBusId("");
    setDriverRouteId("");
  }

  async function handleSaveDriver(e: FormEvent) {
    e.preventDefault();
    if (!driverName.trim() || !driverEmail.trim()) return;
    if (!driverEditId && driverPassword.length < 8) {
      setActionError("New driver password must be at least 8 characters.");
      return;
    }
    if (Boolean(driverBusId) !== Boolean(driverRouteId)) {
      setActionError("Please select both a bus and a route to assign, or leave both as None.");
      return;
    }

    setActionError(null);
    setActionSuccess(null);
    setBusy(true);
    try {
      const updated = await saveAdminDriver({
        id: driverEditId ?? undefined,
        name: driverName.trim(),
        email: driverEmail.trim().toLowerCase(),
        ...(driverPassword ? { password: driverPassword } : {}),
        isActive: driverActive,
        assignedBusId: driverBusId ? Number(driverBusId) : null,
        assignedRouteId: driverRouteId ? Number(driverRouteId) : null,
      });
      setDrivers(updated);
      setActionSuccess(
        driverBusId && driverRouteId
          ? "Driver saved and bus/route assigned."
          : "Driver saved.",
      );
      resetDriverForm();
    } catch (err) {
      if (onAuthError?.(err)) return;
      setActionError(err instanceof Error ? err.message : "Could not save driver.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="admin-page">
      <div className="admin-shell">
        <header className="driver-header">
          <div>
            <div className="title">
              <h1>Admin Console</h1>
            </div>
            <p className="driver-signed-in">Signed in as {admin.email}</p>
          </div>
          <button type="button" className="btn-outline" onClick={handleLogout} disabled={busy}>
            Log out
          </button>
        </header>

        <nav className="admin-tabs" aria-label="Admin sections">
          {(
            [
              ["buses", "Buses"],
              ["routes", "Routes"],
              ["stops", "Stops"],
              ["drivers", "Drivers"],
              ["live-trips", `Live trips (${liveTrips.length})`],
            ] as [AdminTab, string][]
          ).map(([t, label]) => (
            <button
              key={t}
              type="button"
              className={`admin-tab${tab === t ? " is-active" : ""}`}
              onClick={() => {
                setActionError(null);
                setActionSuccess(null);
                setTab(t);
              }}
            >
              {label}
            </button>
          ))}
        </nav>

        {actionError && (
          <p className="driver-error" role="alert">
            {actionError}
          </p>
        )}
        {actionSuccess && (
          <p className="driver-success" role="status">
            {actionSuccess}
          </p>
        )}

        {status === "loading" && <p className="routes-status">Loading admin data…</p>}
        {status === "error" && (
          <p className="routes-status error">Could not load admin data. Check that the server is running.</p>
        )}

        {status === "ready" && tab === "buses" && (
          <div className="admin-grid">
            <form className="driver-panel admin-form" onSubmit={handleSaveBus}>
              <h2 className="driver-section-title">
                {busEditId ? "Edit Bus" : "Add Bus"}
              </h2>
              <label className="field">
                <span>Bus number</span>
                <input
                  value={busNumber}
                  onChange={(e) => setBusNumber(e.target.value)}
                  placeholder="MANIT-04"
                  required
                />
              </label>
              <label className="field">
                <span>Registration no.</span>
                <input
                  value={busReg}
                  onChange={(e) => setBusReg(e.target.value)}
                  placeholder="MP04 XX 0004"
                />
              </label>
              <label className="field">
                <span>Capacity</span>
                <input
                  type="number"
                  min={1}
                  value={busCap}
                  onChange={(e) => setBusCap(e.target.value)}
                />
              </label>
              <label className="admin-check">
                <input
                  type="checkbox"
                  checked={busActive}
                  onChange={(e) => setBusActive(e.target.checked)}
                />
                <span>Active</span>
              </label>
              <div className="admin-form-actions">
                <button type="submit" className="btn-primary" disabled={busy}>
                  {busEditId ? "Save Bus" : "Add Bus"}
                </button>
                {busEditId && (
                  <button type="button" className="btn-outline" onClick={resetBusForm}>
                    Cancel
                  </button>
                )}
              </div>
            </form>

            <section className="driver-panel" aria-label="Buses list">
              <h2 className="driver-section-title">Buses ({buses.length})</h2>
              <ul className="admin-list">
                {buses.map((b) => (
                  <li key={b.id} className="admin-item">
                    <div>
                      <strong>{b.busNumber}</strong> {b.registrationNo ? `· ${b.registrationNo}` : ""}
                      <div className="admin-sub">
                        {b.capacity} seats · {b.isActive ? "Active" : "Inactive"}
                      </div>
                    </div>
                    <div className="admin-item-actions">
                      <button
                        type="button"
                        className="btn-sm"
                        onClick={() => {
                          setBusEditId(b.id);
                          setBusNumber(b.busNumber);
                          setBusReg(b.registrationNo);
                          setBusCap(String(b.capacity));
                          setBusActive(b.isActive);
                        }}
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        className="btn-sm btn-danger"
                        onClick={async () => {
                          setActionError(null);
                          setBusy(true);
                          try {
                            setBuses(await deleteAdminBus(b.id));
                            if (busEditId === b.id) resetBusForm();
                          } catch (err) {
                            setActionError(err instanceof Error ? err.message : "Could not delete bus.");
                          } finally {
                            setBusy(false);
                          }
                        }}
                      >
                        Delete
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          </div>
        )}

        {status === "ready" && tab === "routes" && (
          <div className="admin-grid">
            <form className="driver-panel admin-form" onSubmit={handleSaveRoute}>
              <h2 className="driver-section-title">
                {routeEditId ? "Edit Route" : "Add Route"}
              </h2>
              <label className="field">
                <span>Code</span>
                <input
                  value={routeCode}
                  onChange={(e) => setRouteCode(e.target.value)}
                  placeholder="R3"
                  required
                />
              </label>
              <label className="field">
                <span>Route name</span>
                <input
                  value={routeName}
                  onChange={(e) => setRouteName(e.target.value)}
                  placeholder="New Market Line"
                  required
                />
              </label>
              <label className="field">
                <span>Colour</span>
                <input
                  type="color"
                  value={routeColor}
                  onChange={(e) => setRouteColor(e.target.value)}
                  className="color-input"
                />
              </label>
              <div className="field">
                <span>Stops (in selection order)</span>
                <div className="admin-stop-picks">
                  {stops.map((s) => (
                    <label key={s.id} className="admin-check">
                      <input
                        type="checkbox"
                        checked={routeStopIds.includes(s.id)}
                        onChange={() => toggleRouteStop(s.id)}
                      />
                      <span>{s.name}</span>
                    </label>
                  ))}
                </div>
              </div>
              <div className="admin-form-actions">
                <button type="submit" className="btn-primary" disabled={busy}>
                  {routeEditId ? "Save Route" : "Add Route"}
                </button>
                {routeEditId && (
                  <button type="button" className="btn-outline" onClick={resetRouteForm}>
                    Cancel
                  </button>
                )}
              </div>
            </form>

            <section className="driver-panel" aria-label="Routes list">
              <h2 className="driver-section-title">Routes ({routes.length})</h2>
              <ul className="admin-list">
                {routes.map((r) => (
                  <li key={r.id} className="admin-item">
                    <div>
                      <span className="dot" style={{ background: r.color }} />
                      <strong>{r.code}</strong> · {r.name}
                      <div className="admin-sub">
                        {r.stops.length} stops
                        {r.stops.length > 0 && `: ${r.stops.map((s) => s.name).join(" → ")}`}
                      </div>
                    </div>
                    <div className="admin-item-actions">
                      <button
                        type="button"
                        className="btn-sm"
                        onClick={() => {
                          setRouteEditId(r.id);
                          setRouteCode(r.code);
                          setRouteName(r.name);
                          setRouteColor(r.color);
                          setRouteStopIds(r.stops.map((s) => s.id));
                        }}
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        className="btn-sm btn-danger"
                        onClick={async () => {
                          setActionError(null);
                          setBusy(true);
                          try {
                            setRoutes(await deleteAdminRoute(r.id));
                            if (routeEditId === r.id) resetRouteForm();
                          } catch (err) {
                            setActionError(err instanceof Error ? err.message : "Could not delete route.");
                          } finally {
                            setBusy(false);
                          }
                        }}
                      >
                        Delete
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          </div>
        )}

        {status === "ready" && tab === "stops" && (
          <div className="admin-grid">
            <form className="driver-panel admin-form" onSubmit={handleSaveStop}>
              <h2 className="driver-section-title">
                {stopEditId ? "Edit Stop" : "Add Stop"}
              </h2>
              <label className="field">
                <span>Stop name</span>
                <input
                  value={stopName}
                  onChange={(e) => setStopName(e.target.value)}
                  placeholder="Sports Complex"
                  required
                />
              </label>
              <label className="field">
                <span>Latitude</span>
                <input
                  type="number"
                  step="0.0001"
                  value={stopLat}
                  onChange={(e) => setStopLat(e.target.value)}
                />
              </label>
              <label className="field">
                <span>Longitude</span>
                <input
                  type="number"
                  step="0.0001"
                  value={stopLng}
                  onChange={(e) => setStopLng(e.target.value)}
                />
              </label>
              <div className="admin-form-actions">
                <button type="submit" className="btn-primary" disabled={busy}>
                  {stopEditId ? "Save Stop" : "Add Stop"}
                </button>
                {stopEditId && (
                  <button type="button" className="btn-outline" onClick={resetStopForm}>
                    Cancel
                  </button>
                )}
              </div>
            </form>

            <section className="driver-panel" aria-label="Stops list">
              <h2 className="driver-section-title">Stops ({stops.length})</h2>
              <ul className="admin-list">
                {stops.map((s) => (
                  <li key={s.id} className="admin-item">
                    <div>
                      <strong>{s.name}</strong>
                      <div className="admin-sub">
                        {s.lat.toFixed(4)}, {s.lng.toFixed(4)}
                      </div>
                    </div>
                    <div className="admin-item-actions">
                      <button
                        type="button"
                        className="btn-sm"
                        onClick={() => {
                          setStopEditId(s.id);
                          setStopName(s.name);
                          setStopLat(String(s.lat));
                          setStopLng(String(s.lng));
                        }}
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        className="btn-sm btn-danger"
                        onClick={async () => {
                          setActionError(null);
                          setBusy(true);
                          try {
                            setStops(await deleteAdminStop(s.id));
                            setRoutes(await getAdminRoutes());
                            if (stopEditId === s.id) resetStopForm();
                          } catch (err) {
                            setActionError(err instanceof Error ? err.message : "Could not delete stop.");
                          } finally {
                            setBusy(false);
                          }
                        }}
                      >
                        Delete
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          </div>
        )}

        {status === "ready" && tab === "drivers" && (
          <div className="admin-grid">
            <form className="driver-panel admin-form" onSubmit={handleSaveDriver}>
              <h2 className="driver-section-title">
                {driverEditId ? "Edit Driver" : "Add Driver"}
              </h2>
              <label className="field">
                <span>Name</span>
                <input
                  value={driverName}
                  onChange={(e) => setDriverName(e.target.value)}
                  placeholder="Anil Sharma"
                  required
                />
              </label>
              <label className="field">
                <span>Email</span>
                <input
                  type="email"
                  value={driverEmail}
                  onChange={(e) => setDriverEmail(e.target.value)}
                  placeholder="anil@manit.ac.in"
                  required
                />
              </label>
              <label className="field">
                <span>{driverEditId ? "New password (optional)" : "Password (min 8 chars)"}</span>
                <input
                  type="password"
                  value={driverPassword}
                  onChange={(e) => setDriverPassword(e.target.value)}
                  placeholder={driverEditId ? "Leave blank to keep current" : "At least 8 characters"}
                  required={!driverEditId}
                />
              </label>
              <label className="field">
                <span>Assigned bus (optional)</span>
                <select value={driverBusId} onChange={(e) => setDriverBusId(e.target.value)}>
                  <option value="">None</option>
                  {buses.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.busNumber}
                    </option>
                  ))}
                </select>
              </label>
              <label className="field">
                <span>Assigned route (optional)</span>
                <select value={driverRouteId} onChange={(e) => setDriverRouteId(e.target.value)}>
                  <option value="">None</option>
                  {routes.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.code} · {r.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="admin-check">
                <input
                  type="checkbox"
                  checked={driverActive}
                  onChange={(e) => setDriverActive(e.target.checked)}
                />
                <span>Active</span>
              </label>
              <div className="admin-form-actions">
                <button type="submit" className="btn-primary" disabled={busy}>
                  {driverEditId ? "Save Driver" : "Add Driver"}
                </button>
                {driverEditId && (
                  <button type="button" className="btn-outline" onClick={resetDriverForm}>
                    Cancel
                  </button>
                )}
              </div>
            </form>

            <section className="driver-panel" aria-label="Drivers list">
              <h2 className="driver-section-title">Drivers ({drivers.length})</h2>
              <ul className="admin-list">
                {drivers.map((d) => {
                  const busLabel = buses.find((b) => b.id === d.assignedBusId)?.busNumber;
                  const routeLabel = routes.find((r) => r.id === d.assignedRouteId)?.code;
                  return (
                    <li key={d.id} className="admin-item">
                      <div>
                        <strong>{d.name}</strong>
                        <div className="admin-sub">
                          {d.email} · {d.isActive ? "Active" : "Blocked"}
                          {busLabel && routeLabel ? ` · ${busLabel} (${routeLabel})` : ""}
                        </div>
                      </div>
                      <div className="admin-item-actions">
                        <button
                          type="button"
                          className="btn-sm"
                          onClick={() => {
                            setDriverEditId(d.id);
                            setDriverName(d.name);
                            setDriverEmail(d.email);
                            setDriverPassword("");
                            setDriverActive(d.isActive);
                            setDriverBusId(d.assignedBusId ? String(d.assignedBusId) : "");
                            setDriverRouteId(d.assignedRouteId ? String(d.assignedRouteId) : "");
                          }}
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          className="btn-sm btn-danger"
                          onClick={async () => {
                            setActionError(null);
                            setBusy(true);
                            try {
                              setDrivers(await deleteAdminDriver(d.id));
                              if (driverEditId === d.id) resetDriverForm();
                            } catch (err) {
                              setActionError(err instanceof Error ? err.message : "Could not delete driver.");
                            } finally {
                              setBusy(false);
                            }
                          }}
                        >
                          Delete
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </section>
          </div>
        )}

        {status === "ready" && tab === "live-trips" && (
          <section className="driver-panel" aria-label="Live trips">
            <div className="trip-status-head">
              <h2 className="driver-section-title">Live trips ({liveTrips.length})</h2>
              <button
                type="button"
                className="btn-sm"
                disabled={busy}
                onClick={async () => {
                  setActionError(null);
                  setBusy(true);
                  try {
                    setLiveTrips(await getAdminLiveTrips());
                  } catch (err) {
                    if (onAuthError?.(err)) return;
                    setActionError(err instanceof Error ? err.message : "Could not refresh live trips.");
                  } finally {
                    setBusy(false);
                  }
                }}
              >
                Refresh
              </button>
            </div>

            {liveTrips.length === 0 ? (
              <p className="routes-status">No active trips right now.</p>
            ) : (
              <ul className="admin-list">
                {liveTrips.map((lt) => (
                  <li key={lt.tripId} className="admin-item">
                    <div>
                      <span className="dot" style={{ background: lt.routeColor }} />
                      <strong>{lt.busNumber}</strong> · {lt.routeCode} ({lt.routeName})
                      <div className="admin-sub">
                        Driver: <strong>{lt.driverName}</strong> · Started {clockTime(lt.startedAt)}
                      </div>
                      <div className="admin-sub">
                        Last updated:{" "}
                        {lt.lastUpdatedAt
                          ? `${clockTime(lt.lastUpdatedAt)} (${timeAgo(lt.lastUpdatedAt)})`
                          : "Waiting for first GPS"}
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}
      </div>
    </div>
  );
}
