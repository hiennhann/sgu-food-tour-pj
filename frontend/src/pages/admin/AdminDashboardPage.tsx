import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useOutletContext } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import maplibregl from "maplibre-gl";
import { ArrowLeft, BarChart3, CheckCircle2 } from "lucide-react";
import { AdminApi } from "@/api/client";
import ZoneSelectCombobox from "@/components/admin/ZoneSelectCombobox";
import type { AdminOutletContext } from "@/layouts/AdminLayout";
import { createGeoJsonCircle } from "@/lib/geo";
import { mountVietnamSovereignty, VIETNAM_FULL_BOUNDS } from "@/lib/vietnamMap";
import { useAdminStore } from "@/stores/useAdminStore";
import type { PoiAdminItem } from "@/types/domain";

const VOYAGER_LIGHT_STYLE =
  "https://basemaps.cartocdn.com/gl/voyager-gl-style/style.json";

const VIETNAM_CENTER: [number, number] = [108.8, 15.6];
const VIETNAM_ZOOM = 4.6;
const EMPTY_POIS: PoiAdminItem[] = [];

export default function AdminDashboardPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { zones } = useOutletContext<AdminOutletContext>();

  const monitorZoneId = useAdminStore((s) => s.monitorZoneId);
  const setMonitorZoneId = useAdminStore((s) => s.setMonitorZoneId);
  const setManageZoneId = useAdminStore((s) => s.setManageZoneId);
  const onlineCount = useAdminStore((s) => s.onlineCount);
  const onlineDevices = useAdminStore((s) => s.onlineDevices);
  const liveHeatmap = useAdminStore((s) => s.liveHeatmap);

  const [mapReady, setMapReady] = useState(false);
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const markersRef = useRef<maplibregl.Marker[]>([]);

  const selectedZone = useMemo(
    () =>
      typeof monitorZoneId === "number"
        ? zones.find((z) => z.id === monitorZoneId) || null
        : null,
    [zones, monitorZoneId]
  );
  const isAll = monitorZoneId === "all" || !selectedZone;

  const { data: stats } = useQuery({
    queryKey: ["admin-stats", isAll ? "all" : selectedZone.id],
    queryFn: () => AdminApi.getDashboardStats(isAll ? null : selectedZone.id),
    refetchInterval: 15000,
  });

  // Preload all POIs across all Zones once so switching Zone renders every POI point in 0ms
  const { data: allPois = EMPTY_POIS } = useQuery({
    queryKey: ["admin-all-monitor-pois"],
    queryFn: () => AdminApi.listPois(null),
    refetchInterval: 15000,
  });

  const currentZonePois = useMemo(() => {
    if (isAll || !selectedZone) return EMPTY_POIS;
    return allPois.filter((p) => p.zone_id === selectedZone.id);
  }, [isAll, selectedZone, allPois]);

  const approveMutation = useMutation({
    mutationFn: (deviceId: string) =>
      AdminApi.approveDeviceVip(deviceId, "Duyệt nhanh trên Bảng Giám sát Trực tiếp"),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["admin-stats"] });
      void queryClient.invalidateQueries({ queryKey: ["admin-devices"] });
    },
  });

  const onlineByZoneId = useMemo(() => {
    const counts: Record<number, number> = {};
    for (const d of onlineDevices) {
      if (typeof d.zone_id === "number") {
        counts[d.zone_id] = (counts[d.zone_id] || 0) + 1;
      }
    }
    return counts;
  }, [onlineDevices]);

  const shownDevices = useMemo(() => {
    if (isAll) return onlineDevices;
    return onlineDevices.filter((d) => d.zone_id === selectedZone.id);
  }, [isAll, onlineDevices, selectedZone]);

  // Initialize MapLibre Live Monitor Map inside a dedicated static container + ResizeObserver
  useEffect(() => {
    const container = mapContainerRef.current;
    if (!container || mapRef.current) return;

    const map = new maplibregl.Map({
      container,
      style: VOYAGER_LIGHT_STYLE,
      center: VIETNAM_CENTER,
      zoom: VIETNAM_ZOOM,
      attributionControl: false,
    });

    map.addControl(new maplibregl.NavigationControl({ showCompass: false }), "top-right");

    const resizeObserver = new ResizeObserver(() => {
      map.resize();
    });
    resizeObserver.observe(container);

    let cleanupSovereignty: (() => void) | null = null;

    map.on("load", () => {
      cleanupSovereignty = mountVietnamSovereignty(map);

      map.addSource("monitor-corridor", {
        type: "geojson",
        data: { type: "FeatureCollection", features: [] },
      });
      map.addLayer({
        id: "monitor-corridor-casing",
        type: "line",
        source: "monitor-corridor",
        paint: {
          "line-color": "#1D4ED8",
          "line-opacity": 0.16,
          "line-width": 12,
        },
      });
      map.addLayer({
        id: "monitor-corridor-dashed",
        type: "line",
        source: "monitor-corridor",
        paint: {
          "line-color": "#1D4ED8",
          "line-opacity": 0.75,
          "line-width": 2.2,
          "line-dasharray": [2, 2],
        },
      });

      map.addSource("monitor-heat", {
        type: "geojson",
        data: { type: "FeatureCollection", features: [] },
      });
      map.addLayer({
        id: "monitor-heat-layer",
        type: "heatmap",
        source: "monitor-heat",
        paint: {
          "heatmap-weight": ["coalesce", ["get", "weight"], 1],
          "heatmap-intensity": 1.3,
          "heatmap-radius": 34,
          "heatmap-opacity": 0.58,
          "heatmap-color": [
            "interpolate",
            ["linear"],
            ["heatmap-density"],
            0,
            "rgba(37,99,235,0)",
            0.35,
            "rgba(96,165,250,0.35)",
            0.7,
            "rgba(37,99,235,0.58)",
            1,
            "rgba(29,78,216,0.85)",
          ],
        },
      });

      map.addSource("monitor-rings", {
        type: "geojson",
        data: { type: "FeatureCollection", features: [] },
      });
      map.addLayer({
        id: "monitor-rings-fill",
        type: "fill",
        source: "monitor-rings",
        paint: {
          "fill-color": "#1D4ED8",
          "fill-opacity": 0.1,
        },
      });
      map.addLayer({
        id: "monitor-rings-line",
        type: "line",
        source: "monitor-rings",
        paint: {
          "line-color": "#1D4ED8",
          "line-width": 1.6,
          "line-dasharray": [3, 2],
        },
      });

      map.addSource("monitor-poi-dots", {
        type: "geojson",
        data: { type: "FeatureCollection", features: [] },
      });
      map.addLayer({
        id: "monitor-poi-dots-halo",
        type: "circle",
        source: "monitor-poi-dots",
        paint: {
          "circle-radius": 9,
          "circle-color": "rgba(29, 78, 216, 0.20)",
        },
      });
      map.addLayer({
        id: "monitor-poi-dots-core",
        type: "circle",
        source: "monitor-poi-dots",
        paint: {
          "circle-radius": 5,
          "circle-color": "#1D4ED8",
          "circle-stroke-width": 2,
          "circle-stroke-color": "#FFFFFF",
        },
      });

      map.resize();
      setMapReady(true);
    });

    mapRef.current = map;

    return () => {
      cleanupSovereignty?.();
      resizeObserver.disconnect();
      markersRef.current.forEach((m) => m.remove());
      markersRef.current = [];
      map.remove();
      mapRef.current = null;
    };
  }, []);

  // Resize canvas & automatically fit all POI points in the selected Zone
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;

    map.resize();
    const raf = window.requestAnimationFrame(() => {
      map.resize();
      if (isAll) {
        map.fitBounds(VIETNAM_FULL_BOUNDS, {
          padding: { top: 28, bottom: 24, left: 26, right: 26 },
          maxZoom: 5.6,
          duration: 750,
        });
      } else if (selectedZone) {
        if (currentZonePois.length >= 2) {
          const bounds = new maplibregl.LngLatBounds();
          currentZonePois.forEach((p) => bounds.extend([p.longitude, p.latitude]));
          map.fitBounds(bounds, {
            padding: { top: 68, bottom: 54, left: 85, right: 85 },
            maxZoom: 17.2,
            duration: 750,
          });
        } else if (currentZonePois.length === 1) {
          map.flyTo({
            center: [currentZonePois[0].longitude, currentZonePois[0].latitude],
            zoom: selectedZone.default_zoom || 16.6,
            duration: 750,
          });
        } else {
          map.flyTo({
            center: [selectedZone.center_lng, selectedZone.center_lat],
            zoom: selectedZone.default_zoom || 16.3,
            duration: 750,
          });
        }
      }
    });

    return () => window.cancelAnimationFrame(raf);
  }, [isAll, selectedZone?.id, currentZonePois.length, mapReady]);

  // Update Map Markers, Exact Point Dots, Corridor, Geofence Rings & Live Tourist Dots
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;

    markersRef.current.forEach((m) => m.remove());
    markersRef.current = [];

    const heatSrc = map.getSource("monitor-heat") as maplibregl.GeoJSONSource | undefined;
    const ringSrc = map.getSource("monitor-rings") as maplibregl.GeoJSONSource | undefined;
    const dotSrc = map.getSource("monitor-poi-dots") as maplibregl.GeoJSONSource | undefined;
    const corridorSrc = map.getSource("monitor-corridor") as maplibregl.GeoJSONSource | undefined;

    const heatFeatures = liveHeatmap.gps_points
      .filter((pt) => isAll || pt.zone_id === selectedZone?.id)
      .map((pt) => ({
        type: "Feature" as const,
        properties: { weight: pt.weight || 1 },
        geometry: {
          type: "Point" as const,
          coordinates: [pt.longitude, pt.latitude],
        },
      }));
    heatSrc?.setData({ type: "FeatureCollection", features: heatFeatures });

    if (isAll) {
      ringSrc?.setData({ type: "FeatureCollection", features: [] });
      dotSrc?.setData({ type: "FeatureCollection", features: [] });
      corridorSrc?.setData({ type: "FeatureCollection", features: [] });

      zones.forEach((z) => {
        const zOnline = onlineByZoneId[z.id] || 0;
        const el = document.createElement("div");
        el.className = "cursor-pointer group";
        el.innerHTML = `
          <div class="px-2 py-0.5 rounded-sm border shadow-md flex items-center gap-1 transition group-hover:scale-105 ${
            zOnline > 0
              ? "bg-[#1D4ED8] text-white border-white"
              : "bg-white text-slate-800 border-[#1D4ED8]"
          }">
            <span class="text-[10px] font-bold whitespace-nowrap">${z.province}</span>
            <span class="px-1 rounded-sm text-[9px] font-mono font-extrabold ${
              zOnline > 0 ? "bg-blue-950/35 text-white" : "bg-blue-50 text-[#1D4ED8]"
            }">${zOnline}</span>
          </div>
        `;
        el.addEventListener("click", (ev) => {
          ev.stopPropagation();
          setMonitorZoneId(z.id);
        });

        const marker = new maplibregl.Marker({ element: el, anchor: "bottom" })
          .setLngLat([z.center_lng, z.center_lat])
          .addTo(map);
        markersRef.current.push(marker);
      });
    } else {
      const ringFeatures = currentZonePois.map((p) => ({
        type: "Feature" as const,
        properties: { id: p.id },
        geometry: {
          type: "Polygon" as const,
          coordinates: [createGeoJsonCircle(p.longitude, p.latitude, p.radius)],
        },
      }));
      ringSrc?.setData({ type: "FeatureCollection", features: ringFeatures });

      const pointFeatures = currentZonePois.map((p) => ({
        type: "Feature" as const,
        properties: { id: p.id, name: p.name },
        geometry: {
          type: "Point" as const,
          coordinates: [p.longitude, p.latitude],
        },
      }));
      dotSrc?.setData({ type: "FeatureCollection", features: pointFeatures });

      const sortedCoords = [...currentZonePois]
        .sort((a, b) => a.longitude - b.longitude)
        .map((p) => [p.longitude, p.latitude]);
      corridorSrc?.setData({
        type: "FeatureCollection",
        features:
          sortedCoords.length >= 2
            ? [
                {
                  type: "Feature",
                  properties: {},
                  geometry: { type: "LineString", coordinates: sortedCoords },
                },
              ]
            : [],
      });

      const crowdMap: Record<number, number> = {};
      for (const c of liveHeatmap.poi_crowds) {
        crowdMap[c.poi_id] = c.visitor_count;
      }

      currentZonePois.forEach((p, idx) => {
        const visitors = crowdMap[p.id] || 0;
        const el = document.createElement("div");
        el.className = "cursor-pointer transition hover:scale-105";
        el.innerHTML = `
          <div class="px-2 py-0.5 rounded-sm border shadow-md text-[10px] font-bold flex items-center gap-1 whitespace-nowrap ${
            visitors > 0
              ? "bg-[#1D4ED8] text-white border-white"
              : "bg-white text-slate-800 border-[#1D4ED8]"
          }">
            <span class="px-1 rounded-sm font-mono font-extrabold ${
              visitors > 0 ? "bg-blue-950/35 text-white" : "bg-blue-50 text-[#1D4ED8]"
            }">${String(idx + 1).padStart(2, "0")}</span>
            <span class="max-w-[145px] truncate">${p.name}</span>
            ${
              visitors > 0
                ? `<span class="px-1 bg-blue-950/35 rounded-sm font-mono">${visitors} khách</span>`
                : ""
            }
          </div>
        `;
        el.addEventListener("click", (ev) => {
          ev.stopPropagation();
          map.flyTo({
            center: [p.longitude, p.latitude],
            zoom: 17.6,
            duration: 550,
          });
        });

        const m = new maplibregl.Marker({
          element: el,
          anchor: "bottom",
          offset: [0, -8],
        })
          .setLngLat([p.longitude, p.latitude])
          .addTo(map);
        markersRef.current.push(m);
      });

      shownDevices.forEach((dev) => {
        if (dev.latitude !== null && dev.longitude !== null) {
          const beacon = document.createElement("div");
          beacon.className = "w-6 h-6 flex items-center justify-center pointer-events-none";
          beacon.innerHTML = `
            <span class="absolute w-6 h-6 rounded-full border border-[#1D4ED8] bg-[#1D4ED8]/20 vng-sonar-1"></span>
            <span class="relative w-3 h-3 rounded-full bg-[#1D4ED8] border-2 border-white shadow"></span>
          `;
          const dm = new maplibregl.Marker({ element: beacon })
            .setLngLat([dev.longitude, dev.latitude])
            .addTo(map);
          markersRef.current.push(dm);
        }
      });
    }
  }, [
    isAll,
    zones,
    currentZonePois,
    shownDevices,
    liveHeatmap,
    onlineByZoneId,
    selectedZone,
    mapReady,
    setMonitorZoneId,
  ]);

  const sortedZonesByOnline = useMemo(() => {
    return [...zones].sort(
      (a, b) => (onlineByZoneId[b.id] || 0) - (onlineByZoneId[a.id] || 0)
    );
  }, [zones, onlineByZoneId]);

  return (
    <div className="space-y-3.5">
      {/* Top Searchable Nationwide Zone List Bar */}
      <div className="bg-white border border-slate-200 rounded-sm p-3 flex flex-col md:flex-row md:items-center md:justify-between gap-3 shadow-2xs">
        <div className="flex flex-col md:flex-row md:items-center gap-2.5">
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 shrink-0">
            Khu vực giám sát:
          </span>
          <ZoneSelectCombobox
            zones={zones}
            value={isAll ? "all" : selectedZone.id}
            onChange={(val) => setMonitorZoneId(val)}
            allowAll={true}
            totalOnlineOverride={onlineCount}
            onlineByZoneId={onlineByZoneId}
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!isAll ? (
            <>
              <button
                type="button"
                onClick={() => setMonitorZoneId("all")}
                className="px-3 py-1.5 rounded-sm border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 flex items-center gap-1 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Xem Toàn quốc</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setManageZoneId(selectedZone.id);
                  navigate("/admin/pois");
                }}
                className="px-3 py-1.5 rounded-sm bg-[#1D4ED8] hover:bg-blue-800 text-white text-xs font-bold cursor-pointer"
              >
                Quản lý {currentZonePois.length || selectedZone.poi_count} POI khu vực này →
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => navigate("/admin/logs")}
                className="px-3 py-1.5 rounded-sm border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
              >
                <BarChart3 className="w-3.5 h-3.5 text-[#1D4ED8]" />
                <span>Xem Báo cáo Thống kê</span>
              </button>
              <button
                type="button"
                onClick={() => navigate("/admin/zones")}
                className="px-3 py-1.5 rounded-sm border border-[#1D4ED8] text-[#1D4ED8] hover:bg-blue-50 text-xs font-bold cursor-pointer"
              >
                + Quản lý {zones.length} Zones
              </button>
            </>
          )}
        </div>
      </div>

      {/* 4 Compact Live KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white border border-slate-200 border-l-4 border-l-[#1D4ED8] rounded-sm px-3.5 py-2.5 shadow-2xs">
          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
            Khách đang Online
          </div>
          <div className="flex items-baseline justify-between mt-0.5">
            <span className="text-2xl font-extrabold text-[#1D4ED8]">
              {isAll ? onlineCount : onlineByZoneId[selectedZone.id] || 0}
            </span>
            <span className="text-[11px] text-slate-400 truncate">
              {isAll ? `${zones.length} Khu vực` : selectedZone.province}
            </span>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-sm px-3.5 py-2.5 shadow-2xs">
          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
            Khu vực hiển thị
          </div>
          <div className="flex items-baseline justify-between mt-0.5">
            <span className="text-2xl font-extrabold text-slate-800">
              {isAll ? String(stats?.kpis.active_zones ?? zones.length).padStart(2, "0") : "01"}
            </span>
            <span className="text-[11px] text-slate-400 truncate">
              {isAll ? "Toàn quốc" : `Zoom ${selectedZone.default_zoom}`}
            </span>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-sm px-3.5 py-2.5 shadow-2xs">
          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
            Điểm đến (POI)
          </div>
          <div className="flex items-baseline justify-between mt-0.5">
            <span className="text-2xl font-extrabold text-slate-800">
              {isAll ? stats?.kpis.total_pois ?? allPois.length : currentZonePois.length}
            </span>
            <span className="text-[11px] text-slate-400">
              {stats?.kpis.total_tours ?? 0} hành trình
            </span>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-sm px-3.5 py-2.5 shadow-2xs">
          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
            Thiết bị Hạng VIP
          </div>
          <div className="flex items-baseline justify-between mt-0.5">
            <span className="text-2xl font-extrabold text-slate-800">
              {stats?.kpis.vip_devices ?? 0}
            </span>
            <span className="text-[11px] text-slate-400">
              / {stats?.kpis.total_devices ?? 0} thiết bị
            </span>
          </div>
        </div>
      </div>

      {/* Zero-Scroll Full-Viewport Live Map (8 cols) + Live Devices Panel (4 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-8 bg-white border border-slate-200 rounded-sm p-3.5 space-y-2.5 shadow-2xs">
          <div className="flex items-center justify-between gap-2">
            <div className="text-xs font-bold uppercase tracking-wider text-slate-700 truncate">
              {isAll
                ? `Bản Đồ Giám Sát Toàn Quốc (${zones.length} Khu Vực — Click để Zoom)`
                : `${selectedZone.province} — ${selectedZone.name_vi} (${currentZonePois.length} điểm POI)`}
            </div>
            <span className="font-mono text-[10px] text-slate-400 shrink-0">
              {isAll
                ? "Việt Nam • Macro"
                : `${selectedZone.center_lat.toFixed(4)}, ${selectedZone.center_lng.toFixed(4)}`}
            </span>
          </div>

          <div className="grid grid-cols-12 grid-rows-1 border border-slate-200 rounded-sm overflow-hidden h-[calc(100dvh-255px)] min-h-[480px] max-h-[680px] bg-[#E6EEF6]">
            <div
              className={`relative h-full w-full overflow-hidden ${
                isAll ? "col-span-12 md:col-span-8" : "col-span-12"
              }`}
            >
              <div ref={mapContainerRef} className="w-full h-full" />

              {!isAll && (
                <div className="absolute left-3 bottom-3 z-10 px-2.5 py-1 rounded-sm bg-white/95 border border-slate-300 shadow-sm flex items-center gap-3 text-[11px] font-semibold text-slate-700 pointer-events-none">
                  <span className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#1D4ED8] border border-white inline-block" />
                    <span>{currentZonePois.length} Điểm đến (Click điểm để zoom cận)</span>
                  </span>
                  <span className="text-slate-300">|</span>
                  <span className="text-[#1D4ED8] font-bold">
                    {shownDevices.length} khách trực tuyến
                  </span>
                </div>
              )}
            </div>

            {isAll && (
              <div className="hidden md:flex md:col-span-4 border-l border-slate-200 bg-white flex-col h-full">
                <div className="px-3 py-2.5 border-b border-slate-100 bg-slate-50 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  Mật độ theo Zone ({zones.length})
                </div>
                <div className="flex-1 overflow-y-auto divide-y divide-slate-100">
                  {sortedZonesByOnline.map((z) => {
                    const count = onlineByZoneId[z.id] || 0;
                    return (
                      <button
                        key={z.id}
                        type="button"
                        onClick={() => setMonitorZoneId(z.id)}
                        className="w-full text-left px-3 py-2.5 hover:bg-blue-50 flex items-center justify-between gap-2 text-xs cursor-pointer"
                      >
                        <div className="min-w-0">
                          <div className="font-bold text-slate-800 truncate text-[11px]">
                            {z.name_vi}
                          </div>
                          <div className="text-[10px] text-slate-400 truncate">
                            {z.province} • {z.poi_count} điểm POI
                          </div>
                        </div>
                        <span
                          className={`px-1.5 py-0.5 rounded-sm font-mono text-[10px] font-bold shrink-0 ${
                            count > 0
                              ? "bg-[#1D4ED8] text-white"
                              : "bg-blue-50 text-[#1D4ED8]"
                          }`}
                        >
                          {count}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Live WebSocket Devices Panel */}
        <div className="lg:col-span-4 bg-white border border-slate-200 rounded-sm p-3.5 space-y-2.5 shadow-2xs flex flex-col">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-700">
              Thiết Bị Online ({shownDevices.length})
            </span>
            <span className="px-2 py-0.5 rounded-sm bg-blue-50 text-[#1D4ED8] text-[10px] font-bold">
              WS LIVE
            </span>
          </div>

          <div className="flex-1 overflow-y-auto h-[calc(100dvh-255px)] min-h-[480px] max-h-[680px] divide-y divide-slate-100">
            {shownDevices.map((d) => (
              <div key={d.device_id} className="py-2.5 space-y-1 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono font-bold text-slate-800 truncate">
                    {d.device_id}
                  </span>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="px-1.5 py-0.5 rounded-sm bg-slate-100 font-mono text-[10px] font-bold uppercase">
                      {d.language_code}
                    </span>
                    {d.is_vip ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-sm bg-[#1D4ED8] text-white text-[10px] font-bold">
                        <CheckCircle2 className="w-3 h-3" />
                        VIP
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => approveMutation.mutate(d.device_id)}
                        className="px-2 py-0.5 rounded-sm border border-[#1D4ED8] text-[#1D4ED8] hover:bg-blue-50 text-[10px] font-bold cursor-pointer"
                      >
                        Duyệt VIP
                      </button>
                    )}
                  </div>
                </div>

                <div className="text-[11px] text-slate-500 truncate">
                  {d.province ? `${d.province} • ${d.zone_name || ""}` : d.zone_name || "—"}
                </div>
                <div className="text-[11px] text-[#1D4ED8] font-semibold truncate">
                  {d.current_poi_name || "Đang dạo trên tuyến"}
                </div>
              </div>
            ))}

            {shownDevices.length === 0 && (
              <div className="py-20 text-center text-xs text-slate-400 px-3">
                Chưa có du khách đang trực tuyến trong khu vực này. Mở thử{" "}
                <a
                  href="/"
                  target="_blank"
                  rel="noreferrer"
                  className="text-[#1D4ED8] font-bold underline"
                >
                  WebApp Du khách
                </a>{" "}
                để kiểm tra!
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
