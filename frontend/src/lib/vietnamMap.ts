import maplibregl from "maplibre-gl";

/**
 * Full Vietnam bounds encompassing Mainland + Biển Đông + Quần đảo Hoàng Sa + Quần đảo Trường Sa.
 */
export const VIETNAM_FULL_BOUNDS: [[number, number], [number, number]] = [
  [102.0, 7.6],
  [116.0, 23.5],
];

const BLOCKED_FOREIGN_SEA_LABELS = [
  "South China Sea",
  "Paracel Islands",
  "Spratly Islands",
  "Sansha",
  "Xisha",
  "Xisha Islands",
  "Nansha",
  "Nansha Islands",
  "Zhongsha",
  "Scarborough Shoal",
  "Huangyan",
];

const HOANG_SA_ISLANDS: { name: string; lng: number; lat: number }[] = [
  { name: "Đảo Hoàng Sa", lng: 111.6069, lat: 16.5347 },
  { name: "Đảo Phú Lâm", lng: 112.3386, lat: 16.8353 },
  { name: "Đảo Linh Côn", lng: 112.7289, lat: 16.6681 },
  { name: "Đảo Tri Tôn", lng: 111.2039, lat: 15.7847 },
  { name: "Đá Bạch Quy", lng: 112.525, lat: 16.0583 },
  { name: "Đảo Quang Hòa", lng: 111.705, lat: 16.446 },
];

const TRUONG_SA_ISLANDS: { name: string; lng: number; lat: number }[] = [
  { name: "Đảo Trường Sa Lớn", lng: 111.9197, lat: 8.6442 },
  { name: "Đảo Song Tử Tây", lng: 114.3319, lat: 11.4289 },
  { name: "Đảo Nam Yết", lng: 114.3653, lat: 10.1794 },
  { name: "Đảo Sinh Tồn", lng: 114.3292, lat: 9.8869 },
  { name: "Đảo Sơn Ca", lng: 114.4794, lat: 10.3769 },
  { name: "Đảo Phan Vinh", lng: 113.7083, lat: 8.975 },
  { name: "Đảo An Bang", lng: 112.9214, lat: 7.8906 },
  { name: "Đảo Đá Tây", lng: 112.212, lat: 8.855 },
];

function buildEllipseCoords(
  centerLng: number,
  centerLat: number,
  radiusLngDeg: number,
  radiusLatDeg: number,
  steps = 48
): [number, number][] {
  const pts: [number, number][] = [];
  for (let i = 0; i <= steps; i++) {
    const angle = (i / steps) * Math.PI * 2;
    pts.push([
      centerLng + Math.cos(angle) * radiusLngDeg,
      centerLat + Math.sin(angle) * radiusLatDeg,
    ]);
  }
  return pts;
}

function suppressForeignSeaLabels(map: maplibregl.Map): void {
  const style = map.getStyle();
  if (!style?.layers) return;

  for (const layer of style.layers) {
    if (layer.type !== "symbol") continue;
    const lid = layer.id.toLowerCase();
    if (
      !lid.includes("water") &&
      !lid.includes("place") &&
      !lid.includes("country") &&
      !lid.includes("state") &&
      !lid.includes("island") &&
      !lid.includes("marine")
    ) {
      continue;
    }

    const existing = map.getFilter(layer.id);
    try {
      const legacyExclusions: unknown[] = [
        ["!in", "name", ...BLOCKED_FOREIGN_SEA_LABELS],
        ["!in", "name:en", ...BLOCKED_FOREIGN_SEA_LABELS],
        ["!in", "name_en", ...BLOCKED_FOREIGN_SEA_LABELS],
        ["!in", "name:latin", ...BLOCKED_FOREIGN_SEA_LABELS],
      ];
      const nextFilter = (
        existing
          ? ["all", existing, ...legacyExclusions]
          : ["all", ...legacyExclusions]
      ) as unknown as maplibregl.FilterSpecification;
      map.setFilter(layer.id, nextFilter);
    } catch {
      try {
        const exprExclusion = [
          "!",
          [
            "in",
            ["coalesce", ["get", "name:en"], ["get", "name_en"], ["get", "name"], ""],
            ["literal", BLOCKED_FOREIGN_SEA_LABELS],
          ],
        ];
        const nextExpr = (
          existing ? ["all", existing, exprExclusion] : exprExclusion
        ) as unknown as maplibregl.FilterSpecification;
        map.setFilter(layer.id, nextExpr);
      } catch {
        // Ignore layers with incompatible custom filter schemas
      }
    }
  }
}

/**
 * Mounts Vietnamese Maritime Sovereignty zones, island points, and labels
 * (Biển Đông, Quần đảo Hoàng Sa, Quần đảo Trường Sa) onto any MapLibre GL map.
 * Returns a cleanup function to remove markers when unmounting.
 */
export function mountVietnamSovereignty(map: maplibregl.Map): () => void {
  suppressForeignSeaLabels(map);

  if (!map.getSource("vn-sovereignty-zones")) {
    map.addSource("vn-sovereignty-zones", {
      type: "geojson",
      data: {
        type: "FeatureCollection",
        features: [
          {
            type: "Feature",
            properties: { name: "Quần đảo Hoàng Sa (Việt Nam)" },
            geometry: {
              type: "Polygon",
              coordinates: [buildEllipseCoords(111.98, 16.42, 1.05, 0.78)],
            },
          },
          {
            type: "Feature",
            properties: { name: "Quần đảo Trường Sa (Việt Nam)" },
            geometry: {
              type: "Polygon",
              coordinates: [buildEllipseCoords(113.45, 9.65, 1.65, 1.85)],
            },
          },
        ],
      },
    });

    map.addLayer({
      id: "vn-sovereignty-zones-fill",
      type: "fill",
      source: "vn-sovereignty-zones",
      paint: {
        "fill-color": "#1D4ED8",
        "fill-opacity": 0.06,
      },
    });

    map.addLayer({
      id: "vn-sovereignty-zones-border",
      type: "line",
      source: "vn-sovereignty-zones",
      paint: {
        "line-color": "#1D4ED8",
        "line-opacity": 0.55,
        "line-width": 1.4,
        "line-dasharray": [4, 3],
      },
    });
  }

  if (!map.getSource("vn-sovereignty-islands")) {
    const allIslands = [...HOANG_SA_ISLANDS, ...TRUONG_SA_ISLANDS];
    map.addSource("vn-sovereignty-islands", {
      type: "geojson",
      data: {
        type: "FeatureCollection",
        features: allIslands.map((isl) => ({
          type: "Feature" as const,
          properties: { name: isl.name },
          geometry: {
            type: "Point" as const,
            coordinates: [isl.lng, isl.lat],
          },
        })),
      },
    });

    map.addLayer({
      id: "vn-sovereignty-islands-dots",
      type: "circle",
      source: "vn-sovereignty-islands",
      paint: {
        "circle-radius": 3.5,
        "circle-color": "#1D4ED8",
        "circle-stroke-width": 1.2,
        "circle-stroke-color": "#FFFFFF",
      },
    });
  }

  // Create Crisp Sovereignty Label Markers (Biển Đông, Hoàng Sa, Trường Sa)
  const createdMarkers: maplibregl.Marker[] = [];

  const bienDongEl = document.createElement("div");
  bienDongEl.className = "pointer-events-none select-none text-center";
  bienDongEl.innerHTML = `
    <div class="text-[11px] font-extrabold tracking-[0.26em] text-[#1D4ED8]/75 uppercase drop-shadow-[0_1px_1px_rgba(255,255,255,0.9)]">
      BIỂN ĐÔNG
    </div>
  `;
  createdMarkers.push(
    new maplibregl.Marker({ element: bienDongEl, anchor: "center" })
      .setLngLat([111.15, 13.35])
      .addTo(map)
  );

  const createArchipelagoBadge = (title: string, subtitle: string) => {
    const el = document.createElement("div");
    el.className = "pointer-events-none select-none";
    el.innerHTML = `
      <div class="px-2 py-1 rounded-sm bg-white/92 backdrop-blur-[1px] border border-[#1D4ED8]/70 shadow-xs text-center leading-tight">
        <div class="text-[10px] font-extrabold tracking-wide text-[#1D4ED8] whitespace-nowrap">
          ${title}
        </div>
        <div class="text-[8.5px] font-bold text-slate-600 whitespace-nowrap mt-0.5">
          ${subtitle}
        </div>
      </div>
    `;
    return el;
  };

  createdMarkers.push(
    new maplibregl.Marker({
      element: createArchipelagoBadge(
        "QĐ. HOÀNG SA (VIỆT NAM)",
        "TP. Đà Nẵng"
      ),
      anchor: "center",
    })
      .setLngLat([112.05, 16.45])
      .addTo(map)
  );

  createdMarkers.push(
    new maplibregl.Marker({
      element: createArchipelagoBadge(
        "QĐ. TRƯỜNG SA (VIỆT NAM)",
        "Tỉnh Khánh Hòa"
      ),
      anchor: "center",
    })
      .setLngLat([113.55, 9.75])
      .addTo(map)
  );

  return () => {
    createdMarkers.forEach((m) => m.remove());
  };
}
