import { useEffect } from "react";
import { useMap } from "react-leaflet";

const PAN_STEP_PX = 120;

/**
 * Ensures Leaflet dragging & keyboard panning work reliably,
 * adds global arrow-key panning, and renders compact Up/Down/Left/Right buttons.
 */
export default function MapPanControls() {
  const map = useMap();

  useEffect(() => {
    map.dragging.enable();
    map.keyboard.enable();
    const timer = setTimeout(() => map.invalidateSize(), 100);

    const onKeyDown = (e: KeyboardEvent) => {
      const active = document.activeElement;
      if (
        active instanceof HTMLInputElement ||
        active instanceof HTMLTextAreaElement ||
        active instanceof HTMLSelectElement
      ) {
        return;
      }
      // If the map container itself has focus, Leaflet's built-in keyboard handler handles it.
      if (active === map.getContainer()) return;

      if (e.key === "ArrowLeft") {
        e.preventDefault();
        map.panBy([-PAN_STEP_PX, 0], { animate: true });
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        map.panBy([PAN_STEP_PX, 0], { animate: true });
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        map.panBy([0, -PAN_STEP_PX], { animate: true });
      } else if (e.key === "ArrowDown") {
        e.preventDefault();
        map.panBy([0, PAN_STEP_PX], { animate: true });
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [map]);

  const pan = (dx: number, dy: number, e: React.MouseEvent) => {
    e.stopPropagation();
    map.panBy([dx, dy], { animate: true });
  };

  return (
    <div
      className="map-pan-pad"
      role="group"
      aria-label="Move map"
      onMouseDown={(e) => e.stopPropagation()}
      onTouchStart={(e) => e.stopPropagation()}
    >
      <button
        type="button"
        className="pan-btn pan-up"
        aria-label="Move map up"
        onClick={(e) => pan(0, -PAN_STEP_PX, e)}
      >
        ▲
      </button>
      <div className="pan-mid-row">
        <button
          type="button"
          className="pan-btn"
          aria-label="Move map left"
          onClick={(e) => pan(-PAN_STEP_PX, 0, e)}
        >
          ◀
        </button>
        <button
          type="button"
          className="pan-btn"
          aria-label="Move map right"
          onClick={(e) => pan(PAN_STEP_PX, 0, e)}
        >
          ▶
        </button>
      </div>
      <button
        type="button"
        className="pan-btn pan-down"
        aria-label="Move map down"
        onClick={(e) => pan(0, PAN_STEP_PX, e)}
      >
        ▼
      </button>
    </div>
  );
}
