import { useEffect, useMemo, useState } from "react";
import {
  CircleMarker,
  MapContainer,
  Polyline,
  TileLayer,
  Tooltip,
  useMap,
  useMapEvents,
} from "react-leaflet";
import type { LiveBus, Route, Stop } from "../../types";
import { getLiveBuses, getRoutes, subscribeToLiveBuses } from "../../services/api";
import BusMarker from "../../components/BusMarker";
import BusDetailsSheet from "../../components/BusDetailsSheet";
import StopEtaSheet from "../../components/StopEtaSheet";
import MapPanControls from "../../components/MapPanControls";
import { getManitZoom, MANIT_CENTER } from "../../utils/geo";
import { timeAgo } from "../../utils/time";

const STALE_AFTER_MS = 60_000;

interface LiveMapPageProps {
  onNavigate?: (route: "driver-login" | "admin-login") => void;
}

/** Closes the bus sheet when the user taps empty map. */
function MapClickCloser({ onClick }: { onClick: () => void }) {
  useMapEvents({ click: onClick });
  return null;
}

/** Moves the map to the requested coordinates when focusTarget changes. */
function MapFocusController({
  focusTarget,
}: {
  focusTarget: { lat: number; lng: number; zoom?: number; seq: number } | null;
}) {
  const map = useMap();

  useEffect(() => {
    if (!focusTarget) return;
    const zoom = focusTarget.zoom ?? Math.max(map.getZoom(), 15);
    map.flyTo([focusTarget.lat, focusTarget.lng], zoom, { duration: 0.6 });
  }, [map, focusTarget]);

  return null;
}

export default function LiveMapPage({ onNavigate }: LiveMapPageProps) {
  const [routes, setRoutes] = useState<Route[]>([]);
  const [buses, setBuses] = useState<LiveBus[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [selectedStop, setSelectedStop] = useState<Stop | null>(null);
  const [focusTarget, setFocusTarget] = useState<{
    lat: number;
    lng: number;
    zoom?: number;
    seq: number;
  } | null>(null);
  const [listOpen, setListOpen] = useState(false);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [connState, setConnState] = useState<"connected" | "reconnecting">("connected");
  const [now, setNow] = useState(() => Date.now());

  // 1. First load: routes + active bus positions.
  // 2. Then listen for live Socket.IO updates.
  useEffect(() => {
    let stop: (() => void) | undefined;
    let cancelled = false;

    Promise.all([getRoutes(), getLiveBuses()])
      .then(([r, b]) => {
        if (cancelled) return;
        setRoutes(r);
        setBuses(b);
        setStatus("ready");
        stop = subscribeToLiveBuses({
          onUpdate: setBuses,
          onConnectionChange: setConnState,
        });
      })
      .catch(() => !cancelled && setStatus("error"));

    return () => {
      cancelled = true;
      stop?.();
    };
  }, []);

  // Tick every second so "x s ago" and "not live" status stay accurate.
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  const routeById = useMemo(() => new Map(routes.map((r) => [r.id, r])), [routes]);
  const selectedBus = buses.find((b) => b.busId === selectedId);
  const initialZoom = getManitZoom();

  function handleCenterCampus() {
    setFocusTarget((prev) => ({
      lat: MANIT_CENTER[0],
      lng: MANIT_CENTER[1],
      zoom: getManitZoom(),
      seq: (prev?.seq ?? 0) + 1,
    }));
  }

  function handleSelectFromList(bus: LiveBus) {
    setSelectedStop(null);
    setSelectedId(bus.busId);
    setFocusTarget((prev) => ({
      lat: bus.lat,
      lng: bus.lng,
      seq: (prev?.seq ?? 0) + 1,
    }));
    if (window.innerWidth < 640) {
      setListOpen(false);
    }
  }

  return (
    <div className="page">
      <MapContainer
        center={MANIT_CENTER}
        zoom={initialZoom}
        className="map"
        zoomControl={false}
        dragging={true}
        touchZoom={true}
        scrollWheelZoom={true}
        keyboard={true}
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          maxZoom={19}
        />
        <MapClickCloser
          onClick={() => {
            setSelectedId(null);
            setSelectedStop(null);
          }}
        />
        <MapFocusController focusTarget={focusTarget} />
        <MapPanControls />

        {routes.map((route) => (
          <Polyline
            key={`line-${route.id}`}
            positions={[...route.stops, route.stops[0]].map((s) => [s.lat, s.lng] as [number, number])}
            pathOptions={{ color: route.color, weight: 5, opacity: 0.7 }}
          />
        ))}

        {routes.flatMap((route) =>
          route.stops.map((stop) => (
            <CircleMarker
              key={`stop-${route.id}-${stop.id}`}
              center={[stop.lat, stop.lng]}
              radius={7}
              pathOptions={{ color: route.color, weight: 3, fillColor: "#fff", fillOpacity: 1 }}
              eventHandlers={{
                click: () => {
                  setSelectedId(null);
                  setSelectedStop(stop);
                },
              }}
            >
              <Tooltip direction="top" offset={[0, -6]}>
                {stop.name}
              </Tooltip>
            </CircleMarker>
          )),
        )}

        {buses.map((bus) => {
          const isStale = now - new Date(bus.updatedAt).getTime() > STALE_AFTER_MS;
          return (
            <BusMarker
              key={bus.busId}
              bus={bus}
              color={routeById.get(bus.routeId)?.color ?? "#64748b"}
              selected={bus.busId === selectedId}
              stale={isStale}
              onSelect={(id) => {
                setSelectedStop(null);
                setSelectedId(id);
              }}
            />
          );
        })}
      </MapContainer>

      {/* Top bar */}
      <header className="topbar">
        <div className="topbar-row">
          <div className="title">
            <h1>MANIT Bus Tracker</h1>
          </div>
          <div className="staff-links">
            <a
              href="/driver/login"
              className="staff-link"
              onClick={(e) => {
                if (onNavigate) {
                  e.preventDefault();
                  onNavigate("driver-login");
                }
              }}
            >
              Driver login
            </a>
            <a
              href="/admin/login"
              className="staff-link"
              onClick={(e) => {
                if (onNavigate) {
                  e.preventDefault();
                  onNavigate("admin-login");
                }
              }}
            >
              Admin login
            </a>
          </div>
        </div>
        {status === "ready" && (
          <div className="topbar-row">
            <ul className="legend" aria-label="Routes">
              {routes.map((r) => (
                <li key={r.id}>
                  <span className="dot" style={{ background: r.color }} />
                  {r.code} · {buses.filter((b) => b.routeId === r.id).length} live
                </li>
              ))}
            </ul>
            <div className="topbar-actions">
              <button
                type="button"
                className="live-buses-toggle"
                onClick={handleCenterCampus}
              >
                MANIT Campus
              </button>
              <button
                type="button"
                className="live-buses-toggle"
                aria-expanded={listOpen}
                onClick={() => setListOpen((v) => !v)}
              >
                Live buses ({buses.length}) {listOpen ? "▲" : "▼"}
              </button>
            </div>
          </div>
        )}

        {status === "ready" && listOpen && (
          <div className="live-buses-drawer" role="region" aria-label="Live buses list">
            {buses.length === 0 ? (
              <p className="live-buses-empty">No active buses right now.</p>
            ) : (
              <ul className="live-buses-list">
                {buses.map((bus) => {
                  const route = routeById.get(bus.routeId);
                  const isStale = now - new Date(bus.updatedAt).getTime() > STALE_AFTER_MS;
                  return (
                    <li key={bus.busId}>
                      <button
                        type="button"
                        className={`live-bus-item${bus.busId === selectedId ? " is-selected" : ""}`}
                        onClick={() => handleSelectFromList(bus)}
                      >
                        <span className="live-bus-main">
                          <span
                            className="dot"
                            style={{ background: isStale ? "#64748b" : (route?.color ?? "#64748b") }}
                          />
                          <strong>{bus.busNumber}</strong>
                          <span className="muted">
                            {route ? `${route.code} · ${route.name}` : "Route"}
                          </span>
                        </span>
                        <span className="live-bus-time">
                          {isStale ? "Not live · " : ""}
                          {timeAgo(bus.updatedAt, now)}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        )}
      </header>

      {status === "loading" && <div className="toast">Loading buses…</div>}
      {status === "error" && (
        <div className="toast error">
          Server is offline or unreachable. Start the server and refresh.
        </div>
      )}
      {status === "ready" && connState === "reconnecting" && (
        <div className="toast error">Connection lost. Reconnecting…</div>
      )}
      {status === "ready" && connState === "connected" && buses.length === 0 && (
        <div className="toast">No active trips right now.</div>
      )}

      {selectedBus && (
        <BusDetailsSheet
          bus={selectedBus}
          route={routeById.get(selectedBus.routeId)}
          now={now}
          onClose={() => setSelectedId(null)}
        />
      )}

      {selectedStop && (
        <StopEtaSheet
          stop={selectedStop}
          routes={routes}
          buses={buses}
          now={now}
          onClose={() => setSelectedStop(null)}
        />
      )}
    </div>
  );
}
