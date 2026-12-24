import { useMap } from "react-leaflet";
import { getManitZoom, MANIT_CENTER } from "../utils/geo";

/** Floating map button that smoothly centers and zooms on MANIT Bhopal. */
export default function CampusCenterButton() {
  const map = useMap();

  return (
    <button
      type="button"
      className="campus-map-btn"
      onClick={(e) => {
        e.stopPropagation();
        map.flyTo(MANIT_CENTER, getManitZoom(), { duration: 0.6 });
      }}
    >
      MANIT Campus
    </button>
  );
}
