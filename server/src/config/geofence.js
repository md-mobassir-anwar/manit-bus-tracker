// Bhopal area bounding box (approx.)
export const BHOPAL_BOX = { minLat: 23.0, maxLat: 23.5, minLng: 77.1, maxLng: 77.7 };

/**
 * Allows outside-Bhopal GPS coordinates only when ALLOW_OUTSIDE_BHOPAL is
 * strictly the string "true" (respected in both development and production).
 */
export function isOutsideBhopalAllowed(env = process.env) {
  return env.ALLOW_OUTSIDE_BHOPAL === "true";
}

/**
 * Validates GPS coordinates, optional Bhopal geofence, accuracy, and timestamp.
 */
export function validateGpsCoordinates(
  { lat, lng, accuracy = null, recordedMs = Date.now() },
  env = process.env,
  nowMs = Date.now(),
) {
  if (
    !Number.isFinite(lat) ||
    !Number.isFinite(lng) ||
    lat < -90 ||
    lat > 90 ||
    lng < -180 ||
    lng > 180
  ) {
    return { ok: false, error: "Invalid GPS coordinates." };
  }

  if (
    !isOutsideBhopalAllowed(env) &&
    (lat < BHOPAL_BOX.minLat ||
      lat > BHOPAL_BOX.maxLat ||
      lng < BHOPAL_BOX.minLng ||
      lng > BHOPAL_BOX.maxLng)
  ) {
    return { ok: false, error: "GPS location is outside the Bhopal service area." };
  }

  if (accuracy !== null && (!Number.isFinite(accuracy) || accuracy < 0 || accuracy > 200)) {
    return { ok: false, error: "GPS accuracy is too low (> 200 m)." };
  }

  if (!Number.isFinite(recordedMs) || recordedMs > nowMs + 60_000) {
    return { ok: false, error: "Invalid GPS timestamp." };
  }

  return { ok: true };
}
