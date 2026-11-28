import { create } from "zustand";
import type {
  DeviceAccessStatus,
  HeatmapPayload,
  SupportedLanguage,
  TourItem,
} from "@/types/domain";

const DEVICE_ID_KEY = "vnguide_device_id";
const LANG_KEY = "vnguide_lang";
const WELCOMED_KEY = "vnguide_welcomed";
const ZONE_SLUG_KEY = "vnguide_zone_slug";

function getOrCreateDeviceId(): string {
  const existing = localStorage.getItem(DEVICE_ID_KEY);
  if (existing && existing.length >= 6) return existing;
  const bytes = new Uint8Array(5);
  crypto.getRandomValues(bytes);
  const hex = Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("")
    .toUpperCase();
  const created = `VNG-${hex}`;
  localStorage.setItem(DEVICE_ID_KEY, created);
  return created;
}

function getInitialLanguage(): SupportedLanguage {
  const saved = localStorage.getItem(LANG_KEY) as SupportedLanguage | null;
  if (saved && ["vi", "en", "ko", "zh", "ja"].includes(saved)) return saved;
  const nav = (navigator.language || "vi").slice(0, 2).toLowerCase();
  if (["vi", "en", "ko", "zh", "ja"].includes(nav)) {
    return nav as SupportedLanguage;
  }
  return "vi";
}

function getInitialZoneSlug(): string {
  const params = new URLSearchParams(window.location.search);
  const fromUrl = params.get("zone")?.trim().toLowerCase();
  if (fromUrl) {
    localStorage.setItem(ZONE_SLUG_KEY, fromUrl);
    return fromUrl;
  }
  return localStorage.getItem(ZONE_SLUG_KEY) || "vinh-khanh-q4";
}

interface TouristState {
  deviceId: string;
  lang: SupportedLanguage;
  activeZoneSlug: string;
  hasCompletedWelcome: boolean;
  accessStatus: DeviceAccessStatus | null;
  paywallOpen: boolean;
  vipToastVisible: boolean;
  autoTtsEnabled: boolean;
  showHeatmap: boolean;
  hudCollapsed: boolean;
  locationMode: "real" | "simulated";
  userCoords: { latitude: number; longitude: number } | null;
  dwellingPoiId: number | null;
  focusedPoiId: number | null;
  activeTour: TourItem | null;
  heatmap: HeatmapPayload;

  setLang: (lang: SupportedLanguage) => void;
  setActiveZoneSlug: (slug: string) => void;
  completeWelcome: () => void;
  reopenWelcome: () => void;
  setAccessStatus: (status: DeviceAccessStatus) => void;
  setPaywallOpen: (open: boolean) => void;
  setVipToastVisible: (visible: boolean) => void;
  toggleAutoTts: () => void;
  toggleHeatmap: () => void;
  toggleHudCollapsed: () => void;
  setLocationMode: (mode: "real" | "simulated") => void;
  setUserCoords: (coords: { latitude: number; longitude: number } | null) => void;
  setDwellingPoiId: (poiId: number | null) => void;
  setFocusedPoiId: (poiId: number | null) => void;
  setActiveTour: (tour: TourItem | null) => void;
  setHeatmap: (heatmap: HeatmapPayload) => void;
}

export const useTouristStore = create<TouristState>((set) => ({
  deviceId: getOrCreateDeviceId(),
  lang: getInitialLanguage(),
  activeZoneSlug: getInitialZoneSlug(),
  hasCompletedWelcome: sessionStorage.getItem(WELCOMED_KEY) === "1",
  accessStatus: null,
  paywallOpen: false,
  vipToastVisible: false,
  autoTtsEnabled: true,
  showHeatmap: true,
  hudCollapsed: false,
  locationMode: "real",
  userCoords: null,
  dwellingPoiId: null,
  focusedPoiId: null,
  activeTour: null,
  heatmap: {
    online_devices_count: 0,
    poi_crowds: [],
    gps_points: [],
  },

  setLang: (lang) => {
    localStorage.setItem(LANG_KEY, lang);
    document.documentElement.lang = lang;
    set({ lang });
  },

  setActiveZoneSlug: (slug) => {
    const clean = slug.trim().toLowerCase();
    localStorage.setItem(ZONE_SLUG_KEY, clean);
    set({ activeZoneSlug: clean, dwellingPoiId: null });
  },

  completeWelcome: () => {
    sessionStorage.setItem(WELCOMED_KEY, "1");
    set({ hasCompletedWelcome: true });
  },

  reopenWelcome: () => {
    sessionStorage.removeItem(WELCOMED_KEY);
    set({ hasCompletedWelcome: false });
  },

  setAccessStatus: (accessStatus) => set({ accessStatus }),
  setPaywallOpen: (paywallOpen) => set({ paywallOpen }),
  setVipToastVisible: (vipToastVisible) => set({ vipToastVisible }),
  toggleAutoTts: () => set((s) => ({ autoTtsEnabled: !s.autoTtsEnabled })),
  toggleHeatmap: () => set((s) => ({ showHeatmap: !s.showHeatmap })),
  toggleHudCollapsed: () => set((s) => ({ hudCollapsed: !s.hudCollapsed })),
  setLocationMode: (locationMode) => set({ locationMode }),
  setUserCoords: (userCoords) => set({ userCoords }),
  setDwellingPoiId: (dwellingPoiId) => set({ dwellingPoiId }),
  setFocusedPoiId: (focusedPoiId) => set({ focusedPoiId }),
  setActiveTour: (activeTour) => set({ activeTour }),
  setHeatmap: (heatmap) => set({ heatmap }),
}));
