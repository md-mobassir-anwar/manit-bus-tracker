/**
 * Map tile configuration using the official OpenStreetMap standard tile server.
 *
 * Usage policy compliance (https://operations.osmfoundation.org/policies/tiles/):
 * - Preserves visible OpenStreetMap attribution.
 * - Requires a valid browser Referer header (server sets Referrer-Policy: strict-origin-when-cross-origin).
 * - No bulk tile downloads, no prefetching, and respects tile caching headers.
 * - Override via VITE_TILE_URL and VITE_TILE_ATTRIBUTION in .env if needed.
 */
export const TILE_URL =
  import.meta.env.VITE_TILE_URL ||
  "https://tile.openstreetmap.org/{z}/{x}/{y}.png";

export const TILE_ATTRIBUTION =
  import.meta.env.VITE_TILE_ATTRIBUTION ||
  '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';
