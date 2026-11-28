import { useEffect, useMemo, useState } from "react";
import { Outlet, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  CheckCircle2,
  ChevronDown,
  Compass,
  List,
  MapPin,
  Navigation,
  Pause,
  Play,
  Search,
} from "lucide-react";
import { TouristApi } from "@/api/client";
import QrWelcomeModal from "@/components/tourist/QrWelcomeModal";
import VipPaywallModal from "@/components/tourist/VipPaywallModal";
import { useGeofenceRadar } from "@/hooks/useGeofenceRadar";
import { useTouristRealtime } from "@/hooks/useTouristRealtime";
import {
  ensurePoiFullyLocalized,
  LANGUAGE_OPTIONS,
  localizeZone,
  UI_DICT,
} from "@/i18n/translations";
import { normalizeVietnamese } from "@/lib/geo";
import { useAudioStore } from "@/stores/useAudioStore";
import { useAdminStore } from "@/stores/useAdminStore";
import { useTouristStore } from "@/stores/useTouristStore";
import type { PoiLocalized, SupportedLanguage, ZoneItem } from "@/types/domain";

export interface TouristOutletContext {
  zones: ZoneItem[];
  activeZone: ZoneItem | null;
  pois: PoiLocalized[];
  isLoadingPois: boolean;
  distancesByPoiId: Record<number, number>;
}

function formatTrialCountdown(seconds: number): string {
  if (seconds <= 0) return "00:00";
  const hrs = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  return `${String(hrs).padStart(2, "0")}:${String(mins).padStart(2, "0")}h`;
}

export default function TouristLayout() {
  const location = useLocation();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const deviceId = useTouristStore((s) => s.deviceId);
  const lang = useTouristStore((s) => s.lang);
  const setLang = useTouristStore((s) => s.setLang);
  const activeZoneSlug = useTouristStore((s) => s.activeZoneSlug);
  const setActiveZoneSlug = useTouristStore((s) => s.setActiveZoneSlug);
  const accessStatus = useTouristStore((s) => s.accessStatus);
  const setAccessStatus = useTouristStore((s) => s.setAccessStatus);
  const setPaywallOpen = useTouristStore((s) => s.setPaywallOpen);
  const setActiveTour = useTouristStore((s) => s.setActiveTour);
  const setFocusedPoiId = useTouristStore((s) => s.setFocusedPoiId);
  const vipToastVisible = useTouristStore((s) => s.vipToastVisible);

  const activePoi = useAudioStore((s) => s.activePoi);
  const isPlaying = useAudioStore((s) => s.isPlaying);
  const togglePlayPause = useAudioStore((s) => s.togglePlayPause);

  const [weatherTemp, setWeatherTemp] = useState<number | null>(null);
  const [langMenuOpen, setLangMenuOpen] = useState(false);
  const [zoneMenuOpen, setZoneMenuOpen] = useState(false);
  const [zoneSearch, setZoneSearch] = useState("");

  const t = UI_DICT[lang];

  // Leaving /admin to Tourist WebApp invalidates any previous Admin tab session
  useEffect(() => {
    useAdminStore.getState().logout();
  }, []);

  // Connect live WebSocket for Heatmap & Instant VIP Unlock
  useTouristRealtime();

  // Load nationwide Zones
  const { data: zones = [] } = useQuery({
    queryKey: ["tourist-zones"],
    queryFn: () => TouristApi.getZones(),
  });

  // Handle ?zone=<slug> and ?tour=<id> QR deep links cleanly
  useEffect(() => {
    const qZone = searchParams.get("zone")?.trim().toLowerCase();
    if (qZone && qZone !== activeZoneSlug) {
      setActiveZoneSlug(qZone, { reopenWelcomeOnChange: true });
      setActiveTour(null);
    }

    const qTour = searchParams.get("tour")?.trim();
    if (qTour && /^\d+$/.test(qTour)) {
      const tourId = Number(qTour);
      TouristApi.getTourById(tourId)
        .then((tour) => {
          const zMatch = zones.find((z) => z.id === tour.zone_id);
          if (zMatch && zMatch.slug !== activeZoneSlug) {
            setActiveZoneSlug(zMatch.slug);
          }
          setActiveTour(tour);
          if (tour.stops[0]?.poi_id) {
            setFocusedPoiId(tour.stops[0].poi_id);
          }
        })
        .catch(() => {});
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams, zones.length]);

  const activeZone = useMemo<ZoneItem | null>(() => {
    if (!zones.length) return null;
    return zones.find((z) => z.slug === activeZoneSlug) || zones[0];
  }, [zones, activeZoneSlug]);

  // Initialize / check device 24h Trial or VIP session
  useEffect(() => {
    TouristApi.checkDeviceSession(deviceId)
      .then((res) => setAccessStatus(res))
      .catch(() => {});

    void TouristApi.logAction({
      device_id: deviceId,
      action_type: "OPEN_APP",
      language_code: lang,
      details: `Opened VNGUIDE (${activeZoneSlug})`,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [deviceId]);

  // Fetch live temperature for the currently selected Zone coordinates
  useEffect(() => {
    const lat = activeZone?.center_lat ?? 10.7609;
    const lng = activeZone?.center_lng ?? 106.7037;
    fetch(
      `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lng}&current_weather=true`
    )
      .then((r) => r.json())
      .then((d) => {
        if (d?.current_weather?.temperature !== undefined) {
          setWeatherTemp(Math.round(d.current_weather.temperature));
        }
      })
      .catch(() => {});
  }, [activeZone?.center_lat, activeZone?.center_lng]);

  // Fetch POIs in the active language & active Zone
  const effectiveSlug = activeZone?.slug || activeZoneSlug;
  const { data: rawPois = [], isLoading: isLoadingPois } = useQuery({
    queryKey: ["tourist-pois", lang, effectiveSlug],
    queryFn: () => TouristApi.getPois(lang, effectiveSlug),
  });

  const pois = rawPois.map((p) => ensurePoiFullyLocalized(p, lang));

  // Global Geofence Radar Engine
  const { distancesByPoiId } = useGeofenceRadar(pois);

  const isMapScreen = location.pathname === "/";
  const isExploreScreen = location.pathname.startsWith("/explore");
  const isTourScreen = location.pathname.startsWith("/tours");

  const displayZoneTitle = useMemo(() => {
    if (!activeZone) return t.zoneSubtitle;
    const zLoc = localizeZone(activeZone, lang);
    return `${zLoc.province} • ${zLoc.name}`;
  }, [activeZone, lang, t.zoneSubtitle]);

  const filteredZones = useMemo(() => {
    const q = normalizeVietnamese(zoneSearch.trim());
    if (!q) return zones;
    return zones.filter(
      (z) =>
        normalizeVietnamese(z.name_vi).includes(q) ||
        normalizeVietnamese(z.name_en).includes(q) ||
        normalizeVietnamese(z.province).includes(q) ||
        z.slug.includes(q)
    );
  }, [zones, zoneSearch]);

  const handleSelectZone = (z: ZoneItem) => {
    setActiveZoneSlug(z.slug);
    setActiveTour(null);
    setZoneMenuOpen(false);
    setZoneSearch("");
    const nextParams = new URLSearchParams(searchParams);
    nextParams.set("zone", z.slug);
    nextParams.delete("tour");
    setSearchParams(nextParams, { replace: true });
    if (location.pathname.startsWith("/place/")) {
      navigate(`/?zone=${encodeURIComponent(z.slug)}`);
    }
  };

  const renderAccessBadge = () => {
    if (!accessStatus) return null;
    if (accessStatus.is_vip) {
      return (
        <button
          type="button"
          onClick={() => setPaywallOpen(true)}
          className="px-2 py-0.5 rounded-sm bg-[#1D4ED8] text-white border border-[#1D4ED8] text-[10px] font-bold tracking-wide cursor-pointer"
        >
          {t.vipPassLabel}
        </button>
      );
    }
    if (accessStatus.status === "EXPIRED") {
      return (
        <button
          type="button"
          onClick={() => setPaywallOpen(true)}
          className="px-2 py-0.5 rounded-sm bg-slate-100 text-slate-700 border border-slate-300 text-[10px] font-bold cursor-pointer"
        >
          {t.expiredLabel}
        </button>
      );
    }
    return (
      <button
        type="button"
        onClick={() => setPaywallOpen(true)}
        className="px-2 py-0.5 rounded-sm bg-blue-50 text-[#1D4ED8] border border-blue-200 text-[10px] font-bold cursor-pointer"
      >
        {t.trialLabel} • {formatTrialCountdown(accessStatus.seconds_remaining)}
      </button>
    );
  };

  return (
    <div className="h-dvh w-full flex flex-col bg-[#F8FAFC] text-slate-800 overflow-hidden">
      {/* Instant VIP Unlocked Notification Banner */}
      {vipToastVisible && (
        <div className="fixed top-14 left-1/2 -translate-x-1/2 z-50 bg-[#1D4ED8] text-white px-4 py-2 rounded-sm shadow-lg flex items-center gap-2 text-xs font-bold">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{t.paywallSuccessMsg}</span>
        </div>
      )}

      {/* Top Architectural Header — Pure Wordmark VNGUIDE + Searchable Zone Switcher */}
      <header className="h-12 px-3.5 bg-white border-b border-slate-200 flex items-center justify-between gap-2 shrink-0 z-30">
        <div className="min-w-0 relative flex flex-col justify-center">
          <div
            onClick={() => navigate(`/?zone=${encodeURIComponent(effectiveSlug)}`)}
            className="text-sm font-extrabold text-slate-800 tracking-wider leading-none cursor-pointer select-none"
          >
            VNGUIDE
          </div>

          <button
            type="button"
            onClick={() => setZoneMenuOpen((v) => !v)}
            className="mt-1 flex items-center gap-1 text-[10px] text-slate-600 hover:text-[#1D4ED8] font-semibold truncate cursor-pointer text-left"
          >
            <MapPin className="w-2.5 h-2.5 text-[#1D4ED8] shrink-0" />
            <span className="truncate max-w-[185px] sm:max-w-[300px]">
              {displayZoneTitle}
              {weatherTemp !== null ? ` • ${weatherTemp}°C` : ""}
            </span>
            <ChevronDown className="w-3 h-3 shrink-0 text-slate-400" />
          </button>

          {zoneMenuOpen && (
            <>
              <div
                className="fixed inset-0 z-40"
                onClick={() => setZoneMenuOpen(false)}
              />
              <div className="absolute left-0 top-11 w-80 max-w-[90vw] bg-white border border-slate-300 rounded-sm shadow-xl z-50 overflow-hidden">
                <div className="p-2 border-b border-slate-200 bg-slate-50">
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2" />
                    <input
                      value={zoneSearch}
                      onChange={(e) => setZoneSearch(e.target.value)}
                      placeholder="Tìm Tỉnh/Thành, Khu tham quan..."
                      className="w-full pl-8 pr-2.5 py-1.5 rounded-sm border border-slate-300 bg-white text-xs text-slate-800 outline-none focus:border-[#1D4ED8]"
                    />
                  </div>
                </div>
                <div className="max-h-64 overflow-y-auto divide-y divide-slate-100">
                  {filteredZones.map((z) => {
                    const isSelected = z.slug === effectiveSlug;
                    return (
                      <button
                        key={z.id}
                        type="button"
                        onClick={() => handleSelectZone(z)}
                        className={`w-full text-left px-3 py-2 flex items-center justify-between gap-2 text-xs cursor-pointer ${
                          isSelected
                            ? "bg-blue-50 border-l-4 border-l-[#1D4ED8]"
                            : "hover:bg-slate-50"
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="text-[10px] font-bold uppercase text-[#1D4ED8]">
                            {z.province}
                          </div>
                          <div className="font-bold text-slate-800 truncate">
                            {lang === "vi" ? z.name_vi : z.name_en || z.name_vi}
                          </div>
                        </div>
                        <span className="px-1.5 py-0.5 rounded-sm bg-slate-100 text-slate-600 font-mono text-[10px] font-bold shrink-0">
                          {z.poi_count} POI
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </>
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0 relative">
          {renderAccessBadge()}

          {/* Language Selector */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setLangMenuOpen((v) => !v)}
              className="px-2.5 py-1 rounded-sm border border-slate-200 bg-slate-50 hover:bg-slate-100 text-[11px] font-bold text-slate-700 cursor-pointer"
            >
              {lang.toUpperCase()}
            </button>

            {langMenuOpen && (
              <>
                <div
                  className="fixed inset-0 z-40"
                  onClick={() => setLangMenuOpen(false)}
                />
                <div className="absolute right-0 mt-1.5 w-32 bg-white border border-slate-200 rounded-sm shadow-lg z-50 py-1">
                  {LANGUAGE_OPTIONS.map((opt) => {
                    const selected = opt.code === lang;
                    return (
                      <button
                        key={opt.code}
                        type="button"
                        onClick={() => {
                          setLang(opt.code as SupportedLanguage);
                          setLangMenuOpen(false);
                        }}
                        className={`w-full px-3 py-1.5 text-left text-xs flex items-center justify-between cursor-pointer ${
                          selected
                            ? "bg-blue-50 text-[#1D4ED8] font-bold"
                            : "text-slate-700 hover:bg-slate-50 font-medium"
                        }`}
                      >
                        <span>{opt.label}</span>
                        <span className="font-mono text-[10px]">{opt.short}</span>
                      </button>
                    );
                  })}
                </div>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Main Content Viewport */}
      <main className="flex-1 overflow-y-auto relative flex flex-col">
        <Outlet
          context={
            {
              zones,
              activeZone,
              pois,
              isLoadingPois,
              distancesByPoiId,
            } satisfies TouristOutletContext
          }
        />
      </main>

      {/* Persistent Audio Strip on non-map tabs */}
      {!isMapScreen && activePoi && (
        <div className="bg-white border-t border-slate-200 px-3.5 py-2 flex items-center justify-between gap-3 shrink-0 z-20">
          <div
            onClick={() => navigate(`/place/${activePoi.id}`)}
            className="flex items-center gap-2.5 min-w-0 cursor-pointer"
          >
            <div className="w-7 h-7 rounded-sm bg-[#1D4ED8] flex items-end justify-center gap-0.5 pb-1.5 shrink-0">
              <span className={`w-0.5 bg-white ${isPlaying ? "vng-eq-1" : "h-1.5"}`} />
              <span className={`w-0.5 bg-white ${isPlaying ? "vng-eq-2" : "h-2.5"}`} />
              <span className={`w-0.5 bg-white ${isPlaying ? "vng-eq-3" : "h-1.5"}`} />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-bold text-slate-800 truncate">
                {activePoi.name}
              </div>
              <div className="text-[10px] text-slate-500 truncate">
                {isPlaying ? t.nowPlayingLabel : t.pausedLabel}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() =>
              void togglePlayPause(lang, deviceId, () => setPaywallOpen(true))
            }
            className="w-8 h-8 rounded-sm bg-[#1D4ED8] text-white flex items-center justify-center shrink-0 cursor-pointer"
          >
            {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
          </button>
        </div>
      )}

      {/* Crisp Angular Bottom Navigation */}
      <nav className="h-12 bg-white border-t border-slate-200 grid grid-cols-3 shrink-0 z-20">
        <button
          type="button"
          onClick={() => navigate(`/?zone=${encodeURIComponent(effectiveSlug)}`)}
          className={`flex flex-col items-center justify-center gap-0.5 border-t-2 transition cursor-pointer ${
            isMapScreen
              ? "border-[#1D4ED8] text-[#1D4ED8] bg-slate-50/70"
              : "border-transparent text-slate-500 hover:text-slate-700"
          }`}
        >
          <Navigation className="w-4 h-4" strokeWidth={2} />
          <span className="text-[10px] font-bold tracking-wide">{t.tabRadarMap}</span>
        </button>

        <button
          type="button"
          onClick={() => navigate("/explore")}
          className={`flex flex-col items-center justify-center gap-0.5 border-t-2 transition cursor-pointer ${
            isExploreScreen
              ? "border-[#1D4ED8] text-[#1D4ED8] bg-slate-50/70"
              : "border-transparent text-slate-500 hover:text-slate-700"
          }`}
        >
          <List className="w-4 h-4" strokeWidth={2} />
          <span className="text-[10px] font-bold tracking-wide">{t.tabDirectory}</span>
        </button>

        <button
          type="button"
          onClick={() => navigate("/tours")}
          className={`flex flex-col items-center justify-center gap-0.5 border-t-2 transition cursor-pointer ${
            isTourScreen
              ? "border-[#1D4ED8] text-[#1D4ED8] bg-slate-50/70"
              : "border-transparent text-slate-500 hover:text-slate-700"
          }`}
        >
          <Compass className="w-4 h-4" strokeWidth={2} />
          <span className="text-[10px] font-bold tracking-wide">{t.tabTrails}</span>
        </button>
      </nav>

      {/* Modals */}
      <QrWelcomeModal activeZone={activeZone} />
      <VipPaywallModal />
    </div>
  );
}
