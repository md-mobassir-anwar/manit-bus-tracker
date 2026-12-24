import { useEffect, useState } from "react";
import { CircleMarker, MapContainer, Polyline, TileLayer, Tooltip, useMap } from "react-leaflet";
import L from "leaflet";
import type { Route } from "../../types";
import { getRoutes } from "../../services/api";

// MANIT Bhopal (approx. campus centre)
const MANIT_CENTER: [number, number] = [23.213, 77.4065];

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
  const [selectedRouteId, setSelectedRouteId] = useState<number | null>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");

  useEffect(() => {
    let cancelled = false;

    getRoutes()
      .then((data) => {
        if (cancelled) return;
        setRoutes(data);
        setSelectedRouteId(data[0]?.id ?? null);
        setStatus("ready");
      })
      .catch(() => {
        if (!cancelled) setStatus("error");
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const selectedRoute = routes.find((r) => r.id === selectedRouteId) ?? routes[0];
  const initialZoom = window.innerWidth < 640 ? 14 : 15;

  return (
    <div className="routes-page">
      <div className="routes-map-wrap">
        <MapContainer center={MANIT_CENTER} zoom={initialZoom} className="map" zoomControl={false}>
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            maxZoom={19}
          />
          <FitRouteBounds route={selectedRoute} />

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
          <p className="routes-subtitle">Tap a route to view its path and stops on the map.</p>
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
                <button
                  key={route.id}
                  type="button"
                  role="listitem"
                  className={`route-card${isSelected ? " is-selected" : ""}`}
                  style={{ "--route-color": route.color } as React.CSSProperties}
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

                  <ol className="stop-list">
                    {route.stops.map((stop, idx) => (
                      <li key={`${route.id}-${stop.id}`} className="stop-item">
                        <span className="stop-num">{idx + 1}</span>
                        <span className="stop-name">{stop.name}</span>
                      </li>
                    ))}
                  </ol>
                </button>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
