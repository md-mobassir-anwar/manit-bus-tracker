import type { LiveBus, Route, Stop } from "../types";
import { calculateStopEta, type EtaResult } from "../utils/eta";
import { timeAgo } from "../utils/time";

interface StopEtaSheetProps {
  stop: Stop;
  routes: Route[];
  buses: LiveBus[];
  now: number;
  onClose: () => void;
}

interface BusEtaRow {
  bus: LiveBus;
  route: Route;
  eta: EtaResult;
}

function etaSortRank(eta: EtaResult): number {
  if (eta.status === "arriving") return 0;
  if (eta.status === "ok") return eta.minutes;
  return Number.MAX_SAFE_INTEGER;
}

/** Bottom sheet showing estimated bus arrival times for a tapped stop (no driver details). */
export default function StopEtaSheet({
  stop,
  routes,
  buses,
  now,
  onClose,
}: StopEtaSheetProps) {
  const servingRoutes = routes.filter((r) => r.stops.some((s) => s.id === stop.id));
  const routeById = new Map(servingRoutes.map((r) => [r.id, r]));

  const rows: BusEtaRow[] = buses
    .filter((b) => routeById.has(b.routeId))
    .map((bus) => {
      const route = routeById.get(bus.routeId)!;
      return {
        bus,
        route,
        eta: calculateStopEta(bus, route, stop.id, now),
      };
    })
    .sort((a, b) => etaSortRank(a.eta) - etaSortRank(b.eta));

  return (
    <section className="sheet" role="dialog" aria-label={`Arrivals at ${stop.name}`}>
      <div className="sheet-handle" aria-hidden="true" />
      <header className="sheet-header">
        <div className="title">
          <h2>{stop.name}</h2>
          <span className="chip">Estimated</span>
        </div>
        <button className="icon-btn" onClick={onClose} aria-label="Close stop arrivals">
          ✕
        </button>
      </header>

      <p className="eta-subtitle">
        {servingRoutes.length > 0
          ? `Routes: ${servingRoutes.map((r) => r.code).join(", ")}`
          : "No active routes at this stop"}
      </p>

      {rows.length === 0 ? (
        <p className="eta-empty">No active buses on this route right now.</p>
      ) : (
        <ul className="eta-list">
          {rows.map(({ bus, route, eta }) => (
            <li key={bus.busId} className="eta-row">
              <div className="eta-bus-info">
                <div className="eta-bus-top">
                  <span className="dot" style={{ background: route.color }} />
                  <strong>{bus.busNumber}</strong>
                  <span className="muted">{route.code}</span>
                </div>
                <span className="eta-updated">Updated {timeAgo(bus.updatedAt, now)}</span>
              </div>

              <div className="eta-badge-wrap">
                {eta.status === "arriving" && (
                  <span className="eta-pill is-arriving">Arriving</span>
                )}
                {eta.status === "ok" && (
                  <span className="eta-pill">Estimated · {eta.label}</span>
                )}
                {eta.status === "unavailable" && (
                  <span className="eta-pill is-unavailable">ETA unavailable</span>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
