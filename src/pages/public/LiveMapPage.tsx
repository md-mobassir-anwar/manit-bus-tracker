import { useEffect, useMemo, useRef, useState } from "react";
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
import UserLocationMarker from "../../components/UserLocationMarker";
import { useUserLocation } from "../../hooks/useUserLocation";
import { useNearbyBusAlerts } from "../../hooks/useNearbyBusAlerts";
import { getManitZoom, MANIT_CENTER } from "../../utils/geo";
import { TILE_ATTRIBUTION, TILE_URL } from "../../utils/mapTiles";
import { ALERT_RADII_KM, formatDistanceKm } from "../../utils/nearbyAlerts";
import { detectPanelSwipe } from "../../utils/panelGesture";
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

/** Updates Leaflet map size after the mobile control panel finishes collapsing/expanding. */
function MapResizeSync({ collapsed }: { collapsed: boolean }) {
  const map = useMap();

  useEffect(() => {
    const timer = setTimeout(() => map.invalidateSize(), 270);
    return () => clearTimeout(timer);
  }, [map, collapsed]);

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
  const [alertsOpen, setAlertsOpen] = useState(false);
  const [panelCollapsed, setPanelCollapsed] = useState(false);
  const swipeStartRef = useRef<{ x: number; y: number } | null>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [connState, setConnState] = useState<"connected" | "reconnecting">("connected");
  const [now, setNow] = useState(() => Date.now());

  const userLoc = useUserLocation();
  const nearbyAlerts = useNearbyBusAlerts({
    userLocation: userLoc.location,
    buses,
    now,
  });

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

  function handleCenterUser() {
    if (!userLoc.location) return;
    setFocusTarget((prev) => ({
      lat: userLoc.location!.lat,
      lng: userLoc.location!.lng,
      zoom: 16,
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
          attribution={TILE_ATTRIBUTION}
          url={TILE_URL}
          maxZoom={19}
        />
        <MapClickCloser
          onClick={() => {
            setSelectedId(null);
            setSelectedStop(null);
          }}
        />
        <MapFocusController focusTarget={focusTarget} />
        <MapResizeSync collapsed={panelCollapsed} />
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

        {userLoc.location && <UserLocationMarker location={userLoc.location} />}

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
      <header
        className={`topbar${panelCollapsed ? " is-collapsed" : ""}`}
        onPointerDown={(e) => {
          e.stopPropagation();
          if (window.innerWidth >= 640) return;
          swipeStartRef.current = { x: e.clientX, y: e.clientY };
        }}
        onPointerMove={(e) => {
          e.stopPropagation();
          if (!swipeStartRef.current || window.innerWidth >= 640) return;
          const outcome = detectPanelSwipe(
            e.clientX - swipeStartRef.current.x,
            e.clientY - swipeStartRef.current.y,
          );
          if (outcome === "collapse") {
            setPanelCollapsed(true);
            swipeStartRef.current = null;
          } else if (outcome === "expand") {
            setPanelCollapsed(false);
            swipeStartRef.current = null;
          }
        }}
        onPointerUp={(e) => {
          e.stopPropagation();
          swipeStartRef.current = null;
        }}
        onPointerCancel={() => {
          swipeStartRef.current = null;
        }}
        onTouchStart={(e) => e.stopPropagation()}
        onTouchMove={(e) => e.stopPropagation()}
      >
        <div className="topbar-row topbar-header-row">
          <div className="title">
            <h1>MANIT Bus Tracker</h1>
          </div>
          <div className="topbar-right-group">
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
            <button
              type="button"
              className="topbar-collapse-btn"
              aria-expanded={!panelCollapsed}
              aria-controls="live-map-controls"
              aria-label={panelCollapsed ? "Expand map controls" : "Collapse map controls"}
              onClick={() => setPanelCollapsed((c) => !c)}
            >
              {panelCollapsed ? "▼" : "▲"}
            </button>
          </div>
        </div>

        <div id="live-map-controls" className="topbar-collapsible">
          <div className="topbar-collapsible-inner">
            {status === "ready" && (
              <div className="topbar-row">
                <ul className="legend" aria-label="Routes">
                  {routes.map((r) => (
                    <li key={r.id}>
                      <span className="dot" style={{ background: r.color }} />
                      {r.code} · {buses.filter((b) => b.routeId === r.id).length} live
                    </li>
                  ))}
                  {userLoc.location && (
                    <li>
                      <span className="dot user-dot" />
                      You
                    </li>
                  )}
                </ul>
                <div className="topbar-actions">
                  <button
                    type="button"
                    className="live-buses-toggle"
                    onClick={handleCenterCampus}
                  >
                    MANIT Campus
                  </button>
                  {!userLoc.tracking ? (
                    <button
                      type="button"
                      className="live-buses-toggle"
                      onClick={userLoc.startTracking}
                    >
                      Enable My Location
                    </button>
                  ) : (
                    <>
                      <button
                        type="button"
                        className="live-buses-toggle"
                        disabled={!userLoc.location}
                        onClick={handleCenterUser}
                      >
                        Center on My Location
                      </button>
                      <button
                        type="button"
                        className="live-buses-toggle is-danger-pill"
                        onClick={userLoc.stopTracking}
                      >
                        Stop Location Sharing
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    className={`live-buses-toggle${nearbyAlerts.enabled ? " is-active-pill" : ""}`}
                    aria-expanded={alertsOpen}
                    onClick={() => {
                      setListOpen(false);
                      setAlertsOpen((v) => !v);
                    }}
                  >
                    Alerts: {nearbyAlerts.enabled ? `${nearbyAlerts.radiusKm} km` : "Off"} {alertsOpen ? "▲" : "▼"}
                  </button>
                  <button
                    type="button"
                    className="live-buses-toggle"
                    aria-expanded={listOpen}
                    onClick={() => {
                      setAlertsOpen(false);
                      setListOpen((v) => !v);
                    }}
                  >
                    Live buses ({buses.length}) {listOpen ? "▲" : "▼"}
                  </button>
                </div>
              </div>
            )}

            {userLoc.error && (
              <p className="location-error" role="alert">
                {userLoc.error}
              </p>
            )}

            {status === "ready" && alertsOpen && (
              <section className="alerts-drawer" aria-label="Nearby Bus Notifications">
                <div className="alerts-head">
                  <strong>Nearby Bus Notifications</strong>
                  <button
                    type="button"
                    className={`alerts-toggle-btn${nearbyAlerts.enabled ? " is-on" : ""}`}
                    aria-pressed={nearbyAlerts.enabled}
                    onClick={() => {
                      if (nearbyAlerts.enabled) {
                        nearbyAlerts.disableAlerts();
                      } else {
                        void nearbyAlerts.enableAlerts();
                      }
                    }}
                  >
                    {nearbyAlerts.enabled ? "Enabled" : "Disabled"}
                  </button>
                </div>

                <div className="alerts-radii" role="group" aria-label="Alert distance">
                  {ALERT_RADII_KM.map((r) => (
                    <button
                      key={r}
                      type="button"
                      className={`radius-chip${nearbyAlerts.radiusKm === r ? " is-selected" : ""}`}
                      aria-pressed={nearbyAlerts.radiusKm === r}
                      onClick={() => nearbyAlerts.setRadiusKm(r)}
                    >
                      {r} km
                    </button>
                  ))}
                </div>

                {!userLoc.tracking && (
                  <p className="alerts-hint">
                    Enable My Location to measure distance and receive nearby bus alerts.
                  </p>
                )}
                {nearbyAlerts.notice && (
                  <p className="location-error" role="alert">
                    {nearbyAlerts.notice}
                  </p>
                )}
              </section>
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
                      const distKm = nearbyAlerts.distancesByBusId.get(bus.busId);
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
                              {distKm != null ? `${formatDistanceKm(distKm)} · ` : ""}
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

            <button
              type="button"
              className="topbar-swipe-handle"
              aria-expanded={!panelCollapsed}
              aria-controls="live-map-controls"
              aria-label="Swipe up or tap to collapse controls"
              onClick={() => setPanelCollapsed(true)}
            >
              <span className="topbar-swipe-bar" aria-hidden="true" />
            </button>
          </div>
        </div>
      </header>

      {nearbyAlerts.alertToast && (
        <div className="toast alert-toast" role="status">
          🚌 {nearbyAlerts.alertToast}
        </div>
      )}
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
          distanceKm={nearbyAlerts.distancesByBusId.get(selectedBus.busId) ?? null}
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
