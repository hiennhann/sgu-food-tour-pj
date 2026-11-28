import { ChangeEvent, FormEvent, useEffect, useMemo, useRef, useState } from "react";
import { useOutletContext } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import maplibregl from "maplibre-gl";
import { Loader2, Plus, Search, Trash2, Upload } from "lucide-react";
import { AdminApi, resolveMediaUrl } from "@/api/client";
import ZoneSelectCombobox from "@/components/admin/ZoneSelectCombobox";
import type { AdminOutletContext } from "@/layouts/AdminLayout";
import { createGeoJsonCircle, normalizeVietnamese } from "@/lib/geo";
import { mountVietnamSovereignty } from "@/lib/vietnamMap";
import { useAdminStore } from "@/stores/useAdminStore";
import type { PoiAdminItem } from "@/types/domain";

const VOYAGER_LIGHT_STYLE =
  "https://basemaps.cartocdn.com/gl/voyager-gl-style/style.json";

const EMPTY_POIS: PoiAdminItem[] = [];

export default function AdminPoisPage() {
  const queryClient = useQueryClient();
  const { zones } = useOutletContext<AdminOutletContext>();

  const manageZoneId = useAdminStore((s) => s.manageZoneId);
  const setManageZoneId = useAdminStore((s) => s.setManageZoneId);

  const activeZone = useMemo(
    () => zones.find((z) => z.id === manageZoneId) || zones[0] || null,
    [zones, manageZoneId]
  );

  const { data: pois = EMPTY_POIS, isLoading } = useQuery({
    queryKey: ["admin-pois", activeZone?.id],
    queryFn: () => AdminApi.listPois(activeZone?.id ?? null),
    enabled: Boolean(activeZone),
  });

  const [search, setSearch] = useState("");
  const [editingPoiId, setEditingPoiId] = useState<number | null>(null);
  const [uploadingImg, setUploadingImg] = useState(false);
  const [statusMsg, setStatusMsg] = useState("");

  const [form, setForm] = useState({
    name: "",
    specialty: "",
    category: "Ốc & Hải sản",
    address: "",
    opening_hours: "16:00 - 01:00",
    price_range: "50.000đ - 180.000đ",
    latitude: 10.7609,
    longitude: 106.7037,
    radius: 32,
    priority: 5,
    image_url: "",
    description_vi: "",
    tts_script_vi: "",
    is_active: true,
  });

  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const markerRef = useRef<maplibregl.Marker | null>(null);
  const [mapReady, setMapReady] = useState(false);

  const resetToNewInZone = () => {
    setEditingPoiId(null);
    setForm({
      name: "",
      specialty: "",
      category: "Ốc & Hải sản",
      address: activeZone ? `${activeZone.province}` : "",
      opening_hours: "16:00 - 01:00",
      price_range: "50.000đ - 180.000đ",
      latitude: activeZone?.center_lat ?? 10.7609,
      longitude: activeZone?.center_lng ?? 106.7037,
      radius: 32,
      priority: 5,
      image_url: "",
      description_vi: "",
      tts_script_vi: "",
      is_active: true,
    });
  };

  // Auto-select first POI or reset coordinates when switching Zone
  useEffect(() => {
    if (!activeZone || isLoading) return;
    if (pois.length > 0) {
      selectPoiForEdit(pois[0]);
    } else {
      resetToNewInZone();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeZone?.id, pois, isLoading]);

  const selectPoiForEdit = (p: PoiAdminItem) => {
    setEditingPoiId(p.id);
    setForm({
      name: p.name,
      specialty: p.specialty,
      category: p.category,
      address: p.address,
      opening_hours: p.opening_hours,
      price_range: p.price_range,
      latitude: p.latitude,
      longitude: p.longitude,
      radius: p.radius,
      priority: p.priority,
      image_url: p.image_url,
      description_vi: p.description_vi,
      tts_script_vi: p.tts_script_vi,
      is_active: p.is_active,
    });
    setStatusMsg("");
  };

  // Initialize Interactive MapLibre Click-to-Pick Map
  useEffect(() => {
    const container = mapContainerRef.current;
    if (!container || mapRef.current) return;

    const map = new maplibregl.Map({
      container,
      style: VOYAGER_LIGHT_STYLE,
      center: [form.longitude, form.latitude],
      zoom: 16.8,
      attributionControl: false,
    });
    map.addControl(new maplibregl.NavigationControl({ showCompass: false }), "top-right");

    const resizeObserver = new ResizeObserver(() => {
      map.resize();
    });
    resizeObserver.observe(container);

    const marker = new maplibregl.Marker({ color: "#1D4ED8", draggable: true })
      .setLngLat([form.longitude, form.latitude])
      .addTo(map);

    marker.on("dragend", () => {
      const pos = marker.getLngLat();
      setForm((prev) => ({
        ...prev,
        latitude: Number(pos.lat.toFixed(5)),
        longitude: Number(pos.lng.toFixed(5)),
      }));
    });

    map.on("click", (e) => {
      const lat = Number(e.lngLat.lat.toFixed(5));
      const lng = Number(e.lngLat.lng.toFixed(5));
      marker.setLngLat([lng, lat]);
      setForm((prev) => ({ ...prev, latitude: lat, longitude: lng }));
    });

    let cleanupSovereignty: (() => void) | null = null;

    map.on("load", () => {
      cleanupSovereignty = mountVietnamSovereignty(map);

      map.addSource("picker-radius", {
        type: "geojson",
        data: { type: "FeatureCollection", features: [] },
      });
      map.addLayer({
        id: "picker-radius-fill",
        type: "fill",
        source: "picker-radius",
        paint: { "fill-color": "#1D4ED8", "fill-opacity": 0.14 },
      });
      map.addLayer({
        id: "picker-radius-line",
        type: "line",
        source: "picker-radius",
        paint: {
          "line-color": "#1D4ED8",
          "line-width": 2,
          "line-dasharray": [3, 2],
        },
      });
      setMapReady(true);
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
  }, []);

  // Sync Marker & Geofence Radius Ring whenever form.latitude / longitude / radius changes
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;

    markerRef.current?.setLngLat([form.longitude, form.latitude]);
    const src = map.getSource("picker-radius") as maplibregl.GeoJSONSource | undefined;
    src?.setData({
      type: "FeatureCollection",
      features: [
        {
          type: "Feature",
          properties: {},
          geometry: {
            type: "Polygon",
            coordinates: [
              createGeoJsonCircle(form.longitude, form.latitude, form.radius || 30),
            ],
          },
        },
      ],
    });
  }, [form.latitude, form.longitude, form.radius, mapReady]);

  // Fly map when switching POI or Zone
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;
    map.flyTo({
      center: [form.longitude, form.latitude],
      zoom: 17.0,
      duration: 650,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editingPoiId, activeZone?.id, mapReady]);

  const handleUploadImage = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingImg(true);
    setStatusMsg("");
    try {
      const res = await AdminApi.uploadImage(file);
      setForm((prev) => ({ ...prev, image_url: res.url }));
      setStatusMsg("Đã tải ảnh & nén chuẩn .webp thành công.");
    } catch {
      setStatusMsg("Lỗi tải ảnh (chấp nhận JPG, PNG, WEBP tối đa 5MB).");
    } finally {
      setUploadingImg(false);
    }
  };

  const saveMutation = useMutation({
    mutationFn: async () => {
      const payload = {
        ...form,
        zone_id: activeZone?.id ?? null,
      };
      if (editingPoiId) {
        return AdminApi.updatePoi(editingPoiId, payload);
      }
      return AdminApi.createPoi(payload);
    },
    onSuccess: (saved) => {
      void queryClient.invalidateQueries({ queryKey: ["admin-pois"] });
      void queryClient.invalidateQueries({ queryKey: ["admin-zones"] });
      void queryClient.invalidateQueries({ queryKey: ["tourist-pois"] });
      setEditingPoiId(saved.id);
      setStatusMsg(editingPoiId ? "Đã cập nhật Điểm đến (POI)." : "Đã tạo mới Điểm đến (POI).");
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (poiId: number) => AdminApi.deletePoi(poiId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["admin-pois"] });
      void queryClient.invalidateQueries({ queryKey: ["admin-zones"] });
      void queryClient.invalidateQueries({ queryKey: ["tourist-pois"] });
      resetToNewInZone();
      setStatusMsg("Đã xóa Điểm đến.");
    },
  });

  const filteredPois = useMemo(() => {
    const q = normalizeVietnamese(search.trim());
    if (!q) return pois;
    return pois.filter(
      (p) =>
        normalizeVietnamese(p.name).includes(q) ||
        normalizeVietnamese(p.specialty).includes(q) ||
        normalizeVietnamese(p.address).includes(q)
    );
  }, [pois, search]);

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
            Chọn Khu vực quản lý POI:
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
          onClick={() => {
            resetToNewInZone();
            if (activeZone) {
              mapRef.current?.flyTo({
                center: [activeZone.center_lng, activeZone.center_lat],
                zoom: 16.6,
                duration: 600,
              });
            }
          }}
          className="px-3 py-2 rounded-sm bg-[#1D4ED8] hover:bg-blue-800 text-white font-bold flex items-center gap-1.5 shrink-0 cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Thêm POI mới vào Zone này</span>
        </button>
      </div>

      {statusMsg && (
        <div className="p-2.5 rounded-sm bg-blue-50 border border-[#1D4ED8] text-slate-800 font-semibold">
          {statusMsg}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Left: POI List in Selected Zone */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-sm p-4 space-y-3 shadow-2xs flex flex-col">
          <div className="flex items-center justify-between gap-2">
            <span className="font-bold uppercase tracking-wider text-slate-700 truncate">
              {activeZone ? `${activeZone.province} (${pois.length} POI)` : "Danh sách POI"}
            </span>
          </div>

          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Tìm tên quán, điểm đến, đặc sản..."
              className="w-full pl-8 pr-3 py-1.5 rounded-sm border border-slate-300 outline-none focus:border-[#1D4ED8]"
            />
          </div>

          <div className="divide-y divide-slate-100 max-h-[580px] overflow-y-auto">
            {isLoading && (
              <div className="py-10 flex justify-center">
                <Loader2 className="w-5 h-5 animate-spin text-[#1D4ED8]" />
              </div>
            )}

            {filteredPois.map((p, idx) => {
              const selected = editingPoiId === p.id;
              return (
                <div
                  key={p.id}
                  onClick={() => selectPoiForEdit(p)}
                  className={`py-2.5 px-2 flex items-center justify-between gap-2 rounded-sm cursor-pointer transition ${
                    selected ? "bg-blue-50/80 border-l-2 border-[#1D4ED8]" : "hover:bg-slate-50"
                  }`}
                >
                  <div className="min-w-0">
                    <div className="font-bold text-slate-800 truncate">
                      {String(idx + 1).padStart(2, "0")}. {p.name}
                    </div>
                    <div className="text-[11px] text-slate-500 truncate">
                      Bán kính: {p.radius}m • Ưu tiên: {p.priority} • {p.translations.length + 1} ngôn ngữ
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <span
                      className={`px-2 py-0.5 rounded-sm border text-[10px] font-bold ${
                        selected
                          ? "border-[#1D4ED8] text-[#1D4ED8] bg-white"
                          : "border-slate-200 text-slate-600"
                      }`}
                    >
                      {selected ? "Đang chọn" : "Sửa"}
                    </span>
                    <button
                      type="button"
                      onClick={(ev) => {
                        ev.stopPropagation();
                        if (window.confirm(`Xóa điểm đến "${p.name}"?`)) {
                          deleteMutation.mutate(p.id);
                        }
                      }}
                      className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}

            {!isLoading && filteredPois.length === 0 && (
              <div className="py-10 text-center text-slate-400">
                Chưa có điểm đến nào trong Khu vực này. Bấm "+ Thêm POI mới" để tạo!
              </div>
            )}
          </div>
        </div>

        {/* Right: Interactive Map Picker + Full POI Form */}
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-7 bg-white border border-slate-200 border-t-4 border-t-[#1D4ED8] rounded-sm p-4 space-y-3.5 shadow-2xs"
        >
          <div className="flex items-center justify-between">
            <span className="font-bold uppercase tracking-wider text-[#1D4ED8]">
              {editingPoiId
                ? `Chỉnh sửa Điểm đến #${editingPoiId}`
                : `Thêm Điểm đến Mới vào ${activeZone?.name_vi || ""}`}
            </span>
            <span className="font-mono text-[10px] text-slate-400">
              Click bản đồ hoặc kéo ghim xanh để lấy tọa độ
            </span>
          </div>

          {/* MapLibre Coordinate + Geofence Radius Ring Picker */}
          <div className="relative h-56 w-full rounded-sm border border-slate-300 overflow-hidden bg-[#E6EEF6]">
            <div ref={mapContainerRef} className="absolute inset-0 w-full h-full" />
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <div>
              <label className="block text-[10px] font-bold text-slate-500 mb-1">Vĩ độ (Lat)</label>
              <input
                type="number"
                step="any"
                required
                value={form.latitude}
                onChange={(e) => setForm({ ...form, latitude: Number(e.target.value) })}
                className="w-full px-2.5 py-1.5 rounded-sm border border-slate-300 font-mono"
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold text-slate-500 mb-1">Kinh độ (Lng)</label>
              <input
                type="number"
                step="any"
                required
                value={form.longitude}
                onChange={(e) => setForm({ ...form, longitude: Number(e.target.value) })}
                className="w-full px-2.5 py-1.5 rounded-sm border border-slate-300 font-mono"
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold text-slate-500 mb-1">
                Bán kính Radar: {form.radius}m
              </label>
              <input
                type="range"
                min={15}
                max={100}
                value={form.radius}
                onChange={(e) => setForm({ ...form, radius: Number(e.target.value) })}
                className="w-full accent-[#1D4ED8] mt-1.5"
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold text-slate-500 mb-1">Độ ưu tiên</label>
              <input
                type="number"
                min={1}
                max={20}
                value={form.priority}
                onChange={(e) => setForm({ ...form, priority: Number(e.target.value) })}
                className="w-full px-2.5 py-1.5 rounded-sm border border-slate-300 font-mono"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-600 mb-1">Tên Điểm đến / Quán *</label>
              <input
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="w-full px-3 py-1.5 rounded-sm border border-slate-300 outline-none focus:border-[#1D4ED8]"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-600 mb-1">Danh mục</label>
              <input
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
                placeholder="VD: Ốc & Hải sản, Di sản Văn hóa..."
                className="w-full px-3 py-1.5 rounded-sm border border-slate-300 outline-none focus:border-[#1D4ED8]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-600 mb-1">Điểm nhấn / Món đặc trưng</label>
              <input
                value={form.specialty}
                onChange={(e) => setForm({ ...form, specialty: e.target.value })}
                className="w-full px-3 py-1.5 rounded-sm border border-slate-300 outline-none focus:border-[#1D4ED8]"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-600 mb-1">Địa chỉ chi tiết</label>
              <input
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
                className="w-full px-3 py-1.5 rounded-sm border border-slate-300 outline-none focus:border-[#1D4ED8]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
            <div>
              <label className="block font-semibold text-slate-600 mb-1">Giờ mở cửa</label>
              <input
                value={form.opening_hours}
                onChange={(e) => setForm({ ...form, opening_hours: e.target.value })}
                className="w-full px-3 py-1.5 rounded-sm border border-slate-300"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-600 mb-1">Mức giá tham khảo</label>
              <input
                value={form.price_range}
                onChange={(e) => setForm({ ...form, price_range: e.target.value })}
                className="w-full px-3 py-1.5 rounded-sm border border-slate-300"
              />
            </div>
            <div>
              <label className="w-full px-3 py-1.5 rounded-sm border border-[#1D4ED8] text-[#1D4ED8] hover:bg-blue-50 font-bold flex items-center justify-center gap-1.5 cursor-pointer">
                {uploadingImg ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Upload className="w-3.5 h-3.5" />
                )}
                <span>Tải ảnh (.webp)</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleUploadImage}
                  className="hidden"
                />
              </label>
            </div>
          </div>

          {form.image_url && (
            <div className="flex items-center gap-3 p-2 bg-slate-50 border border-slate-200 rounded-sm">
              <img
                src={resolveMediaUrl(form.image_url)}
                alt="Preview"
                className="w-16 h-12 object-cover rounded-sm border border-slate-200"
              />
              <input
                value={form.image_url}
                onChange={(e) => setForm({ ...form, image_url: e.target.value })}
                className="flex-1 px-2.5 py-1 rounded-sm border border-slate-200 bg-white font-mono text-[11px]"
              />
            </div>
          )}

          <div>
            <label className="block font-semibold text-slate-600 mb-1">
              Giới thiệu ngắn (Tiếng Việt)
            </label>
            <textarea
              rows={2}
              value={form.description_vi}
              onChange={(e) => setForm({ ...form, description_vi: e.target.value })}
              className="w-full px-3 py-1.5 rounded-sm border border-slate-300 outline-none focus:border-[#1D4ED8]"
            />
          </div>

          <div>
            <label className="block font-semibold text-slate-600 mb-1">
              Kịch bản Thuyết minh Tự động TTS (Tiếng Việt gốc để AI dịch & đọc) *
            </label>
            <textarea
              rows={3}
              required
              value={form.tts_script_vi}
              onChange={(e) => setForm({ ...form, tts_script_vi: e.target.value })}
              placeholder="Chào mừng bạn đến với..."
              className="w-full px-3 py-1.5 rounded-sm border border-slate-300 outline-none focus:border-[#1D4ED8]"
            />
          </div>

          <div className="flex items-center justify-between pt-2 border-t border-slate-100">
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={form.is_active}
                onChange={(e) => setForm({ ...form, is_active: e.target.checked })}
                className="accent-[#1D4ED8]"
              />
              <span className="font-semibold text-slate-700">Kích hoạt trên Bản đồ Radar</span>
            </label>

            <button
              type="submit"
              disabled={saveMutation.isPending}
              className="px-4 py-2 rounded-sm bg-[#1D4ED8] hover:bg-blue-800 text-white font-bold flex items-center gap-1.5 cursor-pointer"
            >
              {saveMutation.isPending && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>{editingPoiId ? "Cập nhật Điểm đến" : "Lưu Điểm đến Mới"}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
