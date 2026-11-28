import { useEffect, useRef } from "react";
import { WS_BASE_URL } from "@/api/client";
import { useTouristStore } from "@/stores/useTouristStore";
import type { DeviceAccessStatus, HeatmapPayload } from "@/types/domain";

export function useTouristRealtime() {
  const deviceId = useTouristStore((s) => s.deviceId);
  const lang = useTouristStore((s) => s.lang);
  const activeZoneSlug = useTouristStore((s) => s.activeZoneSlug);
  const userCoords = useTouristStore((s) => s.userCoords);
  const dwellingPoiId = useTouristStore((s) => s.dwellingPoiId);
  const setHeatmap = useTouristStore((s) => s.setHeatmap);
  const setAccessStatus = useTouristStore((s) => s.setAccessStatus);
  const setPaywallOpen = useTouristStore((s) => s.setPaywallOpen);
  const setVipToastVisible = useTouristStore((s) => s.setVipToastVisible);

  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimerRef = useRef<number | null>(null);

  useEffect(() => {
    let unmounted = false;

    const connect = () => {
      if (unmounted) return;
      const url = `${WS_BASE_URL}/tourist?device_id=${encodeURIComponent(
        deviceId
      )}&lang=${encodeURIComponent(lang)}&zone_slug=${encodeURIComponent(activeZoneSlug)}`;
      const ws = new WebSocket(url);
      wsRef.current = ws;

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data);
          if (msg.type === "connected" && msg.heatmap) {
            setHeatmap(msg.heatmap as HeatmapPayload);
          } else if (msg.type === "heatmap_update" && msg.heatmap) {
            setHeatmap(msg.heatmap as HeatmapPayload);
          } else if (msg.type === "vip_status_changed" && msg.data) {
            const newStatus = msg.data as DeviceAccessStatus;
            setAccessStatus(newStatus);
            if (newStatus.is_vip) {
              setPaywallOpen(false);
              setVipToastVisible(true);
              window.setTimeout(() => setVipToastVisible(false), 4500);
            }
          }
        } catch {
          // Ignore malformed WS frames
        }
      };

      ws.onclose = () => {
        if (!unmounted) {
          reconnectTimerRef.current = window.setTimeout(connect, 3500);
        }
      };

      ws.onerror = () => {
        ws.close();
      };
    };

    connect();

    return () => {
      unmounted = true;
      if (reconnectTimerRef.current) window.clearTimeout(reconnectTimerRef.current);
      if (wsRef.current) wsRef.current.close();
    };
  }, [deviceId, activeZoneSlug, setAccessStatus, setHeatmap, setPaywallOpen, setVipToastVisible]);

  // Push live location, active Zone & active POI changes over WebSocket
  useEffect(() => {
    const ws = wsRef.current;
    if (!ws || ws.readyState !== WebSocket.OPEN) return;

    ws.send(
      JSON.stringify({
        type: "location_update",
        latitude: userCoords?.latitude ?? null,
        longitude: userCoords?.longitude ?? null,
        current_poi_id: dwellingPoiId ?? 0,
        language_code: lang,
        zone_slug: activeZoneSlug,
      })
    );
  }, [userCoords, dwellingPoiId, lang, activeZoneSlug]);
}
