import { ChangeEvent, FormEvent, useEffect, useMemo, useState } from "react";
import { useOutletContext } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowDown, ArrowUp, Loader2, Plus, Trash2, Upload } from "lucide-react";
import { AdminApi, resolveMediaUrl } from "@/api/client";
import ZoneSelectCombobox from "@/components/admin/ZoneSelectCombobox";
import type { AdminOutletContext } from "@/layouts/AdminLayout";
import { useAdminStore } from "@/stores/useAdminStore";
import type { TourItem } from "@/types/domain";

interface StopDraft {
  poi_id: number;
  dish_recommendation: string;
}

const EMPTY_TOURS: TourItem[] = [];

export default function AdminToursPage() {
  const queryClient = useQueryClient();
  const { zones } = useOutletContext<AdminOutletContext>();

  const manageZoneId = useAdminStore((s) => s.manageZoneId);
  const setManageZoneId = useAdminStore((s) => s.setManageZoneId);

  const activeZone = useMemo(
    () => zones.find((z) => z.id === manageZoneId) || zones[0] || null,
    [zones, manageZoneId]
  );

  const { data: tours = EMPTY_TOURS, isLoading } = useQuery({
    queryKey: ["admin-tours", activeZone?.id],
    queryFn: () => AdminApi.listTours(activeZone?.id ?? null),
    enabled: Boolean(activeZone),
  });

  const { data: zonePois = [] } = useQuery({
    queryKey: ["admin-pois", activeZone?.id],
    queryFn: () => AdminApi.listPois(activeZone?.id ?? null),
    enabled: Boolean(activeZone),
  });

  const [editingTourId, setEditingTourId] = useState<number | null>(null);
  const [titleVi, setTitleVi] = useState("");
  const [titleEn, setTitleEn] = useState("");
  const [descVi, setDescVi] = useState("");
  const [descEn, setDescEn] = useState("");
  const [coverUrl, setCoverUrl] = useState("");
  const [durationMin, setDurationMin] = useState(90);
  const [isPremium, setIsPremium] = useState(false);
  const [isActive, setIsActive] = useState(true);
  const [stops, setStops] = useState<StopDraft[]>([]);
  const [addPoiId, setAddPoiId] = useState<number>(0);
  const [uploadingCover, setUploadingCover] = useState(false);
  const [statusMsg, setStatusMsg] = useState("");

  const resetNewTour = () => {
    setEditingTourId(null);
    setTitleVi("");
    setTitleEn("");
    setDescVi("");
    setDescEn("");
    setCoverUrl("");
    setDurationMin(90);
    setIsPremium(false);
    setIsActive(true);
    setStops([]);
    setStatusMsg("");
  };

  useEffect(() => {
    if (zonePois.length > 0) {
      setAddPoiId(zonePois[0].id);
    } else {
      setAddPoiId(0);
    }
  }, [zonePois]);

  useEffect(() => {
    if (isLoading) return;
    if (tours.length > 0) {
      loadTourToForm(tours[0]);
    } else {
      resetNewTour();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeZone?.id, tours, isLoading]);

  const loadTourToForm = (t: TourItem) => {
    setEditingTourId(t.id);
    setTitleVi(t.title_vi);
    setTitleEn(t.title_en);
    setDescVi(t.description_vi);
    setDescEn(t.description_en);
    setCoverUrl(t.cover_image_url);
    setDurationMin(t.estimated_duration_min);
    setIsPremium(t.is_premium);
    setIsActive(t.is_active);
    setStops(
      t.stops.map((s) => ({
        poi_id: s.poi_id,
        dish_recommendation: s.dish_recommendation,
      }))
    );
    setStatusMsg("");
  };

  const handleUploadCover = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingCover(true);
    try {
      const res = await AdminApi.uploadImage(file);
      setCoverUrl(res.url);
    } finally {
      setUploadingCover(false);
    }
  };

  const addStop = () => {
    if (!addPoiId) return;
    setStops((prev) => [...prev, { poi_id: addPoiId, dish_recommendation: "" }]);
  };

  const moveStop = (index: number, dir: -1 | 1) => {
    const target = index + dir;
    if (target < 0 || target >= stops.length) return;
    const copy = [...stops];
    const [removed] = copy.splice(index, 1);
    copy.splice(target, 0, removed);
    setStops(copy);
  };

  const removeStop = (index: number) => {
    setStops((prev) => prev.filter((_, i) => i !== index));
  };

  const saveMutation = useMutation({
    mutationFn: async () => {
      const payload = {
        zone_id: activeZone?.id ?? null,
        title_vi: titleVi,
        title_en: titleEn,
        description_vi: descVi,
        description_en: descEn,
        cover_image_url: coverUrl,
        estimated_duration_min: durationMin,
        is_premium: isPremium,
        is_active: isActive,
        stops: stops.map((s, i) => ({
          poi_id: s.poi_id,
          stop_order: i + 1,
          dish_recommendation: s.dish_recommendation,
        })),
      };
      if (editingTourId) {
        return AdminApi.updateTour(editingTourId, payload);
      }
      return AdminApi.createTour(payload);
    },
    onSuccess: (saved) => {
      void queryClient.invalidateQueries({ queryKey: ["admin-tours"] });
      void queryClient.invalidateQueries({ queryKey: ["admin-zones"] });
      void queryClient.invalidateQueries({ queryKey: ["tourist-tours"] });
      setEditingTourId(saved.id);
      setStatusMsg(editingTourId ? "Đã cập nhật Hành trình." : "Đã tạo Hành trình mới.");
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (tourId: number) => AdminApi.deleteTour(tourId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["admin-tours"] });
      void queryClient.invalidateQueries({ queryKey: ["admin-zones"] });
      void queryClient.invalidateQueries({ queryKey: ["tourist-tours"] });
      resetNewTour();
      setStatusMsg("Đã xóa Hành trình.");
    },
  });

  const poiMap = useMemo(() => new Map(zonePois.map((p) => [p.id, p])), [zonePois]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    saveMutation.mutate();
  };

  return (
    <div className="space-y-4 text-xs">
      {/* Top Searchable Zone Combobox Bar */}
      <div className="bg-white border border-slate-200 rounded-sm p-3.5 flex flex-col md:flex-row md:items-center md:justify-between gap-3 shadow-2xs">
        <div className="flex flex-col md:flex-row md:items-center gap-2.5">
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 shrink-0">
            Lọc Hành trình theo Khu vực:
          </span>
          <ZoneSelectCombobox
            zones={zones}
            value={activeZone?.id ?? null}
            onChange={(zid) => {
              if (typeof zid === "number") setManageZoneId(zid);
            }}
            allowAll={false}
          />
        </div>

        <button
          type="button"
          onClick={resetNewTour}
          className="px-3 py-2 rounded-sm bg-[#1D4ED8] hover:bg-blue-800 text-white font-bold flex items-center gap-1.5 shrink-0 cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Tạo hành trình mới</span>
        </button>
      </div>

      {statusMsg && (
        <div className="p-2.5 rounded-sm bg-blue-50 border border-[#1D4ED8] text-slate-800 font-semibold">
          {statusMsg}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Left: Tours List */}
        <div className="lg:col-span-5 space-y-3">
          {isLoading && (
            <div className="bg-white border border-slate-200 rounded-sm p-8 flex justify-center">
              <Loader2 className="w-5 h-5 animate-spin text-[#1D4ED8]" />
            </div>
          )}

          {tours.map((t) => {
            const active = editingTourId === t.id;
            return (
              <div
                key={t.id}
                onClick={() => loadTourToForm(t)}
                className={`cursor-pointer bg-white rounded-sm p-4 space-y-2 transition shadow-2xs ${
                  active
                    ? "border-2 border-[#1D4ED8]"
                    : "border border-slate-200 hover:border-slate-300"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`px-2 py-0.5 rounded-sm text-[10px] font-bold uppercase ${
                      t.is_premium
                        ? "bg-[#1D4ED8] text-white"
                        : "bg-slate-100 text-slate-700"
                    }`}
                  >
                    {t.is_premium ? "HẠNG VIP" : "TIÊU CHUẨN • MIỄN PHÍ 24H"}
                  </span>
                  <div className="flex items-center gap-2">
                    <span className="text-slate-400">
                      {t.stops.length} trạm • {t.estimated_duration_min}p
                    </span>
                    <button
                      type="button"
                      onClick={(ev) => {
                        ev.stopPropagation();
                        if (window.confirm(`Xóa hành trình "${t.title_vi}"?`)) {
                          deleteMutation.mutate(t.id);
                        }
                      }}
                      className="text-slate-400 hover:text-slate-700 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <div className="text-sm font-bold text-slate-800">{t.title_vi}</div>
                <div className="text-slate-500 text-[11px] line-clamp-2">{t.description_vi}</div>

                <div className="pt-1.5 border-t border-slate-100 text-[11px] text-[#1D4ED8] font-semibold">
                  {t.stops
                    .map((s, idx) => `${String(idx + 1).padStart(2, "0")}. ${s.poi?.name || `#${s.poi_id}`}`)
                    .join(" → ") || "Chưa gắn trạm dừng"}
                </div>
              </div>
            );
          })}

          {!isLoading && tours.length === 0 && (
            <div className="bg-white border border-slate-200 rounded-sm p-8 text-center text-slate-400">
              Khu vực này chưa có tuyến hành trình nào. Hãy tạo hành trình đầu tiên ở khung bên phải!
            </div>
          )}
        </div>

        {/* Right: Tour Builder Form */}
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-7 bg-white border border-slate-200 border-t-4 border-t-[#1D4ED8] rounded-sm p-4 space-y-3.5 shadow-2xs"
        >
          <div className="font-bold uppercase tracking-wider text-[#1D4ED8]">
            {editingTourId ? `Chỉnh sửa Hành trình #${editingTourId}` : "Thiết Kế Tuyến Hành Trình Mới"}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-600 mb-1">Tên Hành trình (VI) *</label>
              <input
                required
                value={titleVi}
                onChange={(e) => setTitleVi(e.target.value)}
                className="w-full px-3 py-1.5 rounded-sm border border-slate-300 outline-none focus:border-[#1D4ED8]"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-600 mb-1">Tên Hành trình (EN)</label>
              <input
                value={titleEn}
                onChange={(e) => setTitleEn(e.target.value)}
                className="w-full px-3 py-1.5 rounded-sm border border-slate-300 outline-none focus:border-[#1D4ED8]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-600 mb-1">Mô tả (VI)</label>
              <textarea
                rows={2}
                value={descVi}
                onChange={(e) => setDescVi(e.target.value)}
                className="w-full px-3 py-1.5 rounded-sm border border-slate-300"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-600 mb-1">Mô tả (EN)</label>
              <textarea
                rows={2}
                value={descEn}
                onChange={(e) => setDescEn(e.target.value)}
                className="w-full px-3 py-1.5 rounded-sm border border-slate-300"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
            <div>
              <label className="block font-semibold text-slate-600 mb-1">Thời lượng (phút)</label>
              <input
                type="number"
                min={15}
                value={durationMin}
                onChange={(e) => setDurationMin(Number(e.target.value))}
                className="w-full px-3 py-1.5 rounded-sm border border-slate-300 font-mono"
              />
            </div>
            <div className="sm:col-span-2 flex items-center gap-2">
              <input
                value={coverUrl}
                onChange={(e) => setCoverUrl(e.target.value)}
                placeholder="URL ảnh bìa hành trình..."
                className="flex-1 px-3 py-1.5 rounded-sm border border-slate-300 font-mono text-[11px]"
              />
              <label className="px-3 py-1.5 rounded-sm border border-[#1D4ED8] text-[#1D4ED8] hover:bg-blue-50 font-bold flex items-center gap-1 shrink-0 cursor-pointer">
                {uploadingCover ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
                <span>Ảnh bìa</span>
                <input type="file" accept="image/*" onChange={handleUploadCover} className="hidden" />
              </label>
            </div>
          </div>

          {coverUrl && (
            <img
              src={resolveMediaUrl(coverUrl)}
              alt="Cover"
              className="h-24 w-44 object-cover rounded-sm border border-slate-200"
            />
          )}

          {/* Ordered Stops Sequencer */}
          <div className="border border-slate-200 rounded-sm p-3 space-y-2.5 bg-slate-50/60">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-bold uppercase tracking-wider text-slate-700">
                Chuỗi Trạm Dừng Theo Thứ Tự ({stops.length} trạm)
              </span>
              <div className="flex items-center gap-1.5">
                <select
                  value={addPoiId}
                  onChange={(e) => setAddPoiId(Number(e.target.value))}
                  className="px-2.5 py-1 rounded-sm border border-slate-300 bg-white text-xs"
                >
                  {zonePois.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={addStop}
                  disabled={!addPoiId}
                  className="px-2.5 py-1 rounded-sm bg-[#1D4ED8] text-white font-bold cursor-pointer disabled:opacity-50"
                >
                  + Thêm trạm
                </button>
              </div>
            </div>

            <div className="space-y-2">
              {stops.map((st, idx) => {
                const poi = poiMap.get(st.poi_id);
                return (
                  <div
                    key={`${st.poi_id}-${idx}`}
                    className="bg-white border border-slate-200 rounded-sm p-2.5 space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 font-bold text-slate-800">
                        <span className="px-1.5 py-0.5 rounded-sm bg-blue-50 text-[#1D4ED8] font-mono text-[10px]">
                          {String(idx + 1).padStart(2, "0")}
                        </span>
                        <span>{poi?.name || `POI #${st.poi_id}`}</span>
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => moveStop(idx, -1)}
                          className="p-1 border border-slate-200 rounded-sm hover:bg-slate-50 cursor-pointer"
                        >
                          <ArrowUp className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => moveStop(idx, 1)}
                          className="p-1 border border-slate-200 rounded-sm hover:bg-slate-50 cursor-pointer"
                        >
                          <ArrowDown className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => removeStop(idx)}
                          className="p-1 border border-slate-200 rounded-sm text-slate-400 hover:text-slate-700 cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    </div>

                    <input
                      value={st.dish_recommendation}
                      onChange={(e) => {
                        const val = e.target.value;
                        setStops((prev) =>
                          prev.map((item, i) =>
                            i === idx ? { ...item, dish_recommendation: val } : item
                          )
                        );
                      }}
                      placeholder="Gợi ý trải nghiệm / món nên thử tại trạm này..."
                      className="w-full px-2.5 py-1 rounded-sm border border-slate-200 text-[11px]"
                    />
                  </div>
                );
              })}

              {stops.length === 0 && (
                <div className="py-4 text-center text-slate-400">
                  Chọn POI phía trên và bấm "+ Thêm trạm" để dựng lộ trình dẫn đường trên Bản đồ Radar.
                </div>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
            <div className="flex items-center gap-4">
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={isPremium}
                  onChange={(e) => setIsPremium(e.target.checked)}
                  className="accent-[#1D4ED8]"
                />
                <span className="font-bold text-[#1D4ED8]">Hành trình Hạng VIP</span>
              </label>

              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={isActive}
                  onChange={(e) => setIsActive(e.target.checked)}
                  className="accent-[#1D4ED8]"
                />
                <span className="font-semibold text-slate-700">Đang mở</span>
              </label>
            </div>

            <button
              type="submit"
              disabled={saveMutation.isPending}
              className="px-4 py-2 rounded-sm bg-[#1D4ED8] hover:bg-blue-800 text-white font-bold flex items-center gap-1.5 cursor-pointer"
            >
              {saveMutation.isPending && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>{editingTourId ? "Lưu Hành trình" : "Tạo Hành trình"}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
