import { useEffect, useMemo, useState } from "react";
import { CircleMarker, MapContainer, Polyline, TileLayer, Tooltip, useMapEvents } from "react-leaflet";
import type { LiveBus, Route } from "../../types";
import { getLiveBuses, getRoutes, subscribeToLiveBuses } from "../../services/api";
import BusMarker from "../../components/BusMarker";
import BusDetailsSheet from "../../components/BusDetailsSheet";

// MANIT Bhopal (approx. campus centre)
const MANIT_CENTER: [number, number] = [23.213, 77.4065];

/** Closes the bus sheet when the user taps empty map. */
function MapClickCloser({ onClick }: { onClick: () => void }) {
  useMapEvents({ click: onClick });
  return null;
}

export default function LiveMapPage() {
  const [routes, setRoutes] = useState<Route[]>([]);
  const [buses, setBuses] = useState<LiveBus[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [now, setNow] = useState(() => Date.now());

  // 1. First load: routes + current bus positions.
  // 2. Then listen for live updates.
  useEffect(() => {
    let stop: (() => void) | undefined;
    let cancelled = false;

    Promise.all([getRoutes(), getLiveBuses()])
      .then(([r, b]) => {
        if (cancelled) return;
        setRoutes(r);
        setBuses(b);
        setStatus("ready");
        stop = subscribeToLiveBuses(setBuses);
      })
      .catch(() => !cancelled && setStatus("error"));

    return () => {
      cancelled = true;
      stop?.();
    };
  }, []);

  // Tick every second so "x s ago" stays correct.
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  const routeById = useMemo(() => new Map(routes.map((r) => [r.id, r])), [routes]);
  const selectedBus = buses.find((b) => b.busId === selectedId);
  const initialZoom = window.innerWidth < 640 ? 14 : 15;

  return (
    <div className="page">
      <MapContainer center={MANIT_CENTER} zoom={initialZoom} className="map" zoomControl={false}>
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          maxZoom={19}
        />
        <MapClickCloser onClick={() => setSelectedId(null)} />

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
              radius={6}
              pathOptions={{ color: route.color, weight: 3, fillColor: "#fff", fillOpacity: 1 }}
            >
              <Tooltip direction="top" offset={[0, -6]}>
                {stop.name}
              </Tooltip>
            </CircleMarker>
          )),
        )}

        {buses.map((bus) => (
          <BusMarker
            key={bus.busId}
            bus={bus}
            color={routeById.get(bus.routeId)?.color ?? "#64748b"}
            selected={bus.busId === selectedId}
            onSelect={setSelectedId}
          />
        ))}
      </MapContainer>

      {/* Top bar */}
      <header className="topbar">
        <div className="title">
          <h1>MANIT Bus Tracker</h1>
          <span className="chip">Sample data</span>
        </div>
        {status === "ready" && (
          <ul className="legend" aria-label="Routes">
            {routes.map((r) => (
              <li key={r.id}>
                <span className="dot" style={{ background: r.color }} />
                {r.code} · {buses.filter((b) => b.routeId === r.id).length} live
              </li>
            ))}
          </ul>
        )}
      </header>

      {status === "loading" && <div className="toast">Loading buses…</div>}
      {status === "error" && (
        <div className="toast error">
          Server is offline or unreachable. Start the server and refresh.
        </div>
      )}

      {selectedBus && (
        <BusDetailsSheet
          bus={selectedBus}
          route={routeById.get(selectedBus.routeId)}
          now={now}
          onClose={() => setSelectedId(null)}
        />
      )}
    </div>
  );
}
