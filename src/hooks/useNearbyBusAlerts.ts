import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { LiveBus } from "../types";
import {
  buildNearbyNotificationPayload,
  evaluateNearbyBusAlerts,
  requestAlertPermission,
  type AlertRadiusKm,
  type Coordinates,
} from "../utils/nearbyAlerts";

export function useNearbyBusAlerts({
  userLocation,
  buses,
  now,
}: {
  userLocation: Coordinates | null;
  buses: LiveBus[];
  now: number;
}) {
  const [enabled, setEnabled] = useState(false);
  const [radiusKm, setRadiusKm] = useState<AlertRadiusKm>(1);
  const [notice, setNotice] = useState<string | null>(null);
  const [alertToast, setAlertToast] = useState<string | null>(null);
  const insideBusIdsRef = useRef<Set<number>>(new Set());

  const enableAlerts = useCallback(async () => {
    setNotice(null);
    const api =
      typeof window !== "undefined" && "Notification" in window
        ? window.Notification
        : undefined;
    const res = await requestAlertPermission(api);
    if (!res.granted) {
      setEnabled(false);
      setNotice(res.message);
      return false;
    }
    insideBusIdsRef.current = new Set();
    setEnabled(true);
    return true;
  }, []);

  const disableAlerts = useCallback(() => {
    setEnabled(false);
    setNotice(null);
    setAlertToast(null);
    insideBusIdsRef.current = new Set();
  }, []);

  const evaluation = useMemo(
    () =>
      evaluateNearbyBusAlerts({
        userLocation,
        buses,
        radiusKm,
        previouslyInsideBusIds: insideBusIdsRef.current,
        now,
      }),
    [userLocation, buses, radiusKm, now],
  );

  useEffect(() => {
    if (!enabled || !userLocation) {
      insideBusIdsRef.current = new Set();
      return;
    }

    insideBusIdsRef.current = evaluation.nextInsideBusIds;

    if (evaluation.newlyEnteredBuses.length === 0) return;

    const canNotify =
      typeof window !== "undefined" &&
      "Notification" in window &&
      window.Notification.permission === "granted";

    for (const { bus } of evaluation.newlyEnteredBuses) {
      const payload = buildNearbyNotificationPayload(bus);
      setAlertToast(payload.body);
      if (canNotify) {
        try {
          new window.Notification(payload.title, {
            body: payload.body,
            tag: payload.tag,
          });
        } catch {
          // Fallback: alertToast already shows the in-app alert
        }
      }
    }
  }, [enabled, userLocation, evaluation]);

  useEffect(() => {
    if (!alertToast) return;
    const t = setTimeout(() => setAlertToast(null), 6000);
    return () => clearTimeout(t);
  }, [alertToast]);

  return {
    enabled,
    radiusKm,
    setRadiusKm,
    notice,
    alertToast,
    distancesByBusId: evaluation.distancesByBusId,
    enableAlerts,
    disableAlerts,
  };
}
