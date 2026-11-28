import { useNavigate, useOutletContext } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Loader2, Lock } from "lucide-react";
import { resolveMediaUrl, TouristApi } from "@/api/client";
import type { TouristOutletContext } from "@/layouts/TouristLayout";
import { localizeTour, UI_DICT } from "@/i18n/translations";
import { useAudioStore } from "@/stores/useAudioStore";
import { useTouristStore } from "@/stores/useTouristStore";
import type { TourItem } from "@/types/domain";

export default function TrailsPage() {
  const navigate = useNavigate();
  const { activeZone, pois } = useOutletContext<TouristOutletContext>();

  const lang = useTouristStore((s) => s.lang);
  const activeZoneSlug = useTouristStore((s) => s.activeZoneSlug);
  const deviceId = useTouristStore((s) => s.deviceId);
  const accessStatus = useTouristStore((s) => s.accessStatus);
  const setActiveTour = useTouristStore((s) => s.setActiveTour);
  const setFocusedPoiId = useTouristStore((s) => s.setFocusedPoiId);
  const setPaywallOpen = useTouristStore((s) => s.setPaywallOpen);
  const unlockMobileAudio = useAudioStore((s) => s.unlockMobileAudio);

  const t = UI_DICT[lang];
  const zoneSlug = activeZone?.slug || activeZoneSlug;

  const { data: tours = [], isLoading } = useQuery({
    queryKey: ["tourist-tours", zoneSlug],
    queryFn: () => TouristApi.getTours(zoneSlug),
  });

  const localizedPoiNameMap = new Map(pois.map((p) => [p.id, p.name]));

  const handleSelectTour = (tour: TourItem) => {
    unlockMobileAudio();

    const canAccess = tour.is_premium
      ? Boolean(accessStatus?.can_access_premium_tours)
      : Boolean(accessStatus?.can_play_audio ?? true);

    if (!canAccess) {
      setPaywallOpen(true);
      return;
    }

    setActiveTour(tour);
    const firstPoiId = tour.stops[0]?.poi_id ?? null;
    if (firstPoiId) {
      setFocusedPoiId(firstPoiId);
    }

    void TouristApi.logAction({
      device_id: deviceId,
      action_type: "VIEW_TOUR",
      tour_id: tour.id,
      language_code: lang,
      details: `Started trail: ${tour.title_vi}`,
    });

    navigate("/");
  };

  if (isLoading) {
    return (
      <div className="flex-1 flex items-center justify-center p-8">
        <Loader2 className="w-6 h-6 animate-spin text-[#1D4ED8]" />
      </div>
    );
  }

  return (
    <div className="w-full max-w-2xl mx-auto p-4 space-y-4 pb-8">
      <div className="space-y-1">
        <h1 className="text-sm font-bold uppercase tracking-wider text-slate-800">
          {t.trailsHeader}
        </h1>
        <p className="text-xs text-slate-500">{t.trailsSubheader}</p>
      </div>

      <div className="space-y-3.5">
        {tours.map((tour) => {
          const { title, description } = localizeTour(tour, lang);
          const locked = tour.is_premium
            ? !accessStatus?.can_access_premium_tours
            : accessStatus?.status === "EXPIRED";

          return (
            <div
              key={tour.id}
              onClick={() => handleSelectTour(tour)}
              className={`cursor-pointer bg-white rounded-sm overflow-hidden shadow-sm transition ${
                tour.is_premium
                  ? "border-2 border-[#1D4ED8]"
                  : "border border-slate-200 hover:border-slate-300"
              }`}
            >
              {tour.cover_image_url && (
                <div className="h-36 w-full bg-slate-100 border-b border-slate-100 overflow-hidden">
                  <img
                    src={resolveMediaUrl(tour.cover_image_url)}
                    alt={title}
                    className="w-full h-full object-cover"
                  />
                </div>
              )}

              <div className="p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`px-2 py-0.5 rounded-sm text-[10px] font-bold uppercase tracking-wider ${
                      tour.is_premium
                        ? "bg-[#1D4ED8] text-white"
                        : "bg-slate-100 text-slate-700"
                    }`}
                  >
                    {tour.is_premium ? t.vipCuratedBadge : t.standardFreeBadge}
                  </span>

                  <span className="text-[11px] font-medium text-slate-400">
                    {t.stopsCount(tour.stops.length)} •{" "}
                    {t.minutesCount(tour.estimated_duration_min)}
                  </span>
                </div>

                <div className="space-y-1">
                  <h2 className="text-base font-bold text-slate-800 tracking-tight">
                    {title}
                  </h2>
                  <p className="text-xs text-slate-500 leading-relaxed">
                    {description}
                  </p>
                </div>

                {/* Ordered Stops Chain */}
                <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-slate-100 text-[11px] text-slate-700 font-medium">
                  {tour.stops.map((st, idx) => {
                    const stopName =
                      localizedPoiNameMap.get(st.poi_id) ||
                      st.poi?.name ||
                      `#${st.poi_id}`;
                    return (
                      <span key={st.id} className="inline-flex items-center gap-1">
                        <span className="px-1.5 py-0.5 rounded-sm bg-slate-100 font-mono text-[10px] font-bold text-[#1D4ED8]">
                          {String(idx + 1).padStart(2, "0")}
                        </span>
                        <span>{stopName}</span>
                        {idx < tour.stops.length - 1 && (
                          <span className="text-slate-300 px-0.5">→</span>
                        )}
                      </span>
                    );
                  })}
                </div>

                <div className="pt-1 flex items-center gap-1.5 text-xs font-bold text-[#1D4ED8]">
                  {locked && <Lock className="w-3.5 h-3.5 shrink-0" />}
                  <span>
                    {locked ? t.unlockVipTrailBtn : t.startTrailOnMapBtn}
                  </span>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
