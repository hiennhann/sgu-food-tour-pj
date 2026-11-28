import { useEffect, useState } from "react";
import { Outlet, useLocation, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Compass, List, Navigation, Pause, Play, CheckCircle2 } from "lucide-react";
import { TouristApi } from "@/api/client";
import QrWelcomeModal from "@/components/tourist/QrWelcomeModal";
import VipPaywallModal from "@/components/tourist/VipPaywallModal";
import { useGeofenceRadar } from "@/hooks/useGeofenceRadar";
import { useTouristRealtime } from "@/hooks/useTouristRealtime";
import {
  ensurePoiFullyLocalized,
  LANGUAGE_OPTIONS,
  UI_DICT,
} from "@/i18n/translations";
import { useAudioStore } from "@/stores/useAudioStore";
import { useTouristStore } from "@/stores/useTouristStore";
import type { PoiLocalized, SupportedLanguage } from "@/types/domain";

export interface TouristOutletContext {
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

  const deviceId = useTouristStore((s) => s.deviceId);
  const lang = useTouristStore((s) => s.lang);
  const setLang = useTouristStore((s) => s.setLang);
  const accessStatus = useTouristStore((s) => s.accessStatus);
  const setAccessStatus = useTouristStore((s) => s.setAccessStatus);
  const setPaywallOpen = useTouristStore((s) => s.setPaywallOpen);
  const vipToastVisible = useTouristStore((s) => s.vipToastVisible);

  const activePoi = useAudioStore((s) => s.activePoi);
  const isPlaying = useAudioStore((s) => s.isPlaying);
  const togglePlayPause = useAudioStore((s) => s.togglePlayPause);

  const [weatherTemp, setWeatherTemp] = useState<number | null>(null);
  const [langMenuOpen, setLangMenuOpen] = useState(false);

  const t = UI_DICT[lang];

  // Connect live WebSocket for Heatmap & Instant VIP Unlock
  useTouristRealtime();

  // Initialize / check device 24h Trial or VIP session
  useEffect(() => {
    TouristApi.checkDeviceSession(deviceId)
      .then((res) => setAccessStatus(res))
      .catch(() => {});

    void TouristApi.logAction({
      device_id: deviceId,
      action_type: "OPEN_APP",
      language_code: lang,
      details: "Opened VNGUIDE WebApp",
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [deviceId]);

  // Fetch HCMC live temperature (non-blocking)
  useEffect(() => {
    fetch(
      "https://api.open-meteo.com/v1/forecast?latitude=10.7613&longitude=106.7029&current_weather=true"
    )
      .then((r) => r.json())
      .then((d) => {
        if (d?.current_weather?.temperature !== undefined) {
          setWeatherTemp(Math.round(d.current_weather.temperature));
        }
      })
      .catch(() => {});
  }, []);

  // Fetch POIs in the active language and ensure 100% localized fields
  const { data: rawPois = [], isLoading: isLoadingPois } = useQuery({
    queryKey: ["tourist-pois", lang],
    queryFn: () => TouristApi.getPois(lang),
  });

  const pois = rawPois.map((p) => ensurePoiFullyLocalized(p, lang));

  // Global Geofence Radar Engine
  const { distancesByPoiId } = useGeofenceRadar(pois);

  const isMapScreen = location.pathname === "/";
  const isExploreScreen = location.pathname.startsWith("/explore");
  const isTourScreen = location.pathname.startsWith("/tours");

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

      {/* Top Architectural Header — Pure Wordmark VNGUIDE without logo icon */}
      <header className="h-12 px-3.5 bg-white border-b border-slate-200 flex items-center justify-between shrink-0 z-30">
        <div
          onClick={() => navigate("/")}
          className="min-w-0 cursor-pointer select-none"
        >
          <div className="text-sm font-extrabold text-slate-800 tracking-wider leading-none">
            VNGUIDE
          </div>
          <div className="text-[10px] text-slate-500 font-medium truncate mt-1">
            {t.zoneSubtitle}
            {weatherTemp !== null ? ` • ${weatherTemp}°C` : ""}
          </div>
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
        <Outlet context={{ pois, isLoadingPois, distancesByPoiId } satisfies TouristOutletContext} />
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
          onClick={() => navigate("/")}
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
      <QrWelcomeModal />
      <VipPaywallModal />
    </div>
  );
}
