import type { LiveBus, Route } from "../types";
import { formatDistanceKm } from "../utils/nearbyAlerts";
import { clockTime, timeAgo } from "../utils/time";

interface Props {
  bus: LiveBus;
  route: Route | undefined;
  distanceKm?: number | null;
  now: number;
  onClose: () => void;
}

/** Bottom sheet with public bus details. Never shows driver details. */
export default function BusDetailsSheet({ bus, route, distanceKm, now, onClose }: Props) {
  const isStale = now - new Date(bus.updatedAt).getTime() > 60_000;

  return (
    <section className="sheet" role="dialog" aria-label={`Bus ${bus.busNumber} details`}>
      <div className="sheet-handle" aria-hidden="true" />
      <header className="sheet-header">
        <div className="title">
          <h2>Bus {bus.busNumber}</h2>
          {isStale && <span className="not-live-pill">Not live</span>}
        </div>
        <button className="icon-btn" onClick={onClose} aria-label="Close bus details">
          ✕
        </button>
      </header>

      <dl className="details">
        <div>
          <dt>Route</dt>
          <dd>
            <span className="dot" style={{ background: route?.color ?? "#64748b" }} />
            {route ? `${route.code} · ${route.name}` : "Unknown route"}
          </dd>
        </div>
        <div>
          <dt>Next stop</dt>
          <dd>{bus.nextStopName}</dd>
        </div>
        {distanceKm != null && (
          <div>
            <dt>Distance from you</dt>
            <dd>{formatDistanceKm(distanceKm)} away</dd>
          </div>
        )}
        <div>
          <dt>Last updated</dt>
          <dd>
            {clockTime(bus.updatedAt)} <span className="muted">({timeAgo(bus.updatedAt, now)})</span>
          </dd>
        </div>
      </dl>
    </section>
  );
}
