import { useMemo } from "react";
import L from "leaflet";
import { Marker } from "react-leaflet";
import type { LiveBus } from "../types";

interface Props {
  bus: LiveBus;
  color: string;
  selected: boolean;
  stale?: boolean;
  onSelect: (busId: number) => void;
}

/** A bus on the map: coloured pill with the bus number and a direction arrow. */
export default function BusMarker({ bus, color, selected, stale = false, onSelect }: Props) {
  const pinColor = stale ? "#64748b" : color;
  const heading = bus.heading ?? 0;

  const icon = useMemo(
    () =>
      L.divIcon({
        className: "bus-marker",
        iconSize: [0, 0], // size comes from CSS
        html: `
          <div class="bus-pin ${selected ? "is-selected" : ""} ${stale ? "is-stale" : ""}" style="--route:${pinColor}">
            <span class="bus-arrow" style="transform: rotate(${heading}deg)">▲</span>
            <span class="bus-label">${bus.busNumber.replace("MANIT-", "")}</span>
          </div>`,
      }),
    [pinColor, selected, stale, heading, bus.busNumber],
  );

  return (
    <Marker
      position={[bus.lat, bus.lng]}
      icon={icon}
      zIndexOffset={selected ? 1000 : 500}
      title={`Bus ${bus.busNumber}${stale ? " (not live)" : ""}`}
      alt={`Bus ${bus.busNumber}`}
      eventHandlers={{ click: () => onSelect(bus.busId) }}
    />
  );
}
