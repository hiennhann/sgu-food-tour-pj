import axios from "axios";
import type {
  AudioTrackResponse,
  DeviceAccessStatus,
  HeatmapPayload,
  PaywallInfo,
  PoiLocalized,
  SupportedLanguage,
  TourItem,
} from "@/types/domain";

export const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || "http://localhost:8000/api/v1";

export const BACKEND_ORIGIN = API_BASE_URL.replace(/\/api\/v1\/?$/, "");

export const WS_BASE_URL =
  import.meta.env.VITE_WS_BASE_URL ||
  BACKEND_ORIGIN.replace(/^http/, "ws") + "/ws";

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 20000,
});

export function resolveMediaUrl(url?: string | null): string {
  if (!url) return "";
  if (url.startsWith("http://") || url.startsWith("https://")) return url;
  return `${BACKEND_ORIGIN}${url.startsWith("/") ? "" : "/"}${url}`;
}

export const TouristApi = {
  getPois: async (lang: SupportedLanguage, category?: string, search?: string) => {
    const params: Record<string, string> = { lang };
    if (category) params.category = category;
    if (search) params.search = search;
    const { data } = await apiClient.get<PoiLocalized[]>("/pois", { params });
    return data;
  },

  getPoiById: async (poiId: number, lang: SupportedLanguage) => {
    const { data } = await apiClient.get<PoiLocalized>(`/pois/${poiId}`, {
      params: { lang },
    });
    return data;
  },

  getTours: async () => {
    const { data } = await apiClient.get<TourItem[]>("/tours");
    return data;
  },

  checkDeviceSession: async (deviceId: string) => {
    const { data } = await apiClient.post<DeviceAccessStatus>("/devices/session", {
      device_id: deviceId,
    });
    return data;
  },

  getPaywallInfo: async (deviceId: string) => {
    const { data } = await apiClient.get<PaywallInfo>(`/devices/${deviceId}/paywall-info`);
    return data;
  },

  redeemVoucher: async (deviceId: string, code: string) => {
    const { data } = await apiClient.post<DeviceAccessStatus>("/devices/redeem-voucher", {
      device_id: deviceId,
      code,
    });
    return data;
  },

  ensurePoiAudio: async (poiId: number, lang: SupportedLanguage, deviceId: string) => {
    const { data } = await apiClient.get<AudioTrackResponse>(`/audios/ensure/${poiId}`, {
      params: { lang, device_id: deviceId },
    });
    return data;
  },

  getHeatmap: async () => {
    const { data } = await apiClient.get<HeatmapPayload>("/realtime/heatmap");
    return data;
  },

  logAction: async (payload: {
    device_id: string;
    action_type: string;
    poi_id?: number;
    tour_id?: number;
    language_code: string;
    details?: string;
  }) => {
    try {
      await apiClient.post("/logs", payload);
    } catch {
      // Non-blocking telemetry
    }
  },
};
