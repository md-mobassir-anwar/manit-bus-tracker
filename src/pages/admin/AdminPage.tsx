import { useEffect, useState, type FormEvent } from "react";
import type { AdminBus, AdminDriver, DemoAdminUser, Route, Stop } from "../../types";
import {
  deleteAdminBus,
  deleteAdminDriver,
  deleteAdminRoute,
  deleteAdminStop,
  demoAdminLogout,
  getAdminBuses,
  getAdminDrivers,
  getAdminRoutes,
  getAdminStops,
  saveAdminBus,
  saveAdminDriver,
  saveAdminRoute,
  saveAdminStop,
} from "../../services/api";

type AdminTab = "buses" | "routes" | "stops" | "drivers";

interface AdminPageProps {
  admin: DemoAdminUser;
  onLoggedOut: () => void;
}

export default function AdminPage({ admin, onLoggedOut }: AdminPageProps) {
  const [tab, setTab] = useState<AdminTab>("buses");
  const [buses, setBuses] = useState<AdminBus[]>([]);
  const [routes, setRoutes] = useState<Route[]>([]);
  const [stops, setStops] = useState<Stop[]>([]);
  const [drivers, setDrivers] = useState<AdminDriver[]>([]);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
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
  const [driverActive, setDriverActive] = useState(true);

  useEffect(() => {
    let cancelled = false;

    Promise.all([getAdminBuses(), getAdminRoutes(), getAdminStops(), getAdminDrivers()])
      .then(([b, r, s, d]) => {
        if (cancelled) return;
        setBuses(b);
        setRoutes(r);
        setStops(s);
        setDrivers(d);
        setStatus("ready");
      })
      .catch(() => {
        if (!cancelled) setStatus("error");
      });

    return () => {
      cancelled = true;
    };
  }, []);

  async function handleLogout() {
    setBusy(true);
    try {
      await demoAdminLogout();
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
    setBusy(true);
    try {
      const updated = await saveAdminBus({
        id: busEditId ?? undefined,
        busNumber: busNumber.trim(),
        registrationNo: busReg.trim() || "MP04 XX 0000",
        capacity: Number(busCap) || 40,
        isActive: busActive,
      });
      setBuses(updated);
      resetBusForm();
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
    const stopMap = new Map(stops.map((s) => [s.id, s]));
    const selectedStops = routeStopIds.map((id) => stopMap.get(id)).filter((s): s is Stop => !!s);

    setBusy(true);
    try {
      const updated = await saveAdminRoute({
        id: routeEditId ?? undefined,
        code: routeCode.trim(),
        name: routeName.trim(),
        color: routeColor,
        stops: selectedStops,
      });
      setRoutes(updated);
      resetRouteForm();
    } finally {
      setBusy(false);
    }
  }

  // ---------- Driver handlers ----------
  function resetDriverForm() {
    setDriverEditId(null);
    setDriverName("");
    setDriverEmail("");
    setDriverActive(true);
  }

  async function handleSaveDriver(e: FormEvent) {
    e.preventDefault();
    if (!driverName.trim() || !driverEmail.trim()) return;
    setBusy(true);
    try {
      const updated = await saveAdminDriver({
        id: driverEditId ?? undefined,
        name: driverName.trim(),
        email: driverEmail.trim().toLowerCase(),
        isActive: driverActive,
      });
      setDrivers(updated);
      resetDriverForm();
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
              <span className="chip">Demo mode</span>
            </div>
            <p className="driver-signed-in">Signed in as {admin.email}</p>
          </div>
          <button type="button" className="btn-outline" onClick={handleLogout} disabled={busy}>
            Log out
          </button>
        </header>

        <nav className="admin-tabs" aria-label="Admin sections">
          {(["buses", "routes", "stops", "drivers"] as AdminTab[]).map((t) => (
            <button
              key={t}
              type="button"
              className={`admin-tab${tab === t ? " is-active" : ""}`}
              onClick={() => setTab(t)}
            >
              {t.charAt(0).toUpperCase() + t.slice(1)}
            </button>
          ))}
        </nav>

        {status === "loading" && <p className="routes-status">Loading sample admin data…</p>}
        {status === "error" && (
          <p className="routes-status error">Could not load admin data. Please refresh.</p>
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
                      <strong>{b.busNumber}</strong> · {b.registrationNo}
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
                          setBusy(true);
                          try {
                            setBuses(await deleteAdminBus(b.id));
                            if (busEditId === b.id) resetBusForm();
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
                          setBusy(true);
                          try {
                            setRoutes(await deleteAdminRoute(r.id));
                            if (routeEditId === r.id) resetRouteForm();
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
                          setBusy(true);
                          try {
                            setStops(await deleteAdminStop(s.id));
                            setRoutes(await getAdminRoutes());
                            if (stopEditId === s.id) resetStopForm();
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
                {drivers.map((d) => (
                  <li key={d.id} className="admin-item">
                    <div>
                      <strong>{d.name}</strong>
                      <div className="admin-sub">
                        {d.email} · {d.isActive ? "Active" : "Blocked"}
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
                          setDriverActive(d.isActive);
                        }}
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        className="btn-sm btn-danger"
                        onClick={async () => {
                          setBusy(true);
                          try {
                            setDrivers(await deleteAdminDriver(d.id));
                            if (driverEditId === d.id) resetDriverForm();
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
      </div>
    </div>
  );
}
