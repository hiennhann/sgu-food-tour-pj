import { useEffect, useMemo } from "react";
import { TouristApi } from "@/api/client";
import { calculateDistanceMeters } from "@/lib/geo";
import { useAudioStore } from "@/stores/useAudioStore";
import { useTouristStore } from "@/stores/useTouristStore";
import type { PoiLocalized } from "@/types/domain";

const HYSTERESIS_METERS = 10;

// Gateway of Vinh Khanh Street (Hoang Dieu intersection) as clean fallback if browser blocks geolocation on desktop
const DEFAULT_GATEWAY_COORDS = {
  latitude: 10.76198,
  longitude: 106.70178,
};

export function useGeofenceRadar(pois: PoiLocalized[]) {
  const deviceId = useTouristStore((s) => s.deviceId);
  const lang = useTouristStore((s) => s.lang);
  const hasCompletedWelcome = useTouristStore((s) => s.hasCompletedWelcome);
  const autoTtsEnabled = useTouristStore((s) => s.autoTtsEnabled);
  const locationMode = useTouristStore((s) => s.locationMode);
  const userCoords = useTouristStore((s) => s.userCoords);
  const dwellingPoiId = useTouristStore((s) => s.dwellingPoiId);
  const setUserCoords = useTouristStore((s) => s.setUserCoords);
  const setDwellingPoiId = useTouristStore((s) => s.setDwellingPoiId);
  const setLocationMode = useTouristStore((s) => s.setLocationMode);
  const setPaywallOpen = useTouristStore((s) => s.setPaywallOpen);

  const playPoi = useAudioStore((s) => s.playPoi);
  const activePoi = useAudioStore((s) => s.activePoi);
  const syncActivePoiTranslation = useAudioStore((s) => s.syncActivePoiTranslation);

  // Watch real GPS when locationMode === "real" and user has completed welcome gate
  useEffect(() => {
    if (!hasCompletedWelcome || locationMode !== "real") return;

    if (!("geolocation" in navigator)) {
      setLocationMode("simulated");
      setUserCoords(DEFAULT_GATEWAY_COORDS);
      return;
    }

    const watchId = navigator.geolocation.watchPosition(
      (pos) => {
        setUserCoords({
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
        });
      },
      () => {
        // If user denies GPS on desktop browser, fall back gracefully to gateway simulation
        if (!useTouristStore.getState().userCoords) {
          setLocationMode("simulated");
          setUserCoords(DEFAULT_GATEWAY_COORDS);
        }
      },
      {
        enableHighAccuracy: true,
        maximumAge: 3000,
        timeout: 8000,
      }
    );

    return () => {
      navigator.geolocation.clearWatch(watchId);
    };
  }, [hasCompletedWelcome, locationMode, setLocationMode, setUserCoords]);

  // Compute distances to all POIs
  const distancesByPoiId = useMemo(() => {
    const map: Record<number, number> = {};
    if (!userCoords) return map;
    for (const p of pois) {
      map[p.id] = Math.round(
        calculateDistanceMeters(
          userCoords.latitude,
          userCoords.longitude,
          p.latitude,
          p.longitude
        )
      );
    }
    return map;
  }, [pois, userCoords]);

  // Keep activePoi text synced whenever user changes language
  useEffect(() => {
    if (!activePoi || pois.length === 0) return;
    const updated = pois.find((p) => p.id === activePoi.id);
    if (updated && (updated.name !== activePoi.name || updated.language_code !== activePoi.language_code)) {
      syncActivePoiTranslation(updated);
    }
  }, [pois, activePoi, syncActivePoiTranslation]);

  // Core Radar Geofencing trigger (Radius + Hysteresis + Priority + Auto TTS)
  useEffect(() => {
    if (!userCoords || pois.length === 0) return;

    let bestCandidate: PoiLocalized | null = null;
    let bestDist = Infinity;

    for (const p of pois) {
      const dist = distancesByPoiId[p.id];
      if (dist === undefined) continue;
      const effectiveRadius = dwellingPoiId === p.id ? p.radius + HYSTERESIS_METERS : p.radius;

      if (dist <= effectiveRadius) {
        if (
          !bestCandidate ||
          p.priority > bestCandidate.priority ||
          (p.priority === bestCandidate.priority && dist < bestDist)
        ) {
          bestCandidate = p;
          bestDist = dist;
        }
      }
    }

    const nextPoiId = bestCandidate ? bestCandidate.id : null;
    if (nextPoiId !== dwellingPoiId) {
      setDwellingPoiId(nextPoiId);

      if (bestCandidate && hasCompletedWelcome) {
        void TouristApi.logAction({
          device_id: deviceId,
          action_type: "ENTER_RADAR",
          poi_id: bestCandidate.id,
          language_code: lang,
          details: `Distance ${bestDist}m <= ${bestCandidate.radius}m`,
        });

        if (autoTtsEnabled) {
          void playPoi(bestCandidate, lang, deviceId, {
            isAuto: true,
            onPaywallRequired: () => setPaywallOpen(true),
          });
        } else {
          syncActivePoiTranslation(bestCandidate);
        }
      }
    }
  }, [
    userCoords,
    pois,
    distancesByPoiId,
    dwellingPoiId,
    hasCompletedWelcome,
    autoTtsEnabled,
    deviceId,
    lang,
    playPoi,
    setDwellingPoiId,
    setPaywallOpen,
    syncActivePoiTranslation,
  ]);

  return { distancesByPoiId };
}
