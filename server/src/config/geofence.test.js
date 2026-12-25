import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { isOutsideBhopalAllowed, validateGpsCoordinates } from "./geofence.js";

const nowMs = Date.parse("2026-12-25T11:30:00.000Z");
const outsideBhopal = { lat: 28.6139, lng: 77.2090, accuracy: 25, recordedMs: nowMs }; // Delhi
const insideBhopal = { lat: 23.2140, lng: 77.4080, accuracy: 25, recordedMs: nowMs };

describe("ALLOW_OUTSIDE_BHOPAL geofence configuration", () => {
  it("accepts outside-Bhopal GPS when NODE_ENV=production and ALLOW_OUTSIDE_BHOPAL=true", () => {
    const env = { NODE_ENV: "production", ALLOW_OUTSIDE_BHOPAL: "true" };
    assert.equal(isOutsideBhopalAllowed(env), true);
    assert.deepEqual(validateGpsCoordinates(outsideBhopal, env, nowMs), { ok: true });
  });

  it("rejects outside-Bhopal GPS when NODE_ENV=production and ALLOW_OUTSIDE_BHOPAL=false", () => {
    const env = { NODE_ENV: "production", ALLOW_OUTSIDE_BHOPAL: "false" };
    assert.equal(isOutsideBhopalAllowed(env), false);
    assert.deepEqual(validateGpsCoordinates(outsideBhopal, env, nowMs), {
      ok: false,
      error: "GPS location is outside the Bhopal service area.",
    });
    assert.deepEqual(validateGpsCoordinates(insideBhopal, env, nowMs), { ok: true });
  });

  it("enforces Bhopal restriction by default when ALLOW_OUTSIDE_BHOPAL is missing", () => {
    const env = { NODE_ENV: "production" };
    assert.equal(isOutsideBhopalAllowed(env), false);
    assert.deepEqual(validateGpsCoordinates(outsideBhopal, env, nowMs), {
      ok: false,
      error: "GPS location is outside the Bhopal service area.",
    });
  });

  it("rejects invalid GPS coordinates regardless of ALLOW_OUTSIDE_BHOPAL", () => {
    const env = { NODE_ENV: "production", ALLOW_OUTSIDE_BHOPAL: "true" };
    assert.deepEqual(
      validateGpsCoordinates({ lat: 95, lng: 77.4, accuracy: 20, recordedMs: nowMs }, env, nowMs),
      { ok: false, error: "Invalid GPS coordinates." },
    );
    assert.deepEqual(
      validateGpsCoordinates({ lat: NaN, lng: 77.4, accuracy: 20, recordedMs: nowMs }, env, nowMs),
      { ok: false, error: "Invalid GPS coordinates." },
    );
    assert.deepEqual(
      validateGpsCoordinates({ lat: 28.6139, lng: 77.209, accuracy: 500, recordedMs: nowMs }, env, nowMs),
      { ok: false, error: "GPS accuracy is too low (> 200 m)." },
    );
  });
});
