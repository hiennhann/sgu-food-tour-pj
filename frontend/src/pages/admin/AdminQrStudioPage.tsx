import { useEffect, useMemo, useState } from "react";
import { useOutletContext } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { QRCodeCanvas } from "qrcode.react";
import { Download, ExternalLink } from "lucide-react";
import { AdminApi } from "@/api/client";
import ZoneSelectCombobox from "@/components/admin/ZoneSelectCombobox";
import type { AdminOutletContext } from "@/layouts/AdminLayout";
import { useAdminStore } from "@/stores/useAdminStore";

function downloadQrCanvas(canvasId: string, filename: string) {
  const canvas = document.getElementById(canvasId) as HTMLCanvasElement | null;
  if (!canvas) return;
  const pngUrl = canvas.toDataURL("image/png");
  const link = document.createElement("a");
  link.href = pngUrl;
  link.download = `${filename}.png`;
  link.click();
}

export default function AdminQrStudioPage() {
  const { zones } = useOutletContext<AdminOutletContext>();

  const manageZoneId = useAdminStore((s) => s.manageZoneId);
  const setManageZoneId = useAdminStore((s) => s.setManageZoneId);

  const activeZone = useMemo(
    () => zones.find((z) => z.id === manageZoneId) || zones[0] || null,
    [zones, manageZoneId]
  );

  const [baseUrl, setBaseUrl] = useState(() => window.location.origin);
  const [selectedTourId, setSelectedTourId] = useState<number>(0);
  const [selectedPoiId, setSelectedPoiId] = useState<number>(0);
  const [selectedVoucherCode, setSelectedVoucherCode] = useState<string>("");

  const { data: tours = [] } = useQuery({
    queryKey: ["admin-tours", activeZone?.id],
    queryFn: () => AdminApi.listTours(activeZone?.id ?? null),
    enabled: Boolean(activeZone),
  });

  const { data: pois = [] } = useQuery({
    queryKey: ["admin-pois", activeZone?.id],
    queryFn: () => AdminApi.listPois(activeZone?.id ?? null),
    enabled: Boolean(activeZone),
  });

  const { data: vouchers = [] } = useQuery({
    queryKey: ["admin-vouchers"],
    queryFn: () => AdminApi.listVouchers(),
  });

  useEffect(() => {
    setSelectedTourId(tours[0]?.id ?? 0);
  }, [tours]);

  useEffect(() => {
    setSelectedPoiId(pois[0]?.id ?? 0);
  }, [pois]);

  useEffect(() => {
    if (vouchers.length > 0 && !selectedVoucherCode) {
      setSelectedVoucherCode(vouchers[0].code);
    }
  }, [vouchers, selectedVoucherCode]);

  const cleanOrigin = baseUrl.replace(/\/+$/, "");
  const zoneQrUrl = activeZone
    ? `${cleanOrigin}/?zone=${encodeURIComponent(activeZone.slug)}`
    : `${cleanOrigin}/`;
  const tourQrUrl = selectedTourId
    ? `${cleanOrigin}/?tour=${selectedTourId}`
    : zoneQrUrl;
  const poiQrUrl = selectedPoiId
    ? `${cleanOrigin}/place/${selectedPoiId}?autoplay=1`
    : zoneQrUrl;
  const voucherQrUrl = selectedVoucherCode
    ? `${cleanOrigin}/unlock?code=${encodeURIComponent(selectedVoucherCode)}`
    : `${cleanOrigin}/unlock`;

  return (
    <div className="space-y-4 text-xs">
      {/* Top Studio Config Bar */}
      <div className="bg-white border border-slate-200 rounded-sm p-4 space-y-3 shadow-2xs">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          <div className="flex flex-col md:flex-row md:items-center gap-2.5">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 shrink-0">
              Chọn Khu vực xuất QR:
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

          <div className="flex items-center gap-2 flex-1 max-w-md">
            <span className="text-[11px] font-bold uppercase text-slate-500 shrink-0">
              Domain gốc:
            </span>
            <input
              value={baseUrl}
              onChange={(e) => setBaseUrl(e.target.value)}
              placeholder="https://vnguide.vn hoặc http://192.168.1.x:5173"
              className="w-full px-3 py-1.5 rounded-sm border border-slate-300 font-mono text-xs outline-none focus:border-[#1D4ED8]"
            />
          </div>
        </div>
      </div>

      {/* 4 Printable QR Generator Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
        {/* Card 1: Zone Gate QR */}
        <div className="bg-white border border-slate-200 border-t-4 border-t-[#1D4ED8] rounded-sm p-4 flex flex-col justify-between space-y-3 shadow-2xs">
          <div className="space-y-1.5">
            <div className="text-sm font-bold text-slate-800">1. QR Cổng Khu Vực</div>
            <p className="text-[11px] text-slate-500">
              Đặt tại cổng chào khu phố — Khách quét mở thẳng Bản đồ Radar đúng tâm Khu vực này.
            </p>
            <div className="px-2.5 py-1.5 rounded-sm bg-slate-50 border border-slate-200 font-bold text-[#1D4ED8] truncate">
              {activeZone ? `${activeZone.province} • ${activeZone.name_vi}` : "Mặc định"}
            </div>
          </div>

          <div className="flex justify-center py-2 bg-slate-50/70 rounded-sm border border-slate-100">
            <QRCodeCanvas
              id="qr-canvas-zone"
              value={zoneQrUrl}
              size={168}
              level="H"
              marginSize={2}
              bgColor="#FFFFFF"
              fgColor="#1E293B"
            />
          </div>

          <div className="space-y-2">
            <div className="font-mono text-[10px] bg-slate-100 p-1.5 rounded-sm text-slate-600 truncate">
              {zoneQrUrl}
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() =>
                  downloadQrCanvas("qr-canvas-zone", `VNGUIDE-ZONE-${activeZone?.slug || "main"}`)
                }
                className="py-2 px-2 rounded-sm bg-[#1D4ED8] hover:bg-blue-800 text-white font-bold flex items-center justify-center gap-1 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Tải PNG</span>
              </button>
              <a
                href={zoneQrUrl}
                target="_blank"
                rel="noreferrer"
                className="py-2 px-2 rounded-sm border border-slate-300 text-slate-700 hover:bg-slate-50 font-semibold flex items-center justify-center gap-1"
              >
                <span>Mở thử</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          </div>
        </div>

        {/* Card 2: Guided Tour QR */}
        <div className="bg-white border border-slate-200 border-t-4 border-t-[#1D4ED8] rounded-sm p-4 flex flex-col justify-between space-y-3 shadow-2xs">
          <div className="space-y-1.5">
            <div className="text-sm font-bold text-slate-800">2. QR Tuyến Hành Trình</div>
            <p className="text-[11px] text-slate-500">
              In trên tờ rơi Tour — Mở thẳng Radar kèm vạch dẫn đường của Hành trình được chọn.
            </p>
            <select
              value={selectedTourId}
              onChange={(e) => setSelectedTourId(Number(e.target.value))}
              className="w-full px-2.5 py-1.5 rounded-sm border border-slate-300 bg-white font-semibold"
            >
              {tours.length === 0 && <option value={0}>Chưa có Tour trong Zone này</option>}
              {tours.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.title_vi}
                </option>
              ))}
            </select>
          </div>

          <div className="flex justify-center py-2 bg-slate-50/70 rounded-sm border border-slate-100">
            <QRCodeCanvas
              id="qr-canvas-tour"
              value={tourQrUrl}
              size={168}
              level="H"
              marginSize={2}
              bgColor="#FFFFFF"
              fgColor="#1E293B"
            />
          </div>

          <div className="space-y-2">
            <div className="font-mono text-[10px] bg-slate-100 p-1.5 rounded-sm text-slate-600 truncate">
              {tourQrUrl}
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => downloadQrCanvas("qr-canvas-tour", `VNGUIDE-TOUR-${selectedTourId}`)}
                className="py-2 px-2 rounded-sm bg-[#1D4ED8] hover:bg-blue-800 text-white font-bold flex items-center justify-center gap-1 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Tải PNG</span>
              </button>
              <a
                href={tourQrUrl}
                target="_blank"
                rel="noreferrer"
                className="py-2 px-2 rounded-sm border border-slate-300 text-slate-700 hover:bg-slate-50 font-semibold flex items-center justify-center gap-1"
              >
                <span>Mở thử</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          </div>
        </div>

        {/* Card 3: Individual POI Table Sign QR */}
        <div className="bg-white border border-slate-200 border-t-4 border-t-[#1D4ED8] rounded-sm p-4 flex flex-col justify-between space-y-3 shadow-2xs">
          <div className="space-y-1.5">
            <div className="text-sm font-bold text-slate-800">3. QR Từng Trạm / Quán</div>
            <p className="text-[11px] text-slate-500">
              Dán tại bàn ăn hoặc bia di tích — Mở thẳng chi tiết điểm đó và tự phát thuyết minh.
            </p>
            <select
              value={selectedPoiId}
              onChange={(e) => setSelectedPoiId(Number(e.target.value))}
              className="w-full px-2.5 py-1.5 rounded-sm border border-slate-300 bg-white font-semibold"
            >
              {pois.length === 0 && <option value={0}>Chưa có POI trong Zone này</option>}
              {pois.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>

          <div className="flex justify-center py-2 bg-slate-50/70 rounded-sm border border-slate-100">
            <QRCodeCanvas
              id="qr-canvas-poi"
              value={poiQrUrl}
              size={168}
              level="H"
              marginSize={2}
              bgColor="#FFFFFF"
              fgColor="#1E293B"
            />
          </div>

          <div className="space-y-2">
            <div className="font-mono text-[10px] bg-slate-100 p-1.5 rounded-sm text-slate-600 truncate">
              {poiQrUrl}
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => downloadQrCanvas("qr-canvas-poi", `VNGUIDE-POI-${selectedPoiId}`)}
                className="py-2 px-2 rounded-sm bg-[#1D4ED8] hover:bg-blue-800 text-white font-bold flex items-center justify-center gap-1 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Tải PNG</span>
              </button>
              <a
                href={poiQrUrl}
                target="_blank"
                rel="noreferrer"
                className="py-2 px-2 rounded-sm border border-slate-300 text-slate-700 hover:bg-slate-50 font-semibold flex items-center justify-center gap-1"
              >
                <span>Mở thử</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          </div>
        </div>

        {/* Card 4: VIP Voucher Card QR */}
        <div className="bg-white border border-slate-200 border-t-4 border-t-[#1D4ED8] rounded-sm p-4 flex flex-col justify-between space-y-3 shadow-2xs">
          <div className="space-y-1.5">
            <div className="text-sm font-bold text-slate-800">4. QR Thẻ Voucher VIP</div>
            <p className="text-[11px] text-slate-500">
              In thẻ quà tặng VIP — Du khách quét là tự động nâng hạng VIP không cần nhập mã.
            </p>
            <select
              value={selectedVoucherCode}
              onChange={(e) => setSelectedVoucherCode(e.target.value)}
              className="w-full px-2.5 py-1.5 rounded-sm border border-slate-300 bg-white font-mono font-bold text-[#1D4ED8]"
            >
              {vouchers.length === 0 && <option value="">Chưa có mã Voucher</option>}
              {vouchers.map((v) => (
                <option key={v.id} value={v.code}>
                  {v.code} ({v.used_count}/{v.max_uses})
                </option>
              ))}
            </select>
          </div>

          <div className="flex justify-center py-2 bg-slate-50/70 rounded-sm border border-slate-100">
            <QRCodeCanvas
              id="qr-canvas-voucher"
              value={voucherQrUrl}
              size={168}
              level="H"
              marginSize={2}
              bgColor="#FFFFFF"
              fgColor="#1E293B"
            />
          </div>

          <div className="space-y-2">
            <div className="font-mono text-[10px] bg-slate-100 p-1.5 rounded-sm text-slate-600 truncate">
              {voucherQrUrl}
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() =>
                  downloadQrCanvas("qr-canvas-voucher", `VNGUIDE-VOUCHER-${selectedVoucherCode}`)
                }
                className="py-2 px-2 rounded-sm bg-[#1D4ED8] hover:bg-blue-800 text-white font-bold flex items-center justify-center gap-1 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Tải PNG</span>
              </button>
              <a
                href={voucherQrUrl}
                target="_blank"
                rel="noreferrer"
                className="py-2 px-2 rounded-sm border border-slate-300 text-slate-700 hover:bg-slate-50 font-semibold flex items-center justify-center gap-1"
              >
                <span>Mở thử</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
