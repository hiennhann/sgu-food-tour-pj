import axios from "axios";
import type {
  AdminLoginResponse,
  AdminUser,
  AudioTrackResponse,
  DashboardStatsResponse,
  DeviceAccessStatus,
  DeviceSessionAdminItem,
  HeatmapPayload,
  OnlineDeviceItem,
  PaywallInfo,
  PoiAdminItem,
  PoiLocalized,
  PoiTranslationItem,
  RevenueReportResponse,
  SupportedLanguage,
  TourItem,
  TrendGranularity,
  UsageLogItem,
  VipVoucherItem,
  ZoneItem,
} from "@/types/domain";

export const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || "http://localhost:8000/api/v1";

export const BACKEND_ORIGIN = API_BASE_URL.replace(/\/api\/v1\/?$/, "");

export const WS_BASE_URL =
  import.meta.env.VITE_WS_BASE_URL ||
  BACKEND_ORIGIN.replace(/^http/, "ws") + "/ws";

export const ADMIN_TOKEN_STORAGE_KEY = "vnguide_admin_session_token";
export const ADMIN_USER_STORAGE_KEY = "vnguide_admin_session_user";

// Purge any legacy persistent localStorage admin tokens
try {
  localStorage.removeItem("vnguide_admin_token");
  localStorage.removeItem("vnguide_admin_user");
} catch {
  // Ignore storage access errors
}

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 30000,
});

export const adminApiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 45000,
});

adminApiClient.interceptors.request.use((config) => {
  const token = sessionStorage.getItem(ADMIN_TOKEN_STORAGE_KEY);
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

adminApiClient.interceptors.response.use(
  (res) => res,
  (err) => {
    if (
      err?.response?.status === 401 &&
      window.location.pathname.startsWith("/admin") &&
      window.location.pathname !== "/admin/login"
    ) {
      sessionStorage.removeItem(ADMIN_TOKEN_STORAGE_KEY);
      sessionStorage.removeItem(ADMIN_USER_STORAGE_KEY);
      window.location.href = "/admin/login";
    }
    return Promise.reject(err);
  }
);

export function resolveMediaUrl(url?: string | null): string {
  if (!url) return "";
  if (url.startsWith("http://") || url.startsWith("https://")) return url;
  return `${BACKEND_ORIGIN}${url.startsWith("/") ? "" : "/"}${url}`;
}

export const TouristApi = {
  getZones: async () => {
    const { data } = await apiClient.get<ZoneItem[]>("/zones");
    return data;
  },

  getPois: async (
    lang: SupportedLanguage,
    zoneSlug?: string,
    category?: string,
    search?: string
  ) => {
    const params: Record<string, string> = { lang };
    if (zoneSlug) params.zone_slug = zoneSlug;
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

  getTours: async (zoneSlug?: string) => {
    const params: Record<string, string> = {};
    if (zoneSlug) params.zone_slug = zoneSlug;
    const { data } = await apiClient.get<TourItem[]>("/tours", { params });
    return data;
  },

  getTourById: async (tourId: number) => {
    const { data } = await apiClient.get<TourItem>(`/tours/${tourId}`);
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

export const AdminApi = {
  login: async (username: string, password: string) => {
    const { data } = await apiClient.post<AdminLoginResponse>("/auth/login/json", {
      username,
      password,
    });
    return data;
  },

  getMe: async () => {
    const { data } = await adminApiClient.get<AdminUser>("/auth/me");
    return data;
  },

  // Zones CRUD
  listZones: async (includeInactive = true, search?: string) => {
    const params: Record<string, string | boolean> = { include_inactive: includeInactive };
    if (search) params.search = search;
    const { data } = await adminApiClient.get<ZoneItem[]>("/zones", { params });
    return data;
  },

  createZone: async (payload: Omit<ZoneItem, "id" | "created_at" | "poi_count" | "tour_count" | "online_count">) => {
    const { data } = await adminApiClient.post<ZoneItem>("/zones", payload);
    return data;
  },

  updateZone: async (
    zoneId: number,
    payload: Partial<Omit<ZoneItem, "id" | "created_at" | "poi_count" | "tour_count" | "online_count">>
  ) => {
    const { data } = await adminApiClient.put<ZoneItem>(`/zones/${zoneId}`, payload);
    return data;
  },

  deleteZone: async (zoneId: number) => {
    await adminApiClient.delete(`/zones/${zoneId}`);
  },

  // POIs CRUD
  listPois: async (zoneId?: number | null) => {
    const params: Record<string, number> = {};
    if (typeof zoneId === "number") params.zone_id = zoneId;
    const { data } = await adminApiClient.get<PoiAdminItem[]>("/pois/admin", { params });
    return data;
  },

  createPoi: async (payload: Partial<PoiAdminItem> & { name: string; latitude: number; longitude: number }) => {
    const { data } = await adminApiClient.post<PoiAdminItem>("/pois", payload);
    return data;
  },

  updatePoi: async (poiId: number, payload: Partial<PoiAdminItem>) => {
    const { data } = await adminApiClient.put<PoiAdminItem>(`/pois/${poiId}`, payload);
    return data;
  },

  deletePoi: async (poiId: number) => {
    await adminApiClient.delete(`/pois/${poiId}`);
  },

  // Media Uploads
  uploadImage: async (file: File) => {
    const formData = new FormData();
    formData.append("file", file);
    const { data } = await adminApiClient.post<{ url: string; filename: string }>(
      "/uploads/image",
      formData
    );
    return data;
  },

  uploadAudio: async (file: File) => {
    const formData = new FormData();
    formData.append("file", file);
    const { data } = await adminApiClient.post<{ url: string; filename: string }>(
      "/uploads/audio",
      formData
    );
    return data;
  },

  // Localization & AI TTS
  listTranslations: async (poiId: number) => {
    const { data } = await adminApiClient.get<PoiTranslationItem[]>("/translations", {
      params: { poi_id: poiId },
    });
    return data;
  },

  upsertTranslation: async (payload: Omit<PoiTranslationItem, "id">) => {
    const { data } = await adminApiClient.post<PoiTranslationItem>("/translations", payload);
    return data;
  },

  deleteTranslation: async (translationId: number) => {
    await adminApiClient.delete(`/translations/${translationId}`);
  },

  autoTranslatePoi: async (
    poiId: number,
    targetLanguages: string[] = ["en", "ko", "zh", "ja"],
    overwrite = true
  ) => {
    const { data } = await adminApiClient.post<PoiTranslationItem[]>("/translations/auto-translate", {
      poi_id: poiId,
      target_languages: targetLanguages,
      overwrite,
    });
    return data;
  },

  listAudios: async (poiId: number) => {
    const { data } = await adminApiClient.get<AudioTrackResponse[]>("/audios", {
      params: { poi_id: poiId },
    });
    return data;
  },

  upsertAudio: async (payload: {
    poi_id: number;
    language_code: string;
    file_url: string;
    source_type?: string;
  }) => {
    const { data } = await adminApiClient.post<AudioTrackResponse>("/audios", payload);
    return data;
  },

  deleteAudio: async (audioId: number) => {
    await adminApiClient.delete(`/audios/${audioId}`);
  },

  generateTts: async (payload: {
    poi_id: number;
    language_codes: string[];
    gender: "female" | "male";
    force_regenerate: boolean;
  }) => {
    const { data } = await adminApiClient.post<AudioTrackResponse[]>(
      "/audios/generate-tts",
      payload
    );
    return data;
  },

  // Tours CRUD
  listTours: async (zoneId?: number | null) => {
    const params: Record<string, string | number | boolean> = { include_inactive: true };
    if (typeof zoneId === "number") params.zone_id = zoneId;
    const { data } = await adminApiClient.get<TourItem[]>("/tours", { params });
    return data;
  },

  createTour: async (payload: {
    zone_id?: number | null;
    title_vi: string;
    title_en: string;
    description_vi: string;
    description_en: string;
    cover_image_url: string;
    estimated_duration_min: number;
    is_premium: boolean;
    is_active: boolean;
    stops: { poi_id: number; stop_order: number; dish_recommendation: string }[];
  }) => {
    const { data } = await adminApiClient.post<TourItem>("/tours", payload);
    return data;
  },

  updateTour: async (
    tourId: number,
    payload: Partial<{
      zone_id: number | null;
      title_vi: string;
      title_en: string;
      description_vi: string;
      description_en: string;
      cover_image_url: string;
      estimated_duration_min: number;
      is_premium: boolean;
      is_active: boolean;
      stops: { poi_id: number; stop_order: number; dish_recommendation: string }[];
    }>
  ) => {
    const { data } = await adminApiClient.put<TourItem>(`/tours/${tourId}`, payload);
    return data;
  },

  deleteTour: async (tourId: number) => {
    await adminApiClient.delete(`/tours/${tourId}`);
  },

  // Devices & VIP Vouchers
  listDevices: async () => {
    const { data } = await adminApiClient.get<DeviceSessionAdminItem[]>("/devices");
    return data;
  },

  approveDeviceVip: async (deviceId: string, paymentNote = "Admin duyệt kích hoạt VIP") => {
    const { data } = await adminApiClient.post<DeviceSessionAdminItem>(
      `/devices/${encodeURIComponent(deviceId)}/approve`,
      { payment_note: paymentNote }
    );
    return data;
  },

  revokeDeviceVip: async (deviceId: string) => {
    const { data } = await adminApiClient.post<DeviceSessionAdminItem>(
      `/devices/${encodeURIComponent(deviceId)}/revoke`
    );
    return data;
  },

  listVouchers: async () => {
    const { data } = await adminApiClient.get<VipVoucherItem[]>("/devices/vouchers");
    return data;
  },

  createVoucher: async (payload: { code: string; max_uses: number; note: string }) => {
    const { data } = await adminApiClient.post<VipVoucherItem>("/devices/vouchers", payload);
    return data;
  },

  deleteVoucher: async (voucherId: number) => {
    await adminApiClient.delete(`/devices/vouchers/${voucherId}`);
  },

  // Realtime & Analytics Logs
  getOnlineDevices: async () => {
    const { data } = await adminApiClient.get<{ online_count: number; devices: OnlineDeviceItem[] }>(
      "/realtime/devices"
    );
    return data;
  },

  getDashboardStats: async (
    zoneId?: number | null,
    days?: number | null,
    granularity: TrendGranularity = "day"
  ) => {
    const params: Record<string, string | number> = { granularity };
    if (typeof zoneId === "number") params.zone_id = zoneId;
    if (typeof days === "number") params.days = days;
    const { data } = await adminApiClient.get<DashboardStatsResponse>("/logs/stats", { params });
    return data;
  },

  getRevenueReport: async (
    days?: number | null,
    granularity: TrendGranularity = "day"
  ) => {
    const params: Record<string, string | number> = { granularity };
    if (typeof days === "number") params.days = days;
    const { data } = await adminApiClient.get<RevenueReportResponse>("/logs/revenue", {
      params,
    });
    return data;
  },

  listLogs: async (params?: {
    action_type?: string;
    device_id?: string;
    zone_id?: number | null;
    days?: number | null;
    limit?: number;
  }) => {
    const cleanParams: Record<string, string | number> = {};
    if (params?.action_type) cleanParams.action_type = params.action_type;
    if (params?.device_id) cleanParams.device_id = params.device_id;
    if (typeof params?.zone_id === "number") cleanParams.zone_id = params.zone_id;
    if (typeof params?.days === "number") cleanParams.days = params.days;
    if (params?.limit) cleanParams.limit = params.limit;
    const { data } = await adminApiClient.get<UsageLogItem[]>("/logs", { params: cleanParams });
    return data;
  },
};
