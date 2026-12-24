import { useEffect, useMemo, useState } from "react";
import type { BusTiming, Route } from "../../types";
import { getRoutes, getTimings } from "../../services/api";
import {
  formatDepartureTime,
  getIndiaMinutesNow,
  indiaClockNow,
  parseTimeMinutes,
} from "../../utils/time";

export default function BusTimingsPage() {
  const [routes, setRoutes] = useState<Route[]>([]);
  const [timings, setTimings] = useState<BusTiming[]>([]);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    let cancelled = false;

    Promise.all([getRoutes(), getTimings()])
      .then(([r, t]) => {
        if (cancelled) return;
        setRoutes(r);
        setTimings(t);
        setStatus("ready");
      })
      .catch(() => {
        if (!cancelled) setStatus("error");
      });

    return () => {
      cancelled = true;
    };
  }, []);

  // Refresh India time every 15 s so the highlighted next departure stays accurate.
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 15_000);
    return () => clearInterval(timer);
  }, []);

  const currentIstMinutes = getIndiaMinutesNow(now);

  const routeSchedules = useMemo(() => {
    return routes.map((route) => {
      const items = timings
        .filter((t) => t.routeId === route.id)
        .sort((a, b) => parseTimeMinutes(a.departureTime) - parseTimeMinutes(b.departureTime));

      const nextTiming = items.find(
        (t) => parseTimeMinutes(t.departureTime) >= currentIstMinutes,
      );

      return {
        route,
        items,
        nextId: nextTiming?.id ?? null,
      };
    });
  }, [routes, timings, currentIstMinutes]);

  const anyRemainingToday = routeSchedules.some((s) => s.nextId !== null);

  return (
    <div className="timings-page">
      <div className="timings-container">
        <header className="timings-header">
          <div className="title">
            <h1>Bus Timings</h1>
            <span className="chip">Sample data</span>
          </div>
          <p className="timings-subtitle">
            Sample departure times in India time (IST · {indiaClockNow(now)}).
          </p>
        </header>

        {status === "loading" && <p className="routes-status">Loading timings…</p>}
        {status === "error" && (
          <p className="routes-status error">
            Server is offline or unreachable. Start the server and refresh.
          </p>
        )}

        {status === "ready" && (
          <>
            {!anyRemainingToday && (
              <div className="timings-empty-banner" role="status">
                No more buses today. Check back tomorrow morning for the first departure.
              </div>
            )}

            <div className="timings-grid">
              {routeSchedules.map(({ route, items, nextId }) => (
                <section
                  key={route.id}
                  className="timing-card"
                  style={{ "--route-color": route.color } as React.CSSProperties}
                  aria-label={`${route.code} ${route.name} timings`}
                >
                  <div className="timing-card-head">
                    <span className="route-badge">
                      <span className="dot" style={{ background: route.color }} />
                      {route.code}
                    </span>
                    <h2 className="timing-route-name">{route.name}</h2>
                  </div>

                  {nextId === null && (
                    <p className="timing-none-today">No more buses today for this route.</p>
                  )}

                  <ul className="timing-list">
                    {items.map((item) => {
                      const isNext = item.id === nextId;
                      const isPast = parseTimeMinutes(item.departureTime) < currentIstMinutes;

                      return (
                        <li
                          key={item.id}
                          className={`timing-row${isNext ? " is-next" : ""}${isPast ? " is-past" : ""}`}
                        >
                          <div className="timing-time-wrap">
                            <span className="timing-time">
                              {formatDepartureTime(item.departureTime)}
                            </span>
                            {isNext && <span className="next-pill">Next</span>}
                          </div>
                          <div className="timing-meta">
                            <span>From {item.fromStopName}</span>
                            {item.note && <span className="timing-note"> · {item.note}</span>}
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                </section>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
