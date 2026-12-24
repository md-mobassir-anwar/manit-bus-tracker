import type { LiveBus, Route } from "../types";
import { clockTime, timeAgo } from "../utils/time";

interface Props {
  bus: LiveBus;
  route: Route | undefined;
  now: number;
  onClose: () => void;
}

/** Bottom sheet with public bus details. Never shows driver details. */
export default function BusDetailsSheet({ bus, route, now, onClose }: Props) {
  return (
    <section className="sheet" role="dialog" aria-label={`Bus ${bus.busNumber} details`}>
      <div className="sheet-handle" aria-hidden="true" />
      <header className="sheet-header">
        <h2>Bus {bus.busNumber}</h2>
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
