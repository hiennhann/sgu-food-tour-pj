import { useEffect, useRef } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { WS_BASE_URL } from "@/api/client";
import { useAdminStore } from "@/stores/useAdminStore";
import type { HeatmapPayload, OnlineDeviceItem } from "@/types/domain";

export function useAdminRealtime() {
  const token = useAdminStore((s) => s.token);
  const setLiveSnapshot = useAdminStore((s) => s.setLiveSnapshot);
  const setWsConnected = useAdminStore((s) => s.setWsConnected);
  const queryClient = useQueryClient();

  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (!token) return;
    let unmounted = false;

    const connect = () => {
      if (unmounted) return;
      const ws = new WebSocket(`${WS_BASE_URL}/admin?token=${encodeURIComponent(token)}`);
      wsRef.current = ws;

      ws.onopen = () => {
        if (!unmounted) setWsConnected(true);
      };

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data);
          if (msg.type === "initial_state" || msg.type === "live_sync") {
            setLiveSnapshot({
              onlineCount: Number(msg.online_count || 0),
              devices: (msg.devices || []) as OnlineDeviceItem[],
              heatmap: (msg.heatmap || {
                online_devices_count: 0,
                poi_crowds: [],
                zone_crowds: [],
                gps_points: [],
              }) as HeatmapPayload,
            });
            void queryClient.invalidateQueries({ queryKey: ["admin-zones"] });
          }
        } catch {
          // Ignore malformed WS message
        }
      };

      ws.onclose = () => {
        if (!unmounted) {
          setWsConnected(false);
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
      setWsConnected(false);
      if (reconnectTimerRef.current) window.clearTimeout(reconnectTimerRef.current);
      if (wsRef.current) wsRef.current.close();
    };
  }, [token, setLiveSnapshot, setWsConnected, queryClient]);
}
