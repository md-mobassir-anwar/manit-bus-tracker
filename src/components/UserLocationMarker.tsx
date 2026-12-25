import { Circle, CircleMarker, Tooltip } from "react-leaflet";
import type { UserLocation } from "../hooks/useUserLocation";

interface UserLocationMarkerProps {
  location: UserLocation;
}

/** Distinct blue marker + accuracy circle for the student's live location. */
export default function UserLocationMarker({ location }: UserLocationMarkerProps) {
  return (
    <>
      <Circle
        center={[location.lat, location.lng]}
        radius={location.accuracyM}
        pathOptions={{
          color: "#2563eb",
          weight: 1,
          fillColor: "#3b82f6",
          fillOpacity: 0.14,
        }}
      />
      <CircleMarker
        center={[location.lat, location.lng]}
        radius={8}
        pathOptions={{
          color: "#ffffff",
          weight: 3,
          fillColor: "#2563eb",
          fillOpacity: 1,
        }}
      >
        <Tooltip direction="top" offset={[0, -8]}>
          You (within {location.accuracyM} m)
        </Tooltip>
      </CircleMarker>
    </>
  );
}
