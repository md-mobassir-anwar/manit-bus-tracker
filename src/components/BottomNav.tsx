export type PublicPage = "live" | "routes" | "timings";

interface BottomNavProps {
  currentPage: PublicPage;
  onNavigate: (page: PublicPage) => void;
}

export default function BottomNav({ currentPage, onNavigate }: BottomNavProps) {
  return (
    <nav className="bottom-nav" aria-label="Main navigation">
      <button
        type="button"
        className={`bottom-nav-btn${currentPage === "live" ? " is-active" : ""}`}
        aria-current={currentPage === "live" ? "page" : undefined}
        onClick={() => onNavigate("live")}
      >
        <span className="bottom-nav-icon" aria-hidden="true">
          🚌
        </span>
        <span>Live Map</span>
      </button>

      <button
        type="button"
        className={`bottom-nav-btn${currentPage === "routes" ? " is-active" : ""}`}
        aria-current={currentPage === "routes" ? "page" : undefined}
        onClick={() => onNavigate("routes")}
      >
        <span className="bottom-nav-icon" aria-hidden="true">
          🗺️
        </span>
        <span>Routes &amp; Stops</span>
      </button>

      <button
        type="button"
        className={`bottom-nav-btn${currentPage === "timings" ? " is-active" : ""}`}
        aria-current={currentPage === "timings" ? "page" : undefined}
        onClick={() => onNavigate("timings")}
      >
        <span className="bottom-nav-icon" aria-hidden="true">
          🕒
        </span>
        <span>Timings</span>
      </button>
    </nav>
  );
}
