import { create } from "zustand";
import { ADMIN_TOKEN_STORAGE_KEY } from "@/api/client";
import type { AdminUser, HeatmapPayload, OnlineDeviceItem } from "@/types/domain";

const ADMIN_USER_KEY = "vnguide_admin_user";

function getSavedAdminUser(): AdminUser | null {
  try {
    const raw = localStorage.getItem(ADMIN_USER_KEY);
    return raw ? (JSON.parse(raw) as AdminUser) : null;
  } catch {
    return null;
  }
}

interface AdminState {
  token: string | null;
  admin: AdminUser | null;
  monitorZoneId: number | "all";
  manageZoneId: number | null;
  onlineCount: number;
  onlineDevices: OnlineDeviceItem[];
  liveHeatmap: HeatmapPayload;
  wsConnected: boolean;

  setAuth: (token: string, admin: AdminUser) => void;
  logout: () => void;
  setMonitorZoneId: (zoneId: number | "all") => void;
  setManageZoneId: (zoneId: number | null) => void;
  setLiveSnapshot: (payload: {
    onlineCount: number;
    devices: OnlineDeviceItem[];
    heatmap: HeatmapPayload;
  }) => void;
  setWsConnected: (connected: boolean) => void;
}

export const useAdminStore = create<AdminState>((set) => ({
  token: localStorage.getItem(ADMIN_TOKEN_STORAGE_KEY),
  admin: getSavedAdminUser(),
  monitorZoneId: "all",
  manageZoneId: null,
  onlineCount: 0,
  onlineDevices: [],
  liveHeatmap: {
    online_devices_count: 0,
    poi_crowds: [],
    zone_crowds: [],
    gps_points: [],
  },
  wsConnected: false,

  setAuth: (token, admin) => {
    localStorage.setItem(ADMIN_TOKEN_STORAGE_KEY, token);
    localStorage.setItem(ADMIN_USER_KEY, JSON.stringify(admin));
    set({ token, admin });
  },

  logout: () => {
    localStorage.removeItem(ADMIN_TOKEN_STORAGE_KEY);
    localStorage.removeItem(ADMIN_USER_KEY);
    set({ token: null, admin: null, wsConnected: false });
  },

  setMonitorZoneId: (monitorZoneId) =>
    set((s) => ({
      monitorZoneId,
      manageZoneId: typeof monitorZoneId === "number" ? monitorZoneId : s.manageZoneId,
    })),

  setManageZoneId: (manageZoneId) => set({ manageZoneId }),

  setLiveSnapshot: ({ onlineCount, devices, heatmap }) =>
    set({ onlineCount, onlineDevices: devices, liveHeatmap: heatmap }),

  setWsConnected: (wsConnected) => set({ wsConnected }),
}));
