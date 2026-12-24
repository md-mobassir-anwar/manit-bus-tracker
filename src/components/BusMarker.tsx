import { useMemo } from "react";
import L from "leaflet";
import { Marker } from "react-leaflet";
import type { LiveBus } from "../types";

interface Props {
  bus: LiveBus;
  color: string;
  selected: boolean;
  onSelect: (busId: number) => void;
}

/** A bus on the map: coloured pill with the bus number and a direction arrow. */
export default function BusMarker({ bus, color, selected, onSelect }: Props) {
  const icon = useMemo(
    () =>
      L.divIcon({
        className: "bus-marker",
        iconSize: [0, 0], // size comes from CSS
        html: `
          <div class="bus-pin ${selected ? "is-selected" : ""}" style="--route:${color}">
            <span class="bus-arrow" style="transform: rotate(${bus.heading}deg)">▲</span>
            <span class="bus-label">${bus.busNumber.replace("MANIT-", "")}</span>
          </div>`,
      }),
    [color, selected, bus.heading, bus.busNumber],
  );

  return (
    <Marker
      position={[bus.lat, bus.lng]}
      icon={icon}
      zIndexOffset={selected ? 1000 : 500}
      title={`Bus ${bus.busNumber}`}
      alt={`Bus ${bus.busNumber}`}
      eventHandlers={{ click: () => onSelect(bus.busId) }}
    />
  );
}
