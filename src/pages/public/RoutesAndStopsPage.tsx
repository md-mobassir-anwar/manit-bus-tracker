import { useEffect, useState } from "react";
import { CircleMarker, MapContainer, Polyline, TileLayer, Tooltip, useMap } from "react-leaflet";
import L from "leaflet";
import type { LiveBus, Route, Stop } from "../../types";
import { getLiveBuses, getRoutes, subscribeToLiveBuses } from "../../services/api";
import CampusCenterButton from "../../components/CampusCenterButton";
import MapPanControls from "../../components/MapPanControls";
import StopEtaSheet from "../../components/StopEtaSheet";
import { getManitZoom, MANIT_CENTER } from "../../utils/geo";

/** Fits the map view to the currently selected route's stops. */
function FitRouteBounds({ route }: { route: Route | undefined }) {
  const map = useMap();

  useEffect(() => {
    if (!route || route.stops.length === 0) return;
    const bounds = L.latLngBounds(route.stops.map((s) => [s.lat, s.lng] as [number, number]));
    map.fitBounds(bounds, { padding: [36, 36], maxZoom: 16 });
  }, [map, route]);

  return null;
}

export default function RoutesAndStopsPage() {
  const [routes, setRoutes] = useState<Route[]>([]);
  const [buses, setBuses] = useState<LiveBus[]>([]);
  const [selectedRouteId, setSelectedRouteId] = useState<number | null>(null);
  const [selectedStop, setSelectedStop] = useState<Stop | null>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    let stop: (() => void) | undefined;
    let cancelled = false;

    Promise.all([getRoutes(), getLiveBuses()])
      .then(([data, live]) => {
        if (cancelled) return;
        setRoutes(data);
        setBuses(live);
        setSelectedRouteId(data[0]?.id ?? null);
        setStatus("ready");
        stop = subscribeToLiveBuses({ onUpdate: setBuses });
      })
      .catch(() => {
        if (!cancelled) setStatus("error");
      });

    return () => {
      cancelled = true;
      stop?.();
    };
  }, []);

  useEffect(() => {
    if (!selectedStop) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [selectedStop]);

  const selectedRoute = routes.find((r) => r.id === selectedRouteId) ?? routes[0];
  const initialZoom = getManitZoom();

  return (
    <div className="routes-page">
      <div className="routes-map-wrap">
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
          <FitRouteBounds route={selectedRoute} />
          <CampusCenterButton />
          <MapPanControls />

          {selectedRoute && selectedRoute.stops.length > 0 && (
            <>
              <Polyline
                positions={[...selectedRoute.stops, selectedRoute.stops[0]].map(
                  (s) => [s.lat, s.lng] as [number, number],
                )}
                pathOptions={{ color: selectedRoute.color, weight: 5, opacity: 0.85 }}
              />
              {selectedRoute.stops.map((stop, idx) => (
                <CircleMarker
                  key={`route-${selectedRoute.id}-stop-${stop.id}`}
                  center={[stop.lat, stop.lng]}
                  radius={7}
                  pathOptions={{
                    color: selectedRoute.color,
                    weight: 3,
                    fillColor: "#fff",
                    fillOpacity: 1,
                  }}
                  eventHandlers={{
                    click: () => setSelectedStop(stop),
                  }}
                >
                  <Tooltip direction="top" offset={[0, -6]}>
                    {idx + 1}. {stop.name}
                  </Tooltip>
                </CircleMarker>
              ))}
            </>
          )}
        </MapContainer>
      </div>

      <section className="routes-panel" aria-label="Routes and stops">
        <header className="routes-header">
          <div className="title">
            <h1>Routes &amp; Stops</h1>
            <span className="chip">Sample data</span>
          </div>
          <p className="routes-subtitle">
            Tap a route to view its path, or tap any stop for estimated bus arrival.
          </p>
        </header>

        {status === "loading" && <p className="routes-status">Loading routes…</p>}
        {status === "error" && (
          <p className="routes-status error">
            Server is offline or unreachable. Start the server and refresh.
          </p>
        )}

        {status === "ready" && (
          <div className="routes-list" role="list">
            {routes.map((route) => {
              const isSelected = route.id === selectedRoute?.id;
              return (
                <div
                  key={route.id}
                  role="listitem"
                  className={`route-card${isSelected ? " is-selected" : ""}`}
                  style={{ "--route-color": route.color } as React.CSSProperties}
                >
                  <button
                    type="button"
                    className="route-card-btn"
                    aria-pressed={isSelected}
                    onClick={() => setSelectedRouteId(route.id)}
                  >
                    <div className="route-card-head">
                      <span className="route-badge">
                        <span className="dot" style={{ background: route.color }} />
                        {route.code}
                      </span>
                      <span className="route-name">{route.name}</span>
                      <span className="route-count">{route.stops.length} stops</span>
                    </div>
                  </button>

                  <ol className="stop-list">
                    {route.stops.map((stop, idx) => (
                      <li key={`${route.id}-${stop.id}`}>
                        <button
                          type="button"
                          className="stop-item-btn"
                          onClick={() => {
                            setSelectedRouteId(route.id);
                            setSelectedStop(stop);
                          }}
                        >
                          <span className="stop-num">{idx + 1}</span>
                          <span className="stop-name">{stop.name}</span>
                          <span className="stop-eta-hint">ETA ›</span>
                        </button>
                      </li>
                    ))}
                  </ol>
                </div>
              );
            })}
          </div>
        )}
      </section>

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
