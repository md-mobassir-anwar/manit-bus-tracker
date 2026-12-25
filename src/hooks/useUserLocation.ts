import { useCallback, useEffect, useRef, useState } from "react";

function isValidLatLng(lat: number, lng: number): boolean {
  return (
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= -90 &&
    lat <= 90 &&
    lng >= -180 &&
    lng <= 180 &&
    !(lat === 0 && lng === 0)
  );
}

export interface UserLocation {
  lat: number;
  lng: number;
  accuracyM: number;
  updatedAt: number;
}

export interface GeolocationErrorLike {
  code: number;
  PERMISSION_DENIED: number;
  POSITION_UNAVAILABLE: number;
  TIMEOUT: number;
}

export interface GeolocationLike {
  watchPosition: (
    success: (pos: GeolocationPosition) => void,
    error: (err: GeolocationErrorLike) => void,
    options?: PositionOptions,
  ) => number;
  clearWatch: (watchId: number) => void;
}

export function formatUserGeoError(err: GeolocationErrorLike): string {
  if (err.code === err.PERMISSION_DENIED) {
    return "Location permission denied. Allow location access in your browser to see your position.";
  }
  if (err.code === err.POSITION_UNAVAILABLE) {
    return "Your location is currently unavailable. Check device location settings.";
  }
  if (err.code === err.TIMEOUT) {
    return "Location request timed out. Please try again.";
  }
  return "Could not determine your location.";
}

export function startLocationWatcher(
  geo: GeolocationLike | undefined,
  callbacks: {
    onLocation: (loc: UserLocation) => void;
    onError: (message: string) => void;
  },
): () => void {
  if (!geo) {
    callbacks.onError("Geolocation is not supported by this browser.");
    return () => {};
  }

  const watchId = geo.watchPosition(
    (pos) => {
      const { latitude, longitude, accuracy } = pos.coords;
      if (!isValidLatLng(latitude, longitude)) {
        callbacks.onError("Received invalid location coordinates.");
        return;
      }
      callbacks.onLocation({
        lat: latitude,
        lng: longitude,
        accuracyM: Number.isFinite(accuracy) && accuracy > 0 ? Math.round(accuracy) : 25,
        updatedAt: pos.timestamp || Date.now(),
      });
    },
    (err) => {
      callbacks.onError(formatUserGeoError(err));
    },
    { enableHighAccuracy: true, maximumAge: 5000, timeout: 10000 },
  );

  return () => {
    geo.clearWatch(watchId);
  };
}

export function useUserLocation() {
  const [tracking, setTracking] = useState(false);
  const [location, setLocation] = useState<UserLocation | null>(null);
  const [error, setError] = useState<string | null>(null);
  const stopWatcherRef = useRef<(() => void) | null>(null);

  const stopTracking = useCallback(() => {
    stopWatcherRef.current?.();
    stopWatcherRef.current = null;
    setTracking(false);
    setLocation(null);
    setError(null);
  }, []);

  const startTracking = useCallback(() => {
    stopWatcherRef.current?.();
    setError(null);

    if (typeof navigator === "undefined" || !("geolocation" in navigator)) {
      setTracking(false);
      setError("Geolocation is not supported by this browser.");
      return;
    }

    setTracking(true);
    stopWatcherRef.current = startLocationWatcher(navigator.geolocation, {
      onLocation: (loc) => {
        setLocation(loc);
        setError(null);
      },
      onError: (msg) => {
        setError(msg);
      },
    });
  }, []);

  useEffect(() => {
    return () => {
      stopWatcherRef.current?.();
      stopWatcherRef.current = null;
    };
  }, []);

  return {
    tracking,
    location,
    error,
    startTracking,
    stopTracking,
  };
}
