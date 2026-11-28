import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useOutletContext } from "react-router-dom";
import maplibregl from "maplibre-gl";
import {
  ChevronDown,
  ChevronUp,
  Crosshair,
  Footprints,
  Loader2,
  Pause,
  Play,
  Plus,
  Minus,
  X,
} from "lucide-react";
import type { TouristOutletContext } from "@/layouts/TouristLayout";
import { localizeTour, UI_DICT } from "@/i18n/translations";
import { createGeoJsonCircle } from "@/lib/geo";
import { mountVietnamSovereignty } from "@/lib/vietnamMap";
import { useAudioStore } from "@/stores/useAudioStore";
import { useTouristStore } from "@/stores/useTouristStore";
import type { PoiLocalized } from "@/types/domain";

const VOYAGER_LIGHT_STYLE =
  "https://basemaps.cartocdn.com/gl/voyager-gl-style/style.json";

const VINH_KHANH_CENTER: [number, number] = [106.7037, 10.7609];
const GATEWAY_POINT = { latitude: 10.76198, longitude: 106.70178 };

export default function RadarMapPage() {
  const navigate = useNavigate();
  const { activeZone, pois, distancesByPoiId } = useOutletContext<TouristOutletContext>();
  const zoneCenter: [number, number] = activeZone
    ? [activeZone.center_lng, activeZone.center_lat]
    : VINH_KHANH_CENTER;
  const zoneZoom = activeZone?.default_zoom ?? 16.4;

  const lang = useTouristStore((s) => s.lang);
  const deviceId = useTouristStore((s) => s.deviceId);
  const autoTtsEnabled = useTouristStore((s) => s.autoTtsEnabled);
  const showHeatmap = useTouristStore((s) => s.showHeatmap);
  const hudCollapsed = useTouristStore((s) => s.hudCollapsed);
  const locationMode = useTouristStore((s) => s.locationMode);
  const userCoords = useTouristStore((s) => s.userCoords);
  const dwellingPoiId = useTouristStore((s) => s.dwellingPoiId);
  const focusedPoiId = useTouristStore((s) => s.focusedPoiId);
  const activeTour = useTouristStore((s) => s.activeTour);
  const heatmap = useTouristStore((s) => s.heatmap);

  const toggleAutoTts = useTouristStore((s) => s.toggleAutoTts);
  const toggleHeatmap = useTouristStore((s) => s.toggleHeatmap);
  const toggleHudCollapsed = useTouristStore((s) => s.toggleHudCollapsed);
  const setLocationMode = useTouristStore((s) => s.setLocationMode);
  const setUserCoords = useTouristStore((s) => s.setUserCoords);
  const setFocusedPoiId = useTouristStore((s) => s.setFocusedPoiId);
  const setActiveTour = useTouristStore((s) => s.setActiveTour);
  const setPaywallOpen = useTouristStore((s) => s.setPaywallOpen);

  const activePoi = useAudioStore((s) => s.activePoi);
  const isPlaying = useAudioStore((s) => s.isPlaying);
  const isLoadingAudio = useAudioStore((s) => s.isLoading);
  const playPoi = useAudioStore((s) => s.playPoi);
  const togglePlayPause = useAudioStore((s) => s.togglePlayPause);
  const unlockMobileAudio = useAudioStore((s) => s.unlockMobileAudio);

  const [simDrawerOpen, setSimDrawerOpen] = useState(false);
  const [mapReady, setMapReady] = useState(false);

  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const userMarkerRef = useRef<maplibregl.Marker | null>(null);
  const poiMarkersRef = useRef<Map<number, maplibregl.Marker>>(new Map());

  const t = UI_DICT[lang];

  // Determine the POI currently shown in the bottom HUD
  const hudPoi: PoiLocalized | null = useMemo(() => {
    if (dwellingPoiId) {
      const found = pois.find((p) => p.id === dwellingPoiId);
      if (found) return found;
    }
    if (activePoi) {
      const found = pois.find((p) => p.id === activePoi.id);
      return found || activePoi;
    }
    return null;
  }, [dwellingPoiId, activePoi, pois]);

  const crowdByPoiId = useMemo(() => {
    const m: Record<number, number> = {};
    for (const c of heatmap.poi_crowds) {
      m[c.poi_id] = c.visitor_count;
    }
    return m;
  }, [heatmap.poi_crowds]);

  // Initialize MapLibre GL map
  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;

    const map = new maplibregl.Map({
      container: mapContainerRef.current,
      style: VOYAGER_LIGHT_STYLE,
      center: VINH_KHANH_CENTER,
      zoom: 16.4,
      pitch: 24,
      attributionControl: false,
    });

    map.addControl(new maplibregl.AttributionControl({ compact: true }), "bottom-right");

    let cleanupSovereignty: (() => void) | null = null;

    map.on("load", () => {
      cleanupSovereignty = mountVietnamSovereignty(map);

      // 1. Highlighted Cobalt Tour Corridor Source & Layers
      map.addSource("tour-corridor", {
        type: "geojson",
        data: { type: "FeatureCollection", features: [] },
      });
      map.addLayer({
        id: "tour-corridor-casing",
        type: "line",
        source: "tour-corridor",
        layout: { "line-cap": "square", "line-join": "miter" },
        paint: {
          "line-color": "#1D4ED8",
          "line-opacity": 0.22,
          "line-width": 18,
        },
      });
      map.addLayer({
        id: "tour-corridor-dashed",
        type: "line",
        source: "tour-corridor",
        layout: { "line-cap": "square", "line-join": "round" },
        paint: {
          "line-color": "#1D4ED8",
          "line-opacity": 0.85,
          "line-width": 3,
          "line-dasharray": [2, 2],
        },
      });

      // 2. Crowd Density Heatmap Source & Layer
      map.addSource("crowd-heat", {
        type: "geojson",
        data: { type: "FeatureCollection", features: [] },
      });
      map.addLayer({
        id: "crowd-heat-layer",
        type: "heatmap",
        source: "crowd-heat",
        paint: {
          "heatmap-weight": ["coalesce", ["get", "weight"], 1],
          "heatmap-intensity": 1.2,
          "heatmap-radius": 38,
          "heatmap-opacity": 0.55,
          "heatmap-color": [
            "interpolate",
            ["linear"],
            ["heatmap-density"],
            0,
            "rgba(37, 99, 235, 0)",
            0.3,
            "rgba(96, 165, 250, 0.30)",
            0.65,
            "rgba(37, 99, 235, 0.52)",
            1,
            "rgba(29, 78, 216, 0.78)",
          ],
        },
      });

      // 3. Geofence Radius Rings Source & Layers
      map.addSource("geofence-rings", {
        type: "geojson",
        data: { type: "FeatureCollection", features: [] },
      });
      map.addLayer({
        id: "geofence-fill",
        type: "fill",
        source: "geofence-rings",
        paint: {
          "fill-color": [
            "case",
            ["boolean", ["get", "active"], false],
            "#1D4ED8",
            "#64748B",
          ],
          "fill-opacity": [
            "case",
            ["boolean", ["get", "active"], false],
            0.14,
            0.05,
          ],
        },
      });
      map.addLayer({
        id: "geofence-outline",
        type: "line",
        source: "geofence-rings",
        paint: {
          "line-color": [
            "case",
            ["boolean", ["get", "active"], false],
            "#1D4ED8",
            "#64748B",
          ],
          "line-width": [
            "case",
            ["boolean", ["get", "active"], false],
            2,
            1,
          ],
          "line-dasharray": [3, 2],
        },
      });

      // 4. Active Link Line from User GPS to Active POI
      map.addSource("active-radar-link", {
        type: "geojson",
        data: { type: "FeatureCollection", features: [] },
      });
      map.addLayer({
        id: "active-radar-link-line",
        type: "line",
        source: "active-radar-link",
        paint: {
          "line-color": "#1D4ED8",
          "line-width": 2.5,
          "line-dasharray": [2, 2],
        },
      });

      setMapReady(true);
    });

    mapRef.current = map;

    return () => {
      cleanupSovereignty?.();
      poiMarkersRef.current.forEach((m) => m.remove());
      poiMarkersRef.current.clear();
      userMarkerRef.current?.remove();
      userMarkerRef.current = null;
      map.remove();
      mapRef.current = null;
    };
  }, []);

  // Update Cobalt Corridor & Geofence Rings whenever POIs / activeTour / active state change
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;

    const activeTargetId = dwellingPoiId ?? activePoi?.id ?? null;

    // Geofence circles
    const ringFeatures = pois.map((p) => ({
      type: "Feature" as const,
      properties: {
        id: p.id,
        active: p.id === activeTargetId,
      },
      geometry: {
        type: "Polygon" as const,
        coordinates: [createGeoJsonCircle(p.longitude, p.latitude, p.radius)],
      },
    }));

    const ringSrc = map.getSource("geofence-rings") as maplibregl.GeoJSONSource | undefined;
    ringSrc?.setData({ type: "FeatureCollection", features: ringFeatures });

    // Corridor line (either activeTour ordered stops or sorted street corridor along POIs)
    let routeCoords: [number, number][] = [];
    if (activeTour && activeTour.stops.length >= 2) {
      routeCoords = activeTour.stops
        .filter((s) => s.poi)
        .map((s) => [s.poi!.longitude, s.poi!.latitude]);
    } else if (pois.length >= 2) {
      const sorted = [...pois].sort((a, b) => a.longitude - b.longitude);
      routeCoords = sorted.map((p) => [p.longitude, p.latitude]);
    }

    const corridorSrc = map.getSource("tour-corridor") as maplibregl.GeoJSONSource | undefined;
    corridorSrc?.setData({
      type: "FeatureCollection",
      features:
        routeCoords.length >= 2
          ? [
              {
                type: "Feature",
                properties: {},
                geometry: { type: "LineString", coordinates: routeCoords },
              },
            ]
          : [],
    });
  }, [pois, activeTour, dwellingPoiId, activePoi, mapReady]);

  // Update Crowd Heatmap Layer
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;

    map.setLayoutProperty(
      "crowd-heat-layer",
      "visibility",
      showHeatmap ? "visible" : "none"
    );

    const features = [
      ...heatmap.gps_points.map((pt) => ({
        type: "Feature" as const,
        properties: { weight: pt.weight || 1 },
        geometry: {
          type: "Point" as const,
          coordinates: [pt.longitude, pt.latitude],
        },
      })),
      ...heatmap.poi_crowds.map((c) => ({
        type: "Feature" as const,
        properties: { weight: Math.min(5, c.visitor_count) },
        geometry: {
          type: "Point" as const,
          coordinates: [c.longitude, c.latitude],
        },
      })),
    ];

    const heatSrc = map.getSource("crowd-heat") as maplibregl.GeoJSONSource | undefined;
    heatSrc?.setData({ type: "FeatureCollection", features });
  }, [heatmap, showHeatmap, mapReady]);

  // Update Active Radar Link Line between userCoords and hudPoi
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;
    const linkSrc = map.getSource("active-radar-link") as maplibregl.GeoJSONSource | undefined;
    if (!linkSrc) return;

    if (userCoords && hudPoi) {
      linkSrc.setData({
        type: "FeatureCollection",
        features: [
          {
            type: "Feature",
            properties: {},
            geometry: {
              type: "LineString",
              coordinates: [
                [userCoords.longitude, userCoords.latitude],
                [hudPoi.longitude, hudPoi.latitude],
              ],
            },
          },
        ],
      });
    } else {
      linkSrc.setData({ type: "FeatureCollection", features: [] });
    }
  }, [userCoords, hudPoi, mapReady]);

  // Render crisp architectural rectangular POI Pins
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;

    poiMarkersRef.current.forEach((m) => m.remove());
    poiMarkersRef.current.clear();

    const activeTargetId = hudPoi?.id ?? null;

    // Determine stop order badge if activeTour is selected
    const tourOrderMap: Record<number, number> = {};
    if (activeTour) {
      activeTour.stops.forEach((st, idx) => {
        tourOrderMap[st.poi_id] = st.stop_order || idx + 1;
      });
    }

    pois.forEach((poi, index) => {
      if (activeTour && !(poi.id in tourOrderMap)) {
        // Dim or still show? Keep visible if part of tour or show all with tour order highlighted
      }
      const stopNum = tourOrderMap[poi.id] ?? index + 1;
      const codeStr = String(stopNum).padStart(2, "0");
      const isCurr = poi.id === activeTargetId;

      const wrapper = document.createElement("div");
      wrapper.className = `cursor-pointer transition-transform ${
        isCurr ? "z-20 scale-105" : "z-10 hover:scale-105"
      }`;

      const card = document.createElement("div");
      card.className = `flex items-center rounded-sm border shadow-md overflow-hidden ${
        isCurr
          ? "bg-[#1D4ED8] text-white border-white ring-2 ring-[#1D4ED8]/40"
          : "bg-white text-slate-800 border-slate-300"
      }`;

      const codeSpan = document.createElement("span");
      codeSpan.className = `px-1.5 py-1 text-[10px] font-mono font-extrabold ${
        isCurr ? "bg-blue-950/40 text-white" : "bg-slate-100 text-[#1D4ED8]"
      }`;
      codeSpan.textContent = codeStr;

      const nameSpan = document.createElement("span");
      nameSpan.className =
        "px-2 py-1 text-[11px] font-bold whitespace-nowrap max-w-[150px] truncate";
      nameSpan.textContent = poi.name;

      card.appendChild(codeSpan);
      card.appendChild(nameSpan);

      if (isCurr && isPlaying) {
        const eqSpan = document.createElement("span");
        eqSpan.className = "pr-2 flex items-end gap-0.5 h-3";
        eqSpan.innerHTML =
          '<i class="w-0.5 bg-white vng-eq-1 block"></i><i class="w-0.5 bg-white vng-eq-2 block"></i><i class="w-0.5 bg-white vng-eq-3 block"></i>';
        card.appendChild(eqSpan);
      }

      wrapper.appendChild(card);

      wrapper.addEventListener("click", (ev) => {
        ev.stopPropagation();
        unlockMobileAudio();
        void playPoi(poi, lang, deviceId, {
          isAuto: false,
          onPaywallRequired: () => setPaywallOpen(true),
        });
        map.flyTo({ center: [poi.longitude, poi.latitude], zoom: 17.2, duration: 650 });
      });

      const marker = new maplibregl.Marker({ element: wrapper, anchor: "bottom" })
        .setLngLat([poi.longitude, poi.latitude])
        .addTo(map);

      poiMarkersRef.current.set(poi.id, marker);
    });
  }, [
    pois,
    hudPoi,
    isPlaying,
    activeTour,
    lang,
    deviceId,
    mapReady,
    playPoi,
    setPaywallOpen,
    unlockMobileAudio,
  ]);

  // Render & update User GPS Radar Beacon
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady || !userCoords) return;

    if (!userMarkerRef.current) {
      const el = document.createElement("div");
      el.className = "w-8 h-8 flex items-center justify-center pointer-events-none";
      el.innerHTML = `
        <span class="absolute w-9 h-9 rounded-full border-2 border-[#1D4ED8] bg-[#1D4ED8]/15 vng-sonar-1"></span>
        <span class="absolute w-9 h-9 rounded-full border border-[#1D4ED8] vng-sonar-2"></span>
        <span class="relative w-4 h-4 rounded-full bg-[#1D4ED8] border-[2.5px] border-white shadow-lg"></span>
      `;
      userMarkerRef.current = new maplibregl.Marker({ element: el })
        .setLngLat([userCoords.longitude, userCoords.latitude])
        .addTo(map);
    } else {
      userMarkerRef.current.setLngLat([userCoords.longitude, userCoords.latitude]);
    }
  }, [userCoords, mapReady]);

  // Smoothly fly map whenever Tourist switches Zone
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady || !activeZone) return;
    map.flyTo({
      center: [activeZone.center_lng, activeZone.center_lat],
      zoom: activeZone.default_zoom || 16.4,
      duration: 850,
    });
  }, [activeZone?.id, mapReady]);

  // Handle flying to focusedPoiId when navigated from /explore
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady || !focusedPoiId) return;
    const target = pois.find((p) => p.id === focusedPoiId);
    if (target) {
      map.flyTo({ center: [target.longitude, target.latitude], zoom: 17.4, duration: 750 });
      void playPoi(target, lang, deviceId, {
        isAuto: false,
        onPaywallRequired: () => setPaywallOpen(true),
      });
      setFocusedPoiId(null);
    }
  }, [focusedPoiId, pois, mapReady, lang, deviceId, playPoi, setFocusedPoiId, setPaywallOpen]);

  const handleSimulateWalkToPoi = (poi: PoiLocalized | null) => {
    unlockMobileAudio();
    setLocationMode("simulated");
    setSimDrawerOpen(false);

    if (!poi) {
      const gw = activeZone
        ? { latitude: activeZone.center_lat + 0.001, longitude: activeZone.center_lng - 0.001 }
        : GATEWAY_POINT;
      setUserCoords(gw);
      mapRef.current?.flyTo({
        center: [gw.longitude, gw.latitude],
        zoom: zoneZoom,
        duration: 650,
      });
      return;
    }

    // Place simulated walker ~12 meters from the POI center so Geofence triggers naturally!
    const simCoord = {
      latitude: poi.latitude - 0.00008,
      longitude: poi.longitude - 0.00006,
    };
    setUserCoords(simCoord);
    mapRef.current?.flyTo({
      center: [poi.longitude, poi.latitude],
      zoom: 17.3,
      duration: 700,
    });
  };

  const handleRecenter = () => {
    const map = mapRef.current;
    if (!map) return;
    if (userCoords) {
      map.flyTo({
        center: [userCoords.longitude, userCoords.latitude],
        zoom: 17.0,
        duration: 600,
      });
    } else {
      map.flyTo({ center: zoneCenter, zoom: zoneZoom, duration: 600 });
    }
  };

  const hudStopIndex = hudPoi ? pois.findIndex((p) => p.id === hudPoi.id) + 1 : 0;
  const hudDistance = hudPoi ? distancesByPoiId[hudPoi.id] : undefined;
  const hudVisitors = hudPoi ? crowdByPoiId[hudPoi.id] || 1 : 0;

  return (
    <div className="relative flex-1 w-full h-full overflow-hidden bg-[#DCE4EE]">
      {/* Full-Bleed MapLibre Canvas */}
      <div ref={mapContainerRef} className="absolute inset-0 w-full h-full" />

      {/* Top Floating Control Bar */}
      <div className="absolute top-3 left-3 right-3 z-20 flex flex-wrap items-center justify-between gap-2 pointer-events-none">
        <button
          type="button"
          onClick={() => {
            unlockMobileAudio();
            toggleAutoTts();
          }}
          className={`pointer-events-auto px-2.5 py-1.5 rounded-sm border text-[11px] font-bold tracking-wide shadow-md transition flex items-center gap-1.5 cursor-pointer ${
            autoTtsEnabled
              ? "bg-[#1D4ED8] text-white border-[#1D4ED8]"
              : "bg-white text-slate-600 border-slate-300"
          }`}
        >
          <span
            className={`w-1.5 h-1.5 rounded-full ${
              autoTtsEnabled ? "bg-white" : "bg-slate-400"
            }`}
          />
          <span>{autoTtsEnabled ? t.autoTtsOn : t.autoTtsOff}</span>
        </button>

        <div className="flex items-center gap-1.5 pointer-events-auto">
          <button
            type="button"
            onClick={toggleHeatmap}
            className={`px-2.5 py-1.5 rounded-sm border text-[11px] font-bold tracking-wide shadow-md bg-white transition cursor-pointer ${
              showHeatmap
                ? "text-[#1D4ED8] border-[#1D4ED8]"
                : "text-slate-500 border-slate-300"
            }`}
          >
            {showHeatmap ? t.densityOn : t.densityOff}
          </button>

          <button
            type="button"
            onClick={() => setSimDrawerOpen((v) => !v)}
            className={`px-2.5 py-1.5 rounded-sm border text-[11px] font-bold tracking-wide shadow-md transition flex items-center gap-1 cursor-pointer ${
              locationMode === "simulated"
                ? "bg-blue-50 text-[#1D4ED8] border-[#1D4ED8]"
                : "bg-white text-slate-700 border-slate-300"
            }`}
          >
            <Footprints className="w-3.5 h-3.5" />
            <span>{t.simPanelBtn}</span>
          </button>
        </div>
      </div>

      {/* Active Guided Trail Banner */}
      {activeTour && (
        <div className="absolute top-14 left-3 right-14 z-20 bg-white/95 backdrop-blur border border-[#1D4ED8] rounded-sm px-3 py-1.5 shadow-md flex items-center justify-between gap-2 text-xs">
          <span className="font-bold text-[#1D4ED8] truncate">
            {t.activeTrailBanner(localizeTour(activeTour, lang).title)}
          </span>
          <button
            type="button"
            onClick={() => setActiveTour(null)}
            className="px-2 py-0.5 rounded-sm bg-slate-100 hover:bg-slate-200 text-slate-700 text-[10px] font-bold shrink-0 cursor-pointer"
          >
            {t.clearTrailBtn}
          </button>
        </div>
      )}

      {/* Walk Simulator Popover (For Desktop & Quick Demo Testing) */}
      {simDrawerOpen && (
        <div className="absolute top-14 right-3 z-30 w-72 bg-white border border-slate-300 rounded-sm shadow-xl p-3 space-y-2 max-h-[60vh] overflow-y-auto">
          <div className="flex items-center justify-between border-b border-slate-100 pb-1.5">
            <span className="text-[11px] font-bold text-slate-700">
              {t.simPanelTitle}
            </span>
            <button
              type="button"
              onClick={() => setSimDrawerOpen(false)}
              className="text-slate-400 hover:text-slate-600 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              setLocationMode("real");
              setSimDrawerOpen(false);
            }}
            className={`w-full text-left px-2.5 py-1.5 rounded-sm border text-xs font-semibold cursor-pointer ${
              locationMode === "real"
                ? "bg-blue-50 border-[#1D4ED8] text-[#1D4ED8]"
                : "border-slate-200 text-slate-700 hover:bg-slate-50"
            }`}
          >
            {t.simRealGps}
          </button>

          <button
            type="button"
            onClick={() => handleSimulateWalkToPoi(null)}
            className="w-full text-left px-2.5 py-1.5 rounded-sm border border-slate-200 text-xs text-slate-600 hover:bg-slate-50 cursor-pointer"
          >
            {t.simStartGate}
          </button>

          <div className="space-y-1 pt-1 border-t border-slate-100">
            {pois.map((p, idx) => (
              <button
                key={p.id}
                type="button"
                onClick={() => handleSimulateWalkToPoi(p)}
                className={`w-full text-left px-2.5 py-1.5 rounded-sm border text-xs flex items-center justify-between gap-2 cursor-pointer ${
                  dwellingPoiId === p.id
                    ? "bg-blue-50 border-[#1D4ED8] text-[#1D4ED8] font-bold"
                    : "border-slate-200 text-slate-700 hover:bg-slate-50"
                }`}
              >
                <span className="truncate">
                  {String(idx + 1).padStart(2, "0")}. {t.simWalkPrefix} {p.name}
                </span>
                <span className="font-mono text-[10px] shrink-0">≤{p.radius}m</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Right-Side Architectural Zoom & Recenter Controls */}
      <div className="absolute right-3 top-16 z-20 flex flex-col gap-1.5">
        <div className="bg-white border border-slate-300 rounded-sm shadow-md flex flex-col divide-y divide-slate-200">
          <button
            type="button"
            onClick={() => mapRef.current?.zoomIn()}
            title={t.zoomInTitle}
            className="w-8 h-8 flex items-center justify-center text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => mapRef.current?.zoomOut()}
            title={t.zoomOutTitle}
            className="w-8 h-8 flex items-center justify-center text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            <Minus className="w-4 h-4" />
          </button>
        </div>

        <button
          type="button"
          onClick={handleRecenter}
          title={t.recenterTitle}
          className="w-8 h-8 bg-white border border-slate-300 rounded-sm shadow-md flex items-center justify-center text-[#1D4ED8] hover:bg-blue-50 cursor-pointer"
        >
          <Crosshair className="w-4 h-4" />
        </button>
      </div>

      {/* Unified Collapsible Floating Bottom HUD */}
      <div className="absolute left-3 right-3 bottom-3 z-20 max-w-xl mx-auto bg-white/95 backdrop-blur-md border border-slate-300 border-l-4 border-l-[#1D4ED8] rounded-sm shadow-[0_8px_24px_rgba(15,23,42,0.14)]">
        {hudPoi ? (
          <div className="p-3 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <span className="px-1.5 py-0.5 rounded-sm bg-blue-50 text-[#1D4ED8] font-mono text-[10px] font-extrabold shrink-0">
                  {t.stopLabel} {String(hudStopIndex).padStart(2, "0")}
                  {hudDistance !== undefined ? ` • ${hudDistance}${t.metersUnit}` : ""}
                </span>
                <span className="text-xs font-extrabold text-slate-800 truncate">
                  {hudPoi.name}
                </span>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    unlockMobileAudio();
                    if (activePoi?.id === hudPoi.id) {
                      void togglePlayPause(lang, deviceId, () => setPaywallOpen(true));
                    } else {
                      void playPoi(hudPoi, lang, deviceId, {
                        isAuto: false,
                        onPaywallRequired: () => setPaywallOpen(true),
                      });
                    }
                  }}
                  className="w-7 h-7 rounded-sm bg-[#1D4ED8] hover:bg-blue-800 text-white flex items-center justify-center cursor-pointer"
                >
                  {isLoadingAudio && activePoi?.id === hudPoi.id ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : isPlaying && activePoi?.id === hudPoi.id ? (
                    <Pause className="w-3.5 h-3.5" />
                  ) : (
                    <Play className="w-3.5 h-3.5" />
                  )}
                </button>

                <button
                  type="button"
                  onClick={toggleHudCollapsed}
                  title={hudCollapsed ? t.expandHudTitle : t.collapseHudTitle}
                  className="w-7 h-7 rounded-sm border border-slate-200 text-slate-500 hover:bg-slate-50 flex items-center justify-center cursor-pointer"
                >
                  {hudCollapsed ? (
                    <ChevronUp className="w-4 h-4" />
                  ) : (
                    <ChevronDown className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>

            {!hudCollapsed && (
              <>
                <p className="text-[11px] text-slate-600 leading-snug line-clamp-2 border-t border-slate-100 pt-1.5">
                  "{hudPoi.tts_script}"
                </p>
                <div className="flex items-center justify-between pt-0.5">
                  <span className="text-[10px] text-slate-400 font-medium truncate">
                    {t.visitorsCount(hudVisitors)} • {hudPoi.price_range}
                  </span>
                  <button
                    type="button"
                    onClick={() => navigate(`/place/${hudPoi.id}`)}
                    className="text-[11px] font-bold text-[#1D4ED8] hover:underline shrink-0 cursor-pointer"
                  >
                    {t.detailsAndDirections}
                  </button>
                </div>
              </>
            )}
          </div>
        ) : (
          <div className="px-3 py-2.5 flex items-center justify-between gap-2 text-xs">
            <span className="text-slate-600 font-medium truncate">
              {t.idleRadarMessage}
            </span>
            <span className="px-2 py-0.5 rounded-sm bg-blue-50 text-[#1D4ED8] text-[10px] font-bold shrink-0">
              {locationMode === "simulated" ? t.gpsSimulatedBadge : t.gpsLiveBadge}
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
