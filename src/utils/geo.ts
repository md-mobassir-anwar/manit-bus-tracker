// Small map helpers. No libraries needed.

const R = 6371000; // Earth radius in metres
const rad = (d: number) => (d * Math.PI) / 180;

/** Distance in metres between two points. */
export function distanceM(aLat: number, aLng: number, bLat: number, bLng: number): number {
  const dLat = rad(bLat - aLat);
  const dLng = rad(bLng - aLng);
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(rad(aLat)) * Math.cos(rad(bLat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

/** Compass direction from A to B, 0–359 degrees. */
export function bearingDeg(aLat: number, aLng: number, bLat: number, bLng: number): number {
  const y = Math.sin(rad(bLng - aLng)) * Math.cos(rad(bLat));
  const x =
    Math.cos(rad(aLat)) * Math.sin(rad(bLat)) -
    Math.sin(rad(aLat)) * Math.cos(rad(bLat)) * Math.cos(rad(bLng - aLng));
  return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
}

// MANIT Bhopal (approx. campus centre)
export const MANIT_CENTER: [number, number] = [23.213, 77.4065];

export function getManitZoom(): number {
  return window.innerWidth < 640 ? 14 : 15;
}
