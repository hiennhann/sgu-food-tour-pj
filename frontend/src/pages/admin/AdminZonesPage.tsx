import { FormEvent, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useOutletContext } from "react-router-dom";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import maplibregl from "maplibre-gl";
import { Loader2, Plus, Search, Trash2 } from "lucide-react";
import { AdminApi } from "@/api/client";
import type { AdminOutletContext } from "@/layouts/AdminLayout";
import { normalizeVietnamese } from "@/lib/geo";
import { mountVietnamSovereignty } from "@/lib/vietnamMap";
import { useAdminStore } from "@/stores/useAdminStore";
import type { ZoneItem } from "@/types/domain";

const VOYAGER_LIGHT_STYLE =
  "https://basemaps.cartocdn.com/gl/voyager-gl-style/style.json";

const CITY_PRESETS = [
  { label: "Hà Nội", province: "Hà Nội", lat: 21.0341, lng: 105.8523 },
  { label: "Hạ Long", province: "Quảng Ninh", lat: 20.9558, lng: 107.0452 },
  { label: "Huế", province: "Thừa Thiên Huế", lat: 16.4698, lng: 107.5786 },
  { label: "Đà Nẵng", province: "Đà Nẵng", lat: 16.0611, lng: 108.2275 },
  { label: "Hội An", province: "Quảng Nam", lat: 15.8771, lng: 108.326 },
  { label: "Nha Trang", province: "Khánh Hòa", lat: 12.2388, lng: 109.1967 },
  { label: "Đà Lạt", province: "Lâm Đồng", lat: 11.9428, lng: 108.4368 },
  { label: "TP.HCM", province: "TP. Hồ Chí Minh", lat: 10.7609, lng: 106.7037 },
  { label: "Cần Thơ", province: "Cần Thơ", lat: 10.0332, lng: 105.7875 },
  { label: "Phú Quốc", province: "Kiên Giang", lat: 10.2175, lng: 103.9592 },
];

function toSlug(str: string): string {
  return normalizeVietnamese(str)
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

const EMPTY_FORM = {
  slug: "",
  name_vi: "",
  name_en: "",
  province: "TP. Hồ Chí Minh",
  description_vi: "",
  description_en: "",
  center_lat: 10.7609,
  center_lng: 106.7037,
  default_zoom: 16.4,
  is_active: true,
};

export default function AdminZonesPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { zones } = useOutletContext<AdminOutletContext>();

  const setMonitorZoneId = useAdminStore((s) => s.setMonitorZoneId);
  const setManageZoneId = useAdminStore((s) => s.setManageZoneId);

  const [search, setSearch] = useState("");
  const [editingZoneId, setEditingZoneId] = useState<number | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [feedback, setFeedback] = useState("");

  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const markerRef = useRef<maplibregl.Marker | null>(null);

  const filteredZones = useMemo(() => {
    const q = normalizeVietnamese(search.trim());
    if (!q) return zones;
    return zones.filter(
      (z) =>
        normalizeVietnamese(z.name_vi).includes(q) ||
        normalizeVietnamese(z.name_en).includes(q) ||
        normalizeVietnamese(z.province).includes(q) ||
        z.slug.toLowerCase().includes(q)
    );
  }, [zones, search]);

  // Initialize Map Coordinate Picker when formOpen is active
  useEffect(() => {
    const container = mapContainerRef.current;
    if (!formOpen || !container) return;
    if (mapRef.current) {
      mapRef.current.remove();
      mapRef.current = null;
    }

    const map = new maplibregl.Map({
      container,
      style: VOYAGER_LIGHT_STYLE,
      center: [form.center_lng, form.center_lat],
      zoom: form.default_zoom || 15.5,
      attributionControl: false,
    });
    map.addControl(new maplibregl.NavigationControl({ showCompass: false }), "top-right");

    const resizeObserver = new ResizeObserver(() => {
      map.resize();
    });
    resizeObserver.observe(container);

    const marker = new maplibregl.Marker({ color: "#1D4ED8" })
      .setLngLat([form.center_lng, form.center_lat])
      .addTo(map);

    let cleanupSovereignty: (() => void) | null = null;

    map.on("load", () => {
      cleanupSovereignty = mountVietnamSovereignty(map);
      map.resize();
    });

    map.on("click", (e) => {
      const lat = Number(e.lngLat.lat.toFixed(5));
      const lng = Number(e.lngLat.lng.toFixed(5));
      const z = Number(map.getZoom().toFixed(1));
      marker.setLngLat([lng, lat]);
      setForm((prev) => ({
        ...prev,
        center_lat: lat,
        center_lng: lng,
        default_zoom: z,
      }));
    });

    mapRef.current = map;
    markerRef.current = marker;

    return () => {
      cleanupSovereignty?.();
      resizeObserver.disconnect();
      marker.remove();
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [formOpen, editingZoneId]);

  const saveMutation = useMutation({
    mutationFn: async () => {
      const payload = {
        ...form,
        slug: form.slug.trim() || toSlug(form.name_vi),
      };
      if (editingZoneId) {
        return AdminApi.updateZone(editingZoneId, payload);
      }
      return AdminApi.createZone(payload);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["admin-zones"] });
      void queryClient.invalidateQueries({ queryKey: ["tourist-zones"] });
      setFeedback(editingZoneId ? "Đã cập nhật Khu vực thành công." : "Đã tạo Khu vực mới thành công.");
      setFormOpen(false);
      setEditingZoneId(null);
    },
    onError: (err: unknown) => {
      const msg =
        (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail ||
        "Không thể lưu Khu vực. Vui lòng kiểm tra mã slug.";
      setFeedback(msg);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => AdminApi.deleteZone(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["admin-zones"] });
      void queryClient.invalidateQueries({ queryKey: ["tourist-zones"] });
      setFeedback("Đã xóa Khu vực.");
    },
  });

  const openCreate = () => {
    setEditingZoneId(null);
    setForm(EMPTY_FORM);
    setFormOpen(true);
    setFeedback("");
  };

  const openEdit = (z: ZoneItem) => {
    setEditingZoneId(z.id);
    setForm({
      slug: z.slug,
      name_vi: z.name_vi,
      name_en: z.name_en,
      province: z.province,
      description_vi: z.description_vi,
      description_en: z.description_en,
      center_lat: z.center_lat,
      center_lng: z.center_lng,
      default_zoom: z.default_zoom,
      is_active: z.is_active,
    });
    setFormOpen(true);
    setFeedback("");
  };

  const jumpPresetCity = (preset: (typeof CITY_PRESETS)[number]) => {
    setForm((prev) => ({
      ...prev,
      province: preset.province,
      center_lat: preset.lat,
      center_lng: preset.lng,
      default_zoom: 16.2,
    }));
    markerRef.current?.setLngLat([preset.lng, preset.lat]);
    mapRef.current?.flyTo({ center: [preset.lng, preset.lat], zoom: 16.2, duration: 700 });
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    saveMutation.mutate();
  };

  return (
    <div className="space-y-4 text-xs">
      {/* Header & Search */}
      <div className="bg-white border border-slate-200 rounded-sm p-4 flex flex-col md:flex-row md:items-center md:justify-between gap-3 shadow-2xs">
        <div>
          <div className="text-xs font-bold uppercase tracking-wider text-[#1D4ED8]">
            Quản Lý Khu Vực Tham Quan Toàn Quốc ({zones.length} Zones)
          </div>
          <div className="text-slate-500 mt-0.5">
            Mỗi Khu vực có tâm bản đồ riêng, danh sách Điểm đến (POI), Hành trình (Tours) và mã QR cổng vào độc lập.
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Tìm Tỉnh/Thành, tên Zone..."
              className="pl-8 pr-3 py-1.5 rounded-sm border border-slate-300 bg-white text-xs w-56 outline-none focus:border-[#1D4ED8]"
            />
          </div>
          <button
            type="button"
            onClick={openCreate}
            className="px-3 py-1.5 rounded-sm bg-[#1D4ED8] hover:bg-blue-800 text-white font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Tạo Khu vực mới</span>
          </button>
        </div>
      </div>

      {feedback && (
        <div className="p-3 rounded-sm bg-blue-50 border border-[#1D4ED8] text-xs font-semibold text-slate-800">
          {feedback}
        </div>
      )}

      {/* Create / Edit Zone Form with Interactive Map Picker */}
      {formOpen && (
        <form
          onSubmit={handleSubmit}
          className="bg-white border border-slate-200 border-t-4 border-t-[#1D4ED8] rounded-sm p-4 space-y-4 shadow-md"
        >
          <div className="flex items-center justify-between border-b border-slate-100 pb-2">
            <span className="text-xs font-bold uppercase tracking-wider text-[#1D4ED8]">
              {editingZoneId ? "Chỉnh sửa Khu vực (Zone)" : "Thêm Khu vực Tham quan Mới"}
            </span>
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="text-slate-500 hover:text-slate-800 font-bold cursor-pointer"
            >
              Đóng ✕
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div className="lg:col-span-6 space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">
                    Tỉnh / Thành phố *
                  </label>
                  <input
                    required
                    value={form.province}
                    onChange={(e) => setForm({ ...form, province: e.target.value })}
                    placeholder="VD: Quảng Nam, Hà Nội, TP. Hồ Chí Minh"
                    className="w-full px-3 py-1.5 rounded-sm border border-slate-300 outline-none focus:border-[#1D4ED8]"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">
                    Mã định danh QR (slug) *
                  </label>
                  <input
                    required
                    value={form.slug}
                    onChange={(e) => setForm({ ...form, slug: toSlug(e.target.value) })}
                    placeholder="VD: pho-co-hoi-an"
                    className="w-full px-3 py-1.5 rounded-sm border border-slate-300 font-mono outline-none focus:border-[#1D4ED8]"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-600 mb-1">
                  Tên Khu vực (Tiếng Việt) *
                </label>
                <input
                  required
                  value={form.name_vi}
                  onChange={(e) => {
                    const nameVi = e.target.value;
                    setForm((prev) => ({
                      ...prev,
                      name_vi: nameVi,
                      slug: editingZoneId ? prev.slug : toSlug(nameVi),
                    }));
                  }}
                  placeholder="VD: Phố Cổ Hội An & Chùa Cầu"
                  className="w-full px-3 py-1.5 rounded-sm border border-slate-300 outline-none focus:border-[#1D4ED8]"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-600 mb-1">
                  Tên Khu vực (Tiếng Anh)
                </label>
                <input
                  value={form.name_en}
                  onChange={(e) => setForm({ ...form, name_en: e.target.value })}
                  placeholder="VD: Hoi An Ancient Town"
                  className="w-full px-3 py-1.5 rounded-sm border border-slate-300 outline-none focus:border-[#1D4ED8]"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-600 mb-1">
                  Mô tả ngắn (Tiếng Việt)
                </label>
                <textarea
                  rows={2}
                  value={form.description_vi}
                  onChange={(e) => setForm({ ...form, description_vi: e.target.value })}
                  className="w-full px-3 py-1.5 rounded-sm border border-slate-300 outline-none focus:border-[#1D4ED8]"
                />
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 mb-1">
                    Vĩ độ tâm (Lat)
                  </label>
                  <input
                    type="number"
                    step="any"
                    required
                    value={form.center_lat}
                    onChange={(e) => setForm({ ...form, center_lat: Number(e.target.value) })}
                    className="w-full px-2.5 py-1.5 rounded-sm border border-slate-300 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 mb-1">
                    Kinh độ tâm (Lng)
                  </label>
                  <input
                    type="number"
                    step="any"
                    required
                    value={form.center_lng}
                    onChange={(e) => setForm({ ...form, center_lng: Number(e.target.value) })}
                    className="w-full px-2.5 py-1.5 rounded-sm border border-slate-300 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 mb-1">
                    Mức Zoom
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    min="8"
                    max="20"
                    required
                    value={form.default_zoom}
                    onChange={(e) => setForm({ ...form, default_zoom: Number(e.target.value) })}
                    className="w-full px-2.5 py-1.5 rounded-sm border border-slate-300 font-mono"
                  />
                </div>
              </div>

              <label className="inline-flex items-center gap-2 pt-1 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.is_active}
                  onChange={(e) => setForm({ ...form, is_active: e.target.checked })}
                  className="accent-[#1D4ED8]"
                />
                <span className="font-semibold text-slate-700">
                  Mở hiển thị Khu vực này cho Du khách
                </span>
              </label>
            </div>

            {/* Interactive Map Coordinate Picker */}
            <div className="lg:col-span-6 space-y-2">
              <div className="flex flex-wrap items-center gap-1">
                <span className="text-[10px] font-bold uppercase text-slate-500 mr-1">
                  Nhảy nhanh tới Tỉnh/TP:
                </span>
                {CITY_PRESETS.map((c) => (
                  <button
                    key={c.label}
                    type="button"
                    onClick={() => jumpPresetCity(c)}
                    className="px-2 py-0.5 rounded-sm border border-slate-200 bg-slate-50 hover:border-[#1D4ED8] hover:text-[#1D4ED8] text-[10px] font-semibold cursor-pointer"
                  >
                    {c.label}
                  </button>
                ))}
              </div>

              <div className="relative h-64 w-full rounded-sm border border-slate-300 overflow-hidden bg-[#E6EEF6]">
                <div ref={mapContainerRef} className="absolute inset-0 w-full h-full" />
              </div>
              <div className="text-[11px] text-slate-500">
                Click trực tiếp lên bản đồ để chọn chính xác tâm Khu vực tham quan.
              </div>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="px-4 py-2 rounded-sm border border-slate-300 text-slate-700 font-semibold cursor-pointer"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={saveMutation.isPending}
              className="px-4 py-2 rounded-sm bg-[#1D4ED8] hover:bg-blue-800 text-white font-bold flex items-center gap-1.5 cursor-pointer"
            >
              {saveMutation.isPending && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>{editingZoneId ? "Lưu thay đổi Khu vực" : "Tạo Khu vực"}</span>
            </button>
          </div>
        </form>
      )}

      {/* Nationwide Zones Table */}
      <div className="bg-white border border-slate-200 rounded-sm overflow-x-auto shadow-2xs">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase text-slate-500">
              <th className="p-3">Tỉnh / Thành</th>
              <th className="p-3">Tên Khu Vực (Zone)</th>
              <th className="p-3">Đường dẫn QR Cổng</th>
              <th className="p-3">Tâm Bản Đồ</th>
              <th className="p-3">Quy mô</th>
              <th className="p-3 text-right">Thao tác</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filteredZones.map((z) => (
              <tr key={z.id} className="hover:bg-slate-50/70">
                <td className="p-3 font-semibold text-slate-700 whitespace-nowrap">
                  {z.province}
                </td>
                <td className="p-3">
                  <div className="font-bold text-slate-800">{z.name_vi}</div>
                  {z.name_en && <div className="text-[11px] text-slate-400">{z.name_en}</div>}
                </td>
                <td className="p-3 font-mono text-[11px] text-[#1D4ED8] whitespace-nowrap">
                  /?zone={z.slug}
                </td>
                <td className="p-3 font-mono text-[11px] text-slate-500 whitespace-nowrap">
                  {z.center_lat.toFixed(4)}, {z.center_lng.toFixed(4)}
                </td>
                <td className="p-3 text-slate-600 whitespace-nowrap">
                  {z.poi_count} POI • {z.tour_count} Tour
                </td>
                <td className="p-3 text-right whitespace-nowrap space-x-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setMonitorZoneId(z.id);
                      navigate("/admin");
                    }}
                    className="px-2 py-1 rounded-sm border border-slate-200 hover:border-[#1D4ED8] text-slate-700 font-semibold cursor-pointer"
                  >
                    Giám sát
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setManageZoneId(z.id);
                      navigate("/admin/pois");
                    }}
                    className="px-2 py-1 rounded-sm bg-blue-50 text-[#1D4ED8] font-bold cursor-pointer"
                  >
                    POI →
                  </button>
                  <button
                    type="button"
                    onClick={() => openEdit(z)}
                    className="px-2 py-1 rounded-sm border border-slate-200 text-slate-700 hover:bg-slate-50 font-semibold cursor-pointer"
                  >
                    Sửa
                  </button>
                  {z.slug !== "vinh-khanh-q4" && (
                    <button
                      type="button"
                      onClick={() => {
                        if (window.confirm(`Xóa khu vực "${z.name_vi}"?`)) {
                          deleteMutation.mutate(z.id);
                        }
                      }}
                      className="p-1 rounded-sm border border-slate-200 text-slate-400 hover:text-slate-700 cursor-pointer align-middle"
                      title="Xóa Khu vực"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </td>
              </tr>
            ))}

            {filteredZones.length === 0 && (
              <tr>
                <td colSpan={6} className="p-8 text-center text-slate-400">
                  Không tìm thấy khu vực phù hợp.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
