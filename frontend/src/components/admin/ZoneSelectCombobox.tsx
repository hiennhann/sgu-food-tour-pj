import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronDown, ChevronUp, Search } from "lucide-react";
import { normalizeVietnamese } from "@/lib/geo";
import type { ZoneItem } from "@/types/domain";

interface ZoneSelectComboboxProps {
  zones: ZoneItem[];
  value: number | "all" | null;
  onChange: (zoneId: number | "all") => void;
  allowAll?: boolean;
  totalOnlineOverride?: number;
  onlineByZoneId?: Record<number, number>;
  className?: string;
}

export default function ZoneSelectCombobox({
  zones,
  value,
  onChange,
  allowAll = false,
  totalOnlineOverride,
  onlineByZoneId,
  className = "w-full md:w-[440px]",
}: ZoneSelectComboboxProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const inputRef = useRef<HTMLInputElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (open) {
      window.setTimeout(() => inputRef.current?.focus(), 20);
    } else {
      setQuery("");
    }
  }, [open]);

  useEffect(() => {
    const handleClickOutside = (ev: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(ev.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const getOnline = (z: ZoneItem) =>
    onlineByZoneId && z.id in onlineByZoneId ? onlineByZoneId[z.id] : z.online_count;

  const totalOnline =
    totalOnlineOverride !== undefined
      ? totalOnlineOverride
      : zones.reduce((acc, z) => acc + getOnline(z), 0);

  const totalPois = zones.reduce((acc, z) => acc + z.poi_count, 0);

  const selectedZone = useMemo(
    () => (typeof value === "number" ? zones.find((z) => z.id === value) || null : null),
    [zones, value]
  );

  const filteredZones = useMemo(() => {
    const q = normalizeVietnamese(query.trim());
    if (!q) return zones;
    return zones.filter(
      (z) =>
        normalizeVietnamese(z.name_vi).includes(q) ||
        normalizeVietnamese(z.name_en).includes(q) ||
        normalizeVietnamese(z.province).includes(q) ||
        z.slug.toLowerCase().includes(q)
    );
  }, [zones, query]);

  const showAllOption = useMemo(() => {
    if (!allowAll) return false;
    const q = normalizeVietnamese(query.trim());
    if (!q) return true;
    return normalizeVietnamese("toàn quốc tất cả khu vực việt nam").includes(q);
  }, [allowAll, query]);

  const buttonText = useMemo(() => {
    if (value === "all" || (!selectedZone && allowAll)) {
      return `Toàn quốc — Tất cả ${zones.length} Khu vực (${totalOnline} online)`;
    }
    if (!selectedZone) {
      return zones.length > 0 ? "Chọn Khu vực (Zone)..." : "Chưa có Khu vực nào";
    }
    const online = getOnline(selectedZone);
    return `[${selectedZone.province}] ${selectedZone.name_vi} (${online} online • ${selectedZone.poi_count} POI)`;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value, selectedZone, allowAll, zones.length, totalOnline, onlineByZoneId]);

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="w-full px-3 py-2 rounded-sm border border-slate-300 bg-white hover:border-[#1D4ED8] flex items-center justify-between gap-2 text-xs transition shadow-2xs cursor-pointer"
      >
        <div className="flex items-center gap-2 min-w-0">
          <span className="px-1.5 py-0.5 rounded-sm bg-blue-50 text-[#1D4ED8] font-bold text-[10px] shrink-0">
            ZONE
          </span>
          <span className="font-bold text-slate-800 truncate">{buttonText}</span>
        </div>
        <span className="text-slate-400 text-[10px] flex items-center gap-1 shrink-0">
          {open ? (
            <>
              <ChevronUp className="w-3.5 h-3.5" />
              <span>Đóng</span>
            </>
          ) : (
            <>
              <ChevronDown className="w-3.5 h-3.5" />
              <span>Chọn Zone</span>
            </>
          )}
        </span>
      </button>

      {open && (
        <div className="absolute left-0 top-full mt-1 w-full bg-white border border-slate-300 rounded-sm shadow-xl z-50 overflow-hidden">
          <div className="p-2 border-b border-slate-200 bg-slate-50">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2" />
              <input
                ref={inputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Gõ tìm Tỉnh/Thành hoặc tên Khu vực (VD: Hội An, Hà Nội, Vĩnh Khánh...)"
                className="w-full pl-8 pr-2.5 py-1.5 rounded-sm border border-slate-300 bg-white text-xs text-slate-800 outline-none focus:border-[#1D4ED8]"
              />
            </div>
          </div>

          <div className="max-h-72 overflow-y-auto divide-y divide-slate-100">
            {showAllOption && (
              <button
                type="button"
                onClick={() => {
                  onChange("all");
                  setOpen(false);
                }}
                className={`w-full text-left px-3 py-2.5 flex items-center justify-between gap-2 text-xs hover:bg-blue-50/70 cursor-pointer ${
                  value === "all" ? "bg-blue-50 border-l-4 border-l-[#1D4ED8]" : ""
                }`}
              >
                <div className="min-w-0">
                  <div className="font-extrabold text-[#1D4ED8]">
                    Toàn quốc — Tất cả {zones.length} Khu vực
                  </div>
                  <div className="text-[11px] text-slate-500">
                    Tổng quan Bắc – Trung – Nam • {totalPois} điểm đến (POI)
                  </div>
                </div>
                <span className="px-2 py-0.5 rounded-sm bg-[#1D4ED8] text-white font-mono text-[10px] font-bold shrink-0">
                  {totalOnline} online
                </span>
              </button>
            )}

            {filteredZones.map((z) => {
              const isSelected = value === z.id;
              const online = getOnline(z);
              return (
                <button
                  key={z.id}
                  type="button"
                  onClick={() => {
                    onChange(z.id);
                    setOpen(false);
                  }}
                  className={`w-full text-left px-3 py-2 flex items-center justify-between gap-2 text-xs hover:bg-slate-50 cursor-pointer ${
                    isSelected ? "bg-blue-50 border-l-4 border-l-[#1D4ED8]" : ""
                  }`}
                >
                  <div className="min-w-0 pr-2">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="px-1.5 py-0.5 rounded-sm bg-slate-100 text-slate-600 text-[10px] font-bold">
                        {z.province}
                      </span>
                      <span className="font-bold text-slate-800 truncate">{z.name_vi}</span>
                      {!z.is_active && (
                        <span className="px-1.5 py-0.5 rounded-sm bg-slate-200 text-slate-600 text-[9px] font-bold">
                          TẠM ẨN
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-slate-400 mt-0.5 font-mono truncate">
                      /{z.slug} • {z.poi_count} POI • {z.tour_count} Tour
                    </div>
                  </div>

                  <span
                    className={`px-2 py-0.5 rounded-sm font-mono text-[10px] font-bold shrink-0 ${
                      online > 0
                        ? "bg-[#1D4ED8] text-white"
                        : "bg-blue-50 text-[#1D4ED8]"
                    }`}
                  >
                    {online} khách
                  </span>
                </button>
              );
            })}

            {!showAllOption && filteredZones.length === 0 && (
              <div className="p-4 text-center text-xs text-slate-400">
                Không tìm thấy khu vực phù hợp với "{query}"
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
