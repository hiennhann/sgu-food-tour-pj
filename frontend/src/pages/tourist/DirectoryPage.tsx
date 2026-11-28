import { useMemo, useState } from "react";
import { useNavigate, useOutletContext } from "react-router-dom";
import { Search } from "lucide-react";
import { resolveMediaUrl } from "@/api/client";
import type { TouristOutletContext } from "@/layouts/TouristLayout";
import { UI_DICT } from "@/i18n/translations";
import { normalizeVietnamese } from "@/lib/geo";
import { useAudioStore } from "@/stores/useAudioStore";
import { useTouristStore } from "@/stores/useTouristStore";

export default function DirectoryPage() {
  const navigate = useNavigate();
  const { pois, distancesByPoiId } = useOutletContext<TouristOutletContext>();

  const lang = useTouristStore((s) => s.lang);
  const setFocusedPoiId = useTouristStore((s) => s.setFocusedPoiId);
  const unlockMobileAudio = useAudioStore((s) => s.unlockMobileAudio);

  const [query, setQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string>("ALL");

  const t = UI_DICT[lang];

  const categories = useMemo(() => {
    const unique = Array.from(new Set(pois.map((p) => p.category)));
    return unique;
  }, [pois]);

  const filtered = useMemo(() => {
    const q = normalizeVietnamese(query.trim());
    return pois.filter((p) => {
      if (selectedCategory !== "ALL" && p.category !== selectedCategory) {
        return false;
      }
      if (!q) return true;
      return (
        normalizeVietnamese(p.name).includes(q) ||
        normalizeVietnamese(p.original_name).includes(q) ||
        normalizeVietnamese(p.specialty).includes(q) ||
        normalizeVietnamese(p.address).includes(q)
      );
    });
  }, [pois, query, selectedCategory]);

  return (
    <div className="w-full max-w-2xl mx-auto p-4 space-y-3.5 pb-8">
      {/* Crisp Search Input */}
      <div className="relative">
        <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t.searchPlaceholder}
          className="w-full pl-9 pr-3 py-2 rounded-sm border border-slate-300 bg-white text-xs text-slate-800 placeholder-slate-400 outline-none focus:border-[#1D4ED8]"
        />
      </div>

      {/* Category Filter Strip */}
      <div className="flex gap-1.5 overflow-x-auto pb-1">
        <button
          type="button"
          onClick={() => setSelectedCategory("ALL")}
          className={`px-3 py-1.5 rounded-sm border text-[11px] font-bold whitespace-nowrap transition cursor-pointer ${
            selectedCategory === "ALL"
              ? "bg-[#1D4ED8] text-white border-[#1D4ED8]"
              : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
          }`}
        >
          {t.allCategories}
        </button>

        {categories.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setSelectedCategory(cat)}
            className={`px-3 py-1.5 rounded-sm border text-[11px] font-bold whitespace-nowrap transition cursor-pointer ${
              selectedCategory === cat
                ? "bg-[#1D4ED8] text-white border-[#1D4ED8]"
                : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* Directory List */}
      <div className="bg-white border border-slate-200 rounded-sm divide-y divide-slate-100 shadow-sm">
        {filtered.map((poi) => {
          const globalIdx = pois.findIndex((x) => x.id === poi.id) + 1;
          const dist = distancesByPoiId[poi.id];

          return (
            <div
              key={poi.id}
              onClick={() => navigate(`/place/${poi.id}`)}
              className="p-3 flex items-center justify-between gap-3 hover:bg-slate-50 transition cursor-pointer"
            >
              <div className="flex items-start gap-3 min-w-0">
                {poi.image_url ? (
                  <img
                    src={resolveMediaUrl(poi.image_url)}
                    alt={poi.name}
                    className="w-14 h-14 rounded-sm object-cover border border-slate-200 shrink-0"
                  />
                ) : (
                  <div className="w-14 h-14 rounded-sm bg-slate-100 border border-slate-200 shrink-0" />
                )}

                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="px-1.5 py-0.5 rounded-sm bg-blue-50 text-[#1D4ED8] font-mono text-[10px] font-extrabold shrink-0">
                      {String(globalIdx).padStart(2, "0")}
                    </span>
                    <span className="text-xs font-bold text-slate-800 truncate">
                      {poi.name}
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-600 truncate mt-0.5">
                    {poi.specialty}
                  </div>
                  <div className="text-[10px] text-slate-400 truncate mt-0.5">
                    {poi.address}
                    {dist !== undefined ? ` • ${dist}${t.metersUnit}` : ""}
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={(ev) => {
                  ev.stopPropagation();
                  unlockMobileAudio();
                  setFocusedPoiId(poi.id);
                  navigate("/");
                }}
                className="px-2.5 py-1.5 rounded-sm border border-[#1D4ED8] text-[#1D4ED8] hover:bg-blue-50 text-[10px] font-bold whitespace-nowrap shrink-0 cursor-pointer"
              >
                {t.viewOnMapBtn}
              </button>
            </div>
          );
        })}

        {filtered.length === 0 && (
          <div className="p-8 text-center text-xs text-slate-400">
            {t.noPlacesFound}
          </div>
        )}
      </div>
    </div>
  );
}
