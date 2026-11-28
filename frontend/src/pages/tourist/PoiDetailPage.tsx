import { useEffect } from "react";
import { useNavigate, useOutletContext, useParams, useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ExternalLink, Loader2, Pause, Play } from "lucide-react";
import { resolveMediaUrl, TouristApi } from "@/api/client";
import type { TouristOutletContext } from "@/layouts/TouristLayout";
import { ensurePoiFullyLocalized, UI_DICT } from "@/i18n/translations";
import { useAudioStore } from "@/stores/useAudioStore";
import { useTouristStore } from "@/stores/useTouristStore";

export default function PoiDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { zones, pois, isLoadingPois } = useOutletContext<TouristOutletContext>();

  const lang = useTouristStore((s) => s.lang);
  const deviceId = useTouristStore((s) => s.deviceId);
  const activeZoneSlug = useTouristStore((s) => s.activeZoneSlug);
  const setActiveZoneSlug = useTouristStore((s) => s.setActiveZoneSlug);
  const setPaywallOpen = useTouristStore((s) => s.setPaywallOpen);

  const activePoi = useAudioStore((s) => s.activePoi);
  const isPlaying = useAudioStore((s) => s.isPlaying);
  const isLoadingAudio = useAudioStore((s) => s.isLoading);
  const playPoi = useAudioStore((s) => s.playPoi);
  const togglePlayPause = useAudioStore((s) => s.togglePlayPause);
  const unlockMobileAudio = useAudioStore((s) => s.unlockMobileAudio);

  const t = UI_DICT[lang];
  const poiId = Number(id);
  const poiIndex = pois.findIndex((p) => p.id === poiId);
  const inZonePoi = poiIndex >= 0 ? pois[poiIndex] : null;

  // Fallback fetch if visitor scanned a table QR belonging to a different Zone
  const { data: fetchedPoi, isLoading: isFetchingSingle } = useQuery({
    queryKey: ["tourist-single-poi", poiId, lang],
    queryFn: () => TouristApi.getPoiById(poiId, lang),
    enabled: !isLoadingPois && !inZonePoi && Number.isFinite(poiId) && poiId > 0,
  });

  const poi = inZonePoi || (fetchedPoi ? ensurePoiFullyLocalized(fetchedPoi, lang) : null);

  // Automatically switch activeZoneSlug if scanned POI belongs to another Zone
  useEffect(() => {
    if (poi?.zone_id && zones.length > 0) {
      const targetZone = zones.find((z) => z.id === poi.zone_id);
      if (targetZone && targetZone.slug !== activeZoneSlug) {
        setActiveZoneSlug(targetZone.slug);
      }
    }
  }, [poi?.zone_id, zones, activeZoneSlug, setActiveZoneSlug]);

  // Support table QR direct entry (?autoplay=1)
  useEffect(() => {
    if (poi && searchParams.get("autoplay") === "1" && activePoi?.id !== poi.id) {
      void playPoi(poi, lang, deviceId, {
        isAuto: false,
        onPaywallRequired: () => setPaywallOpen(true),
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [poi?.id]);

  if (isLoadingPois || isFetchingSingle) {
    return (
      <div className="flex-1 flex items-center justify-center p-8 text-slate-400">
        <Loader2 className="w-6 h-6 animate-spin text-[#1D4ED8]" />
      </div>
    );
  }

  if (!poi) {
    return (
      <div className="p-6 max-w-xl mx-auto text-center space-y-3">
        <p className="text-sm text-slate-500">{t.noPlacesFound}</p>
        <button
          type="button"
          onClick={() => navigate("/")}
          className="px-3 py-1.5 rounded-sm bg-[#1D4ED8] text-white text-xs font-bold cursor-pointer"
        >
          {t.backToRadarMap}
        </button>
      </div>
    );
  }

  const isThisPlaying = activePoi?.id === poi.id && isPlaying;
  const isThisLoading = activePoi?.id === poi.id && isLoadingAudio;

  const handleAudioClick = () => {
    unlockMobileAudio();
    if (activePoi?.id === poi.id) {
      void togglePlayPause(lang, deviceId, () => setPaywallOpen(true));
    } else {
      void playPoi(poi, lang, deviceId, {
        isAuto: false,
        onPaywallRequired: () => setPaywallOpen(true),
      });
    }
  };

  const handleOpenGoogleMaps = () => {
    const url = `https://www.google.com/maps/dir/?api=1&destination=${poi.latitude},${poi.longitude}`;
    window.open(url, "_blank", "noopener,noreferrer");
  };

  return (
    <div className="w-full max-w-2xl mx-auto p-4 space-y-3.5 pb-8">
      <button
        type="button"
        onClick={() => navigate("/")}
        className="px-3 py-1.5 rounded-sm border border-slate-200 bg-white text-slate-700 text-xs font-semibold hover:bg-slate-50 transition cursor-pointer"
      >
        {t.backToRadarMap}
      </button>

      {/* Main Architectural Info Card */}
      <div className="bg-white border border-slate-200 border-t-4 border-t-[#1D4ED8] rounded-sm overflow-hidden shadow-sm">
        {poi.image_url && (
          <div className="h-48 sm:h-56 w-full bg-slate-100 border-b border-slate-100 overflow-hidden">
            <img
              src={resolveMediaUrl(poi.image_url)}
              alt={poi.name}
              className="w-full h-full object-cover"
            />
          </div>
        )}

        <div className="p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span className="px-2 py-0.5 rounded-sm bg-blue-50 text-[#1D4ED8] text-[10px] font-bold uppercase tracking-wider">
              {poi.category}
            </span>
            <span className="text-[11px] font-mono font-bold text-slate-400">
              {t.stopLabel} #{String(poiIndex + 1).padStart(2, "0")}
            </span>
          </div>

          <h1 className="text-lg font-bold text-slate-800 tracking-tight">
            {poi.name}
          </h1>

          <div className="text-xs text-slate-500 space-y-1.5 pt-2 border-t border-slate-100">
            <div>
              {t.addressLabel}:{" "}
              <span className="text-slate-800 font-medium">{poi.address}</span>
            </div>
            <div>
              {t.openingHoursLabel}:{" "}
              <span className="text-slate-800 font-medium">{poi.opening_hours}</span>
              {" • "}
              {t.priceRangeLabel}:{" "}
              <span className="text-slate-800 font-medium">{poi.price_range}</span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-2">
            <button
              type="button"
              onClick={handleAudioClick}
              className="py-2.5 px-4 rounded-sm bg-[#1D4ED8] hover:bg-blue-800 text-white text-xs font-bold flex items-center justify-center gap-2 transition cursor-pointer"
            >
              {isThisLoading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>{t.loadingAudioLabel}</span>
                </>
              ) : isThisPlaying ? (
                <>
                  <Pause className="w-4 h-4" />
                  <span>{t.pauseAudioBtn}</span>
                </>
              ) : (
                <>
                  <Play className="w-4 h-4" />
                  <span>{t.playAudioBtn}</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleOpenGoogleMaps}
              className="py-2.5 px-4 rounded-sm border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold flex items-center justify-center gap-2 transition cursor-pointer"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>{t.openGoogleMapsBtn}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Signature Dishes */}
      {poi.specialty && (
        <div className="bg-white border border-slate-200 rounded-sm p-4 space-y-1 shadow-sm">
          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
            {t.signatureDishesLabel}
          </div>
          <div className="text-xs font-bold text-slate-800 leading-relaxed">
            {poi.specialty}
          </div>
        </div>
      )}

      {/* Description */}
      {poi.description && (
        <div className="bg-white border border-slate-200 rounded-sm p-4 space-y-1.5 shadow-sm">
          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
            {t.aboutPlaceLabel}
          </div>
          <p className="text-xs text-slate-600 leading-relaxed">{poi.description}</p>
        </div>
      )}

      {/* Full Audio Transcript */}
      <div className="bg-white border border-slate-200 rounded-sm p-4 space-y-2 shadow-sm">
        <div className="flex items-center justify-between border-b border-slate-100 pb-2">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
            {t.transcriptLabel} ({lang.toUpperCase()})
          </span>
          <span className="text-[10px] font-bold text-[#1D4ED8]">
            {t.neuralVoiceTag}
          </span>
        </div>
        <p className="text-xs leading-relaxed text-slate-700">{poi.tts_script}</p>
      </div>
    </div>
  );
}
