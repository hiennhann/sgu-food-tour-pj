import { useMemo, useState } from "react";
import { useOutletContext } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  Banknote,
  BarChart3,
  Download,
  FileClock,
  Loader2,
  RefreshCw,
  Search,
} from "lucide-react";
import { AdminApi } from "@/api/client";
import ZoneSelectCombobox from "@/components/admin/ZoneSelectCombobox";
import type { AdminOutletContext } from "@/layouts/AdminLayout";
import type { TrendGranularity } from "@/types/domain";

const ACTION_OPTIONS = [
  { value: "", label: "Tất cả hành động" },
  { value: "OPEN_APP", label: "OPEN_APP (Mở WebApp)" },
  { value: "SCAN_QR", label: "SCAN_QR (Quét cổng QR)" },
  { value: "ENTER_RADAR", label: "ENTER_RADAR (Vào vùng POI)" },
  { value: "PLAY_AUDIO", label: "PLAY_AUDIO (Nghe thuyết minh)" },
  { value: "VIEW_TOUR", label: "VIEW_TOUR (Bắt đầu hành trình)" },
  { value: "UNLOCK_VIP", label: "UNLOCK_VIP (Kích hoạt VIP)" },
];

const ACTION_LABELS: Record<string, string> = {
  OPEN_APP: "Mở ứng dụng WebApp",
  SCAN_QR: "Quét QR vào Bản đồ Radar",
  ENTER_RADAR: "Đi vào bán kính trạm POI",
  PLAY_AUDIO: "Phát âm thanh thuyết minh AI",
  VIEW_TOUR: "Khởi động tuyến Hành trình",
  UNLOCK_VIP: "Kích hoạt nâng hạng Thẻ VIP",
};

const LANG_LABELS: Record<string, string> = {
  vi: "Tiếng Việt (VI)",
  en: "English (EN)",
  ko: "한국어 - Hàn Quốc (KO)",
  zh: "中文 - Trung Quốc (ZH)",
  ja: "日本語 - Nhật Bản (JA)",
};

const TIME_RANGES: { label: string; days: number | null }[] = [
  { label: "Toàn thời gian", days: null },
  { label: "24 giờ qua", days: 1 },
  { label: "7 ngày qua", days: 7 },
  { label: "30 ngày qua", days: 30 },
];

const GRANULARITY_OPTIONS: { value: TrendGranularity; label: string; subtitle: string }[] = [
  { value: "day", label: "Theo Ngày", subtitle: "Chi tiết từng ngày gần nhất" },
  { value: "week", label: "Theo Tuần", subtitle: "Tổng hợp 12 tuần liên tiếp" },
  { value: "month", label: "Theo Tháng", subtitle: "Tổng hợp 12 tháng gần nhất" },
  { value: "year", label: "Theo Năm", subtitle: "Tổng hợp chu kỳ 5 năm" },
];

function formatVnd(amount: number): string {
  return `${amount.toLocaleString("vi-VN")} ₫`;
}

export default function AdminLogsPage() {
  const { zones } = useOutletContext<AdminOutletContext>();

  const [viewMode, setViewMode] = useState<"reports" | "revenue" | "logs">("reports");
  const [filterZoneId, setFilterZoneId] = useState<number | "all">("all");
  const [selectedDays, setSelectedDays] = useState<number | null>(null);
  const [granularity, setGranularity] = useState<TrendGranularity>("day");
  const [actionType, setActionType] = useState("");
  const [deviceQuery, setDeviceQuery] = useState("");

  const zoneIdParam = filterZoneId === "all" ? null : filterZoneId;

  const {
    data: stats,
    isLoading: loadingStats,
    refetch: refetchStats,
    isFetching: fetchingStats,
  } = useQuery({
    queryKey: ["admin-report-stats", zoneIdParam, selectedDays, granularity],
    queryFn: () => AdminApi.getDashboardStats(zoneIdParam, selectedDays, granularity),
    enabled: viewMode === "reports",
  });

  const {
    data: revenue,
    isLoading: loadingRevenue,
    refetch: refetchRevenue,
    isFetching: fetchingRevenue,
  } = useQuery({
    queryKey: ["admin-revenue-report", selectedDays, granularity],
    queryFn: () => AdminApi.getRevenueReport(selectedDays, granularity),
    enabled: viewMode === "revenue",
  });

  const {
    data: logs = [],
    isLoading: loadingLogs,
    refetch: refetchLogs,
    isFetching: fetchingLogs,
  } = useQuery({
    queryKey: ["admin-logs", zoneIdParam, selectedDays, actionType, deviceQuery],
    queryFn: () =>
      AdminApi.listLogs({
        zone_id: zoneIdParam,
        days: selectedDays,
        action_type: actionType || undefined,
        device_id: deviceQuery.trim() || undefined,
        limit: 300,
      }),
    enabled: viewMode === "logs",
  });

  const totalLangCount = useMemo(
    () => (stats?.language_breakdown || []).reduce((acc, x) => acc + x.count, 0),
    [stats?.language_breakdown]
  );

  const handleExportCsv = () => {
    let csvContent = "\uFEFF"; // UTF-8 BOM for clean Vietnamese display in Excel
    const dateStamp = new Date().toISOString().slice(0, 10);
    let filename = `VNGUIDE-Export-${dateStamp}.csv`;

    if (viewMode === "reports" && stats) {
      csvContent += "Hang,Ten Diem Den (POI),Khu Vuc (Zone),Tinh/Thanh,Luot Tuong Tac\n";
      stats.top_pois.forEach((p, idx) => {
        csvContent += `${idx + 1},"${p.name.replace(/"/g, '""')}","${p.zone_name || ""}","${p.province || ""}",${p.interactions}\n`;
      });
      filename = `VNGUIDE-BaoCao-TopPOI-${dateStamp}.csv`;
    } else if (viewMode === "revenue" && revenue) {
      csvContent += "Thoi Gian Mo Khoa,Ma Thiet Bi,Noi Dung CK VietQR,Phuong Thuc,Ghi Chu,Doanh Thu Uoc Tinh (VND)\n";
      revenue.vip_sessions.forEach((s) => {
        const memo = `VKT ${s.device_id.slice(-8).toUpperCase()}`;
        csvContent += `"${new Date(s.unlocked_at).toLocaleString("vi-VN")}","${s.device_id}","${memo}","${s.unlock_method}","${(s.payment_note || "").replace(/"/g, '""')}",${s.estimated_vnd}\n`;
      });
      filename = `VNGUIDE-BaoCao-DoanhThu-${dateStamp}.csv`;
    } else {
      csvContent += "Thoi Gian,Ma Thiet Bi,Hanh Dong,Ngon Ngu,POI ID,Tour ID,Chi Tiet\n";
      logs.forEach((l) => {
        csvContent += `"${new Date(l.created_at).toLocaleString("vi-VN")}","${l.device_id}","${l.action_type}","${l.language_code}",${l.poi_id || ""},${l.tour_id || ""},"${(l.details || "").replace(/"/g, '""')}"\n`;
      });
      filename = `VNGUIDE-NhatKy-${dateStamp}.csv`;
    }

    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const renderGranularityButtons = () => (
    <div className="inline-flex rounded-sm border border-slate-300 bg-slate-50 p-0.5 self-start">
      {GRANULARITY_OPTIONS.map((opt) => {
        const active = granularity === opt.value;
        return (
          <button
            key={opt.value}
            type="button"
            onClick={() => setGranularity(opt.value)}
            className={`px-2.5 py-1 rounded-sm text-[11px] font-bold transition cursor-pointer ${
              active
                ? "bg-[#1D4ED8] text-white shadow-2xs"
                : "text-slate-600 hover:text-slate-800"
            }`}
          >
            {opt.label.replace("Theo ", "")}
          </button>
        );
      })}
    </div>
  );

  return (
    <div className="space-y-4 text-xs">
      {/* Unified Header: 3-Mode Switcher + Time Range Pills + Export CSV */}
      <div className="bg-white border border-slate-200 rounded-sm p-3.5 space-y-3 shadow-2xs">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          {/* 3-Tab Segmented Switcher */}
          <div className="inline-flex flex-wrap rounded-sm border border-slate-300 bg-slate-50 p-0.5 self-start">
            <button
              type="button"
              onClick={() => setViewMode("reports")}
              className={`px-3.5 py-1.5 rounded-sm font-bold flex items-center gap-1.5 transition cursor-pointer ${
                viewMode === "reports"
                  ? "bg-[#1D4ED8] text-white shadow-2xs"
                  : "text-slate-600 hover:text-slate-800"
              }`}
            >
              <BarChart3 className="w-3.5 h-3.5" />
              <span>Biểu đồ Lượt khách</span>
            </button>

            <button
              type="button"
              onClick={() => setViewMode("revenue")}
              className={`px-3.5 py-1.5 rounded-sm font-bold flex items-center gap-1.5 transition cursor-pointer ${
                viewMode === "revenue"
                  ? "bg-[#1D4ED8] text-white shadow-2xs"
                  : "text-slate-600 hover:text-slate-800"
              }`}
            >
              <Banknote className="w-3.5 h-3.5" />
              <span>Báo cáo Doanh thu</span>
            </button>

            <button
              type="button"
              onClick={() => setViewMode("logs")}
              className={`px-3.5 py-1.5 rounded-sm font-bold flex items-center gap-1.5 transition cursor-pointer ${
                viewMode === "logs"
                  ? "bg-[#1D4ED8] text-white shadow-2xs"
                  : "text-slate-600 hover:text-slate-800"
              }`}
            >
              <FileClock className="w-3.5 h-3.5" />
              <span>Nhật ký Chi tiết</span>
            </button>
          </div>

          {/* Time Period Pills + Export CSV */}
          <div className="flex flex-wrap items-center gap-1.5">
            {TIME_RANGES.map((tr) => {
              const active = selectedDays === tr.days;
              return (
                <button
                  key={tr.label}
                  type="button"
                  onClick={() => setSelectedDays(tr.days)}
                  className={`px-2.5 py-1.5 rounded-sm border font-semibold cursor-pointer ${
                    active
                      ? "bg-blue-50 border-[#1D4ED8] text-[#1D4ED8] font-bold"
                      : "bg-white border-slate-200 text-slate-600 hover:bg-slate-50"
                  }`}
                >
                  {tr.label}
                </button>
              );
            })}

            <button
              type="button"
              onClick={handleExportCsv}
              className="px-3 py-1.5 rounded-sm border border-[#1D4ED8] text-[#1D4ED8] hover:bg-blue-50 font-bold flex items-center gap-1.5 cursor-pointer ml-1"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Xuất CSV</span>
            </button>
          </div>
        </div>

        {/* Second Row: Contextual Scope & Filters */}
        <div className="pt-2.5 border-t border-slate-100 flex flex-col xl:flex-row xl:items-center xl:justify-between gap-3">
          {viewMode === "revenue" ? (
            <div className="flex flex-wrap items-center gap-2 text-slate-600">
              <span className="px-2 py-0.5 rounded-sm bg-blue-50 text-[#1D4ED8] font-bold text-[10px] uppercase">
                PHẠM VI TOÀN QUỐC
              </span>
              <span>
                Thẻ VIP có hiệu lực đa khu vực — Doanh thu ước tính trực tiếp từ phiên thiết bị VIP ×{" "}
                <strong className="text-slate-800">
                  {formatVnd(revenue?.unit_price_vnd ?? 49000)}
                </strong>
              </span>
            </div>
          ) : (
            <div className="flex flex-col md:flex-row md:items-center gap-2.5">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 shrink-0">
                Phạm vi Khu vực:
              </span>
              <ZoneSelectCombobox
                zones={zones}
                value={filterZoneId}
                onChange={(val) => setFilterZoneId(val)}
                allowAll={true}
              />
            </div>
          )}

          {viewMode === "logs" ? (
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={actionType}
                onChange={(e) => setActionType(e.target.value)}
                className="px-2.5 py-2 rounded-sm border border-slate-300 bg-white font-semibold"
              >
                {ACTION_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>

              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
                <input
                  value={deviceQuery}
                  onChange={(e) => setDeviceQuery(e.target.value)}
                  placeholder="Tìm theo Device ID..."
                  className="pl-8 pr-3 py-2 rounded-sm border border-slate-300 bg-white w-44 outline-none focus:border-[#1D4ED8]"
                />
              </div>

              <button
                type="button"
                onClick={() => void refetchLogs()}
                className="px-3 py-2 rounded-sm border border-slate-300 bg-white hover:bg-slate-50 font-semibold flex items-center gap-1.5 cursor-pointer"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 ${fetchingLogs ? "animate-spin text-[#1D4ED8]" : ""}`}
                />
                <span>Làm mới</span>
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() =>
                viewMode === "revenue" ? void refetchRevenue() : void refetchStats()
              }
              className="px-3 py-1.5 rounded-sm border border-slate-300 bg-white hover:bg-slate-50 font-semibold flex items-center gap-1.5 self-start xl:self-auto cursor-pointer"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${
                  fetchingStats || fetchingRevenue ? "animate-spin text-[#1D4ED8]" : ""
                }`}
              />
              <span>Cập nhật số liệu</span>
            </button>
          )}
        </div>
      </div>

      {/* ========================================== */}
      {/* VIEW 1: VISITOR ANALYTICS & VISUAL REPORTS */}
      {/* ========================================== */}
      {viewMode === "reports" && (
        <>
          {loadingStats ? (
            <div className="bg-white border border-slate-200 rounded-sm p-14 flex justify-center">
              <Loader2 className="w-6 h-6 animate-spin text-[#1D4ED8]" />
            </div>
          ) : (
            <div className="space-y-4">
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                <div className="bg-white border border-slate-200 border-l-4 border-l-[#1D4ED8] rounded-sm p-3.5 shadow-2xs">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                    Tổng Lượt Tương Tác
                  </div>
                  <div className="text-2xl font-extrabold text-[#1D4ED8] mt-1">
                    {stats?.kpis.total_logs ?? 0}
                  </div>
                  <div className="text-[11px] text-slate-400">Sự kiện ghi nhận trong kỳ</div>
                </div>

                <div className="bg-white border border-slate-200 rounded-sm p-3.5 shadow-2xs">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                    Lượt Đi Vào Vùng Radar
                  </div>
                  <div className="text-2xl font-extrabold text-slate-800 mt-1">
                    {stats?.kpis.radar_entries ?? 0}
                  </div>
                  <div className="text-[11px] text-slate-400">Kích hoạt Geofence tự động</div>
                </div>

                <div className="bg-white border border-slate-200 rounded-sm p-3.5 shadow-2xs">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                    Lượt Phát Thuyết Minh AI
                  </div>
                  <div className="text-2xl font-extrabold text-slate-800 mt-1">
                    {stats?.kpis.audio_plays ?? 0}
                  </div>
                  <div className="text-[11px] text-slate-400">Tổng lượt nghe Audio đa ngữ</div>
                </div>

                <div className="bg-white border border-slate-200 rounded-sm p-3.5 shadow-2xs">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                    Chuyển Đổi Hạng VIP
                  </div>
                  <div className="text-2xl font-extrabold text-slate-800 mt-1">
                    {stats?.kpis.vip_devices ?? 0}
                    <span className="text-xs font-semibold text-slate-400 ml-1">
                      / {stats?.kpis.total_devices ?? 0} máy
                    </span>
                  </div>
                  <div className="text-[11px] text-[#1D4ED8] font-semibold">
                    {stats?.kpis.total_devices
                      ? `${Math.round((stats.kpis.vip_devices / stats.kpis.total_devices) * 100)}% tỷ lệ VIP`
                      : "0% tỷ lệ VIP"}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                <div className="lg:col-span-7 bg-white border border-slate-200 rounded-sm p-4 space-y-3 shadow-2xs">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold uppercase tracking-wider text-slate-700">
                      Bảng Xếp Hạng Top Điểm Đến Thu Hút Nhất
                    </span>
                    <span className="text-[11px] text-slate-400">
                      Hiển thị đầy đủ tên địa điểm & Khu vực
                    </span>
                  </div>

                  <div className="space-y-2.5">
                    {(stats?.top_pois || []).map((p, idx) => {
                      const maxVal = Math.max(1, stats?.top_pois?.[0]?.interactions || 1);
                      const pct = Math.round((p.interactions / maxVal) * 100);
                      return (
                        <div key={p.poi_id} className="space-y-1">
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2 min-w-0">
                              <span className="px-1.5 py-0.5 rounded-sm bg-blue-50 text-[#1D4ED8] font-mono text-[10px] font-extrabold shrink-0">
                                #{String(idx + 1).padStart(2, "0")}
                              </span>
                              <span className="font-bold text-slate-800 truncate">
                                {p.name}
                              </span>
                              {p.province && (
                                <span className="px-1.5 py-0.5 rounded-sm bg-slate-100 text-slate-500 text-[10px] font-semibold shrink-0 hidden sm:inline">
                                  {p.province}
                                </span>
                              )}
                            </div>
                            <span className="font-mono font-bold text-[#1D4ED8] shrink-0">
                              {p.interactions} lượt
                            </span>
                          </div>
                          <div className="h-2 w-full bg-slate-100 rounded-sm overflow-hidden">
                            <div
                              className="h-full bg-[#1D4ED8] transition-all"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}

                    {(!stats?.top_pois || stats.top_pois.length === 0) && (
                      <div className="py-12 text-center text-slate-400">
                        Chưa có dữ liệu tương tác tại các điểm đến trong khoảng thời gian này.
                      </div>
                    )}
                  </div>
                </div>

                <div className="lg:col-span-5 bg-white border border-slate-200 rounded-sm p-4 space-y-3 shadow-2xs">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold uppercase tracking-wider text-slate-700">
                      Cơ Cấu Ngôn Ngữ Du Khách
                    </span>
                    <span className="text-[11px] font-mono text-slate-400">
                      5 ngôn ngữ hỗ trợ
                    </span>
                  </div>

                  <div className="space-y-3 pt-1">
                    {(stats?.language_breakdown || []).map((item) => {
                      const share =
                        totalLangCount > 0
                          ? Math.round((item.count / totalLangCount) * 100)
                          : 0;
                      return (
                        <div key={item.language_code} className="space-y-1">
                          <div className="flex items-center justify-between">
                            <span className="font-bold text-slate-700">
                              {LANG_LABELS[item.language_code] ||
                                item.language_code.toUpperCase()}
                            </span>
                            <span className="font-mono text-slate-600">
                              <strong>{share}%</strong> ({item.count} lượt)
                            </span>
                          </div>
                          <div className="h-2 w-full bg-slate-100 rounded-sm overflow-hidden">
                            <div
                              className="h-full bg-[#1D4ED8]"
                              style={{ width: `${Math.max(share, 3)}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}

                    {(!stats?.language_breakdown || stats.language_breakdown.length === 0) && (
                      <div className="py-12 text-center text-slate-400">
                        Chưa có thống kê ngôn ngữ du khách.
                      </div>
                    )}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                <div className="lg:col-span-7 bg-white border border-slate-200 rounded-sm p-4 space-y-3 shadow-2xs">
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                    <div>
                      <div className="text-xs font-bold uppercase tracking-wider text-slate-700">
                        Xu Hướng Tương Tác (
                        {GRANULARITY_OPTIONS.find((g) => g.value === granularity)?.label})
                      </div>
                      <div className="text-[11px] text-slate-400">
                        {GRANULARITY_OPTIONS.find((g) => g.value === granularity)?.subtitle}
                      </div>
                    </div>

                    {renderGranularityButtons()}
                  </div>

                  <div className="h-56 w-full">
                    {stats?.daily_trend && stats.daily_trend.length > 0 ? (
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart
                          data={stats.daily_trend}
                          margin={{ top: 8, right: 12, left: -18, bottom: 0 }}
                        >
                          <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                          <XAxis dataKey="day" tick={{ fontSize: 10, fill: "#475569" }} />
                          <YAxis allowDecimals={false} tick={{ fontSize: 10, fill: "#475569" }} />
                          <Tooltip
                            contentStyle={{
                              fontSize: "12px",
                              borderRadius: "2px",
                              borderColor: "#CBD5E1",
                            }}
                          />
                          <Bar
                            dataKey="count"
                            name="Tổng tương tác"
                            fill="#1D4ED8"
                            radius={[2, 2, 0, 0]}
                          />
                          <Bar
                            dataKey="audio_count"
                            name="Lượt nghe Audio"
                            fill="#93C5FD"
                            radius={[2, 2, 0, 0]}
                          />
                        </BarChart>
                      </ResponsiveContainer>
                    ) : (
                      <div className="h-full flex items-center justify-center text-slate-400">
                        Chưa có dữ liệu xu hướng tương tác.
                      </div>
                    )}
                  </div>
                </div>

                <div className="lg:col-span-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="bg-white border border-slate-200 rounded-sm p-4 space-y-2.5 shadow-2xs">
                    <div className="text-xs font-bold uppercase tracking-wider text-slate-700">
                      So Sánh Giữa Các Khu Vực
                    </div>
                    <div className="divide-y divide-slate-100">
                      {(stats?.zone_breakdown || []).map((z) => (
                        <div
                          key={z.zone_id}
                          className="py-2 flex items-center justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <div className="font-bold text-slate-800 truncate">
                              {z.zone_name}
                            </div>
                            <div className="text-[10px] text-slate-400">{z.province}</div>
                          </div>
                          <span className="px-2 py-0.5 rounded-sm bg-blue-50 text-[#1D4ED8] font-mono font-bold shrink-0">
                            {z.interactions}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="bg-white border border-slate-200 rounded-sm p-4 space-y-2.5 shadow-2xs">
                    <div className="text-xs font-bold uppercase tracking-wider text-slate-700">
                      Phễu Hành Vi Du Khách
                    </div>
                    <div className="divide-y divide-slate-100">
                      {(stats?.action_breakdown || []).map((a) => (
                        <div
                          key={a.action_type}
                          className="py-2 flex items-center justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <div className="font-mono font-bold text-slate-800 text-[11px]">
                              {a.action_type}
                            </div>
                            <div className="text-[10px] text-slate-400 truncate">
                              {ACTION_LABELS[a.action_type] || "Tương tác hệ thống"}
                            </div>
                          </div>
                          <span className="font-mono font-bold text-[#1D4ED8] shrink-0">
                            {a.count}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </>
      )}

      {/* ========================================== */}
      {/* VIEW 2: NATIONWIDE REVENUE REPORT          */}
      {/* ========================================== */}
      {viewMode === "revenue" && (
        <>
          {loadingRevenue ? (
            <div className="bg-white border border-slate-200 rounded-sm p-14 flex justify-center">
              <Loader2 className="w-6 h-6 animate-spin text-[#1D4ED8]" />
            </div>
          ) : (
            <div className="space-y-4">
              {/* 4 Financial KPI Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div className="bg-white border border-slate-200 border-l-4 border-l-[#1D4ED8] rounded-sm p-3.5 shadow-2xs">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                    Tổng Doanh Thu Ước Tính
                  </div>
                  <div className="text-2xl font-extrabold text-[#1D4ED8] mt-1">
                    {formatVnd(revenue?.summary.total_estimated_vnd ?? 0)}
                  </div>
                  <div className="text-[11px] text-slate-400">
                    {revenue?.summary.total_vip_count ?? 0} thiết bị VIP ×{" "}
                    {formatVnd(revenue?.unit_price_vnd ?? 49000)}
                  </div>
                </div>

                <div className="bg-white border border-slate-200 rounded-sm p-3.5 shadow-2xs">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                    Doanh Thu Duyệt VietQR
                  </div>
                  <div className="text-2xl font-extrabold text-slate-800 mt-1">
                    {formatVnd(revenue?.summary.vietqr_revenue_vnd ?? 0)}
                  </div>
                  <div className="text-[11px] text-slate-400">
                    {revenue?.summary.vietqr_count ?? 0} lượt chuyển khoản ngân hàng
                  </div>
                </div>

                <div className="bg-white border border-slate-200 rounded-sm p-3.5 shadow-2xs">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                    Giá Trị Quy Đổi Voucher
                  </div>
                  <div className="text-2xl font-extrabold text-slate-800 mt-1">
                    {formatVnd(revenue?.summary.voucher_estimated_vnd ?? 0)}
                  </div>
                  <div className="text-[11px] text-slate-400">
                    {revenue?.summary.voucher_count ?? 0} lượt kích hoạt mã QR Voucher
                  </div>
                </div>

                <div className="bg-white border border-slate-200 rounded-sm p-3.5 shadow-2xs">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                    Đơn Giá Niêm Yết / Thẻ
                  </div>
                  <div className="text-2xl font-extrabold text-slate-800 mt-1">
                    {formatVnd(revenue?.unit_price_vnd ?? 49000)}
                  </div>
                  <div className="text-[11px] text-[#1D4ED8] font-semibold">
                    {revenue?.summary.total_devices
                      ? `Tỷ lệ lên VIP: ${Math.round(
                          (revenue.summary.total_vip_count / revenue.summary.total_devices) *
                            100
                        )}%`
                      : "Chưa phát sinh thiết bị"}
                  </div>
                </div>
              </div>

              {/* Revenue Trend Chart by Day / Week / Month / Year */}
              <div className="bg-white border border-slate-200 rounded-sm p-4 space-y-3 shadow-2xs">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                  <div>
                    <div className="text-xs font-bold uppercase tracking-wider text-slate-700">
                      Biểu Đồ Doanh Thu Ước Tính (
                      {GRANULARITY_OPTIONS.find((g) => g.value === granularity)?.label})
                    </div>
                    <div className="text-[11px] text-slate-400">
                      Phân tách doanh thu Chuyển khoản VietQR và giá trị quy đổi Voucher theo thời gian mở khóa VIP
                    </div>
                  </div>

                  {renderGranularityButtons()}
                </div>

                <div className="h-64 w-full">
                  {revenue?.revenue_trend && revenue.revenue_trend.length > 0 ? (
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={revenue.revenue_trend}
                        margin={{ top: 8, right: 16, left: 8, bottom: 0 }}
                      >
                        <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                        <XAxis dataKey="label" tick={{ fontSize: 10, fill: "#475569" }} />
                        <YAxis
                          tickFormatter={(val: number) =>
                            val >= 1000 ? `${Math.round(val / 1000)}k` : String(val)
                          }
                          tick={{ fontSize: 10, fill: "#475569" }}
                        />
                        <Tooltip
                          formatter={(value: number) => formatVnd(Number(value))}
                          contentStyle={{
                            fontSize: "12px",
                            borderRadius: "2px",
                            borderColor: "#CBD5E1",
                          }}
                        />
                        <Bar
                          dataKey="vietqr_vnd"
                          name="Chuyển khoản VietQR"
                          stackId="rev"
                          fill="#1D4ED8"
                          radius={[0, 0, 0, 0]}
                        />
                        <Bar
                          dataKey="voucher_vnd"
                          name="Quy đổi Voucher"
                          stackId="rev"
                          fill="#93C5FD"
                          radius={[2, 2, 0, 0]}
                        />
                      </BarChart>
                    </ResponsiveContainer>
                  ) : (
                    <div className="h-full flex items-center justify-center text-slate-400">
                      Chưa có dữ liệu doanh thu VIP.
                    </div>
                  )}
                </div>
              </div>

              {/* VIP Sessions Reconciliation Table */}
              <div className="bg-white border border-slate-200 rounded-sm overflow-x-auto shadow-2xs">
                <div className="p-3.5 border-b border-slate-200 flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-700">
                    Danh Sách Thiết Bị Đã Mở Khóa VIP ({revenue?.vip_sessions.length ?? 0})
                  </span>
                  <span className="text-[11px] text-slate-400">
                    Bấm "Xuất CSV" phía trên để tải bảng đối soát về Excel
                  </span>
                </div>

                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase text-slate-500">
                      <th className="p-3">Thời điểm kích hoạt</th>
                      <th className="p-3">Mã Thiết Bị</th>
                      <th className="p-3">Mã CK VietQR</th>
                      <th className="p-3">Kênh mở khóa</th>
                      <th className="p-3">Ghi chú</th>
                      <th className="p-3 text-right">Mức tính</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {(revenue?.vip_sessions || []).map((s) => (
                      <tr key={s.device_id} className="hover:bg-slate-50/70">
                        <td className="p-3 font-mono text-[11px] text-slate-500 whitespace-nowrap">
                          {new Date(s.unlocked_at).toLocaleString("vi-VN")}
                        </td>
                        <td className="p-3 font-mono font-bold text-slate-800 whitespace-nowrap">
                          {s.device_id}
                        </td>
                        <td className="p-3 font-mono font-bold text-[#1D4ED8] whitespace-nowrap">
                          VKT {s.device_id.slice(-8).toUpperCase()}
                        </td>
                        <td className="p-3 whitespace-nowrap">
                          <span
                            className={`px-2 py-0.5 rounded-sm font-mono text-[10px] font-bold ${
                              s.unlock_method === "QR_VOUCHER"
                                ? "bg-blue-50 text-[#1D4ED8]"
                                : "bg-[#1D4ED8] text-white"
                            }`}
                          >
                            {s.unlock_method === "QR_VOUCHER" ? "QR VOUCHER" : "VIETQR"}
                          </span>
                        </td>
                        <td className="p-3 text-slate-600 max-w-xs truncate">
                          {s.payment_note || "—"}
                        </td>
                        <td className="p-3 text-right font-mono font-bold text-slate-800 whitespace-nowrap">
                          {formatVnd(s.estimated_vnd)}
                        </td>
                      </tr>
                    ))}

                    {(!revenue?.vip_sessions || revenue.vip_sessions.length === 0) && (
                      <tr>
                        <td colSpan={6} className="p-10 text-center text-slate-400">
                          Chưa có thiết bị nào kích hoạt VIP trong khoảng thời gian này.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      )}

      {/* ========================================== */}
      {/* VIEW 3: DETAILED CHRONOLOGICAL LOGS TABLE  */}
      {/* ========================================== */}
      {viewMode === "logs" && (
        <div className="bg-white border border-slate-200 rounded-sm overflow-x-auto shadow-2xs">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase text-slate-500">
                <th className="p-3">Thời gian</th>
                <th className="p-3">Thiết Bị</th>
                <th className="p-3">Hành động</th>
                <th className="p-3">Ngôn ngữ</th>
                <th className="p-3">Liên kết</th>
                <th className="p-3">Chi tiết</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loadingLogs && (
                <tr>
                  <td colSpan={6} className="p-10 text-center">
                    <Loader2 className="w-5 h-5 animate-spin text-[#1D4ED8] inline" />
                  </td>
                </tr>
              )}

              {logs.map((item) => (
                <tr key={item.id} className="hover:bg-slate-50/70">
                  <td className="p-3 font-mono text-[11px] text-slate-500 whitespace-nowrap">
                    {new Date(item.created_at).toLocaleString("vi-VN")}
                  </td>
                  <td className="p-3 font-mono font-bold text-slate-800 whitespace-nowrap">
                    {item.device_id}
                  </td>
                  <td className="p-3 whitespace-nowrap">
                    <span className="px-2 py-0.5 rounded-sm bg-blue-50 text-[#1D4ED8] font-mono text-[10px] font-bold">
                      {item.action_type}
                    </span>
                  </td>
                  <td className="p-3 font-mono uppercase text-slate-600">
                    {item.language_code}
                  </td>
                  <td className="p-3 font-mono text-[11px] text-slate-500 whitespace-nowrap">
                    {item.poi_id
                      ? `POI #${item.poi_id}`
                      : item.tour_id
                      ? `Tour #${item.tour_id}`
                      : "—"}
                  </td>
                  <td className="p-3 text-slate-600 max-w-md truncate">
                    {item.details || "—"}
                  </td>
                </tr>
              ))}

              {!loadingLogs && logs.length === 0 && (
                <tr>
                  <td colSpan={6} className="p-10 text-center text-slate-400">
                    Không có nhật ký hoạt động nào khớp với bộ lọc hiện tại.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
