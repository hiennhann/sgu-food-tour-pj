import { FormEvent, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, Copy, Loader2, Plus, QrCode, Search, Trash2 } from "lucide-react";
import { AdminApi } from "@/api/client";

export default function AdminDevicesPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const { data: devices = [], isLoading: loadingDevices } = useQuery({
    queryKey: ["admin-devices"],
    queryFn: () => AdminApi.listDevices(),
    refetchInterval: 10000,
  });

  const { data: vouchers = [], isLoading: loadingVouchers } = useQuery({
    queryKey: ["admin-vouchers"],
    queryFn: () => AdminApi.listVouchers(),
  });

  const [deviceSearch, setDeviceSearch] = useState("");
  const [tierFilter, setTierFilter] = useState<"ALL" | "VIP" | "TRIAL">("ALL");

  const [vCode, setVCode] = useState("");
  const [vMaxUses, setVMaxUses] = useState(50);
  const [vNote, setVNote] = useState("");
  const [feedback, setFeedback] = useState("");

  const approveMutation = useMutation({
    mutationFn: (deviceId: string) =>
      AdminApi.approveDeviceVip(deviceId, "Admin xác nhận thanh toán VietQR"),
    onSuccess: (res) => {
      void queryClient.invalidateQueries({ queryKey: ["admin-devices"] });
      void queryClient.invalidateQueries({ queryKey: ["admin-stats"] });
      setFeedback(
        `Đã kích hoạt VIP cho thiết bị ${res.device_id} (Đã gửi tín hiệu mở khóa tức thì qua WebSocket!).`
      );
    },
  });

  const revokeMutation = useMutation({
    mutationFn: (deviceId: string) => AdminApi.revokeDeviceVip(deviceId),
    onSuccess: (res) => {
      void queryClient.invalidateQueries({ queryKey: ["admin-devices"] });
      void queryClient.invalidateQueries({ queryKey: ["admin-stats"] });
      setFeedback(`Đã thu hồi hạng VIP của thiết bị ${res.device_id}.`);
    },
  });

  const createVoucherMutation = useMutation({
    mutationFn: () =>
      AdminApi.createVoucher({
        code: vCode.trim().toUpperCase(),
        max_uses: vMaxUses,
        note: vNote.trim(),
      }),
    onSuccess: (v) => {
      void queryClient.invalidateQueries({ queryKey: ["admin-vouchers"] });
      setVCode("");
      setVNote("");
      setFeedback(`Đã phát hành mã Voucher VIP "${v.code}".`);
    },
    onError: () => {
      setFeedback("Không thể tạo mã Voucher (Mã có thể đã tồn tại hoặc quá ngắn).");
    },
  });

  const deleteVoucherMutation = useMutation({
    mutationFn: (id: number) => AdminApi.deleteVoucher(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["admin-vouchers"] });
      setFeedback("Đã xóa mã Voucher.");
    },
  });

  const filteredDevices = useMemo(() => {
    const q = deviceSearch.trim().toLowerCase();
    return devices.filter((d) => {
      if (tierFilter === "VIP" && !d.is_vip) return false;
      if (tierFilter === "TRIAL" && d.is_vip) return false;
      if (!q) return true;
      const shortMemo = `vkt ${d.device_id.slice(-8).toLowerCase()}`;
      return (
        d.device_id.toLowerCase().includes(q) ||
        shortMemo.includes(q) ||
        (d.payment_note || "").toLowerCase().includes(q)
      );
    });
  }, [devices, deviceSearch, tierFilter]);

  const handleCreateVoucher = (e: FormEvent) => {
    e.preventDefault();
    createVoucherMutation.mutate();
  };

  const generateRandomCode = () => {
    const suffix = Math.random().toString(36).substring(2, 7).toUpperCase();
    setVCode(`VNGUIDE-VIP-${suffix}`);
  };

  return (
    <div className="space-y-5 text-xs">
      {feedback && (
        <div className="p-3 rounded-sm bg-blue-50 border border-[#1D4ED8] text-slate-800 font-semibold">
          {feedback}
        </div>
      )}

      {/* Section 1: Live Device Sessions & Instant WebSocket VIP Approval */}
      <div className="bg-white border border-slate-200 rounded-sm p-4 space-y-3.5 shadow-2xs">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
          <div>
            <div className="font-bold uppercase tracking-wider text-[#1D4ED8]">
              Duyệt Thẻ VIP Tức Thời Cho Thiết Bị ({devices.length} phiên)
            </div>
            <p className="text-slate-500 mt-0.5">
              Thẻ VIP có hiệu lực xuyên suốt mọi Khu vực (Zones) trên toàn quốc. Bấm "Cấp quyền VIP" sẽ mở khóa ngay trên màn hình điện thoại khách qua WebSocket.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2" />
              <input
                value={deviceSearch}
                onChange={(e) => setDeviceSearch(e.target.value)}
                placeholder="Tìm mã VKT chuyển khoản hoặc Device ID..."
                className="pl-8 pr-3 py-1.5 rounded-sm border border-slate-300 w-64 outline-none focus:border-[#1D4ED8]"
              />
            </div>

            {(["ALL", "VIP", "TRIAL"] as const).map((tf) => (
              <button
                key={tf}
                type="button"
                onClick={() => setTierFilter(tf)}
                className={`px-2.5 py-1.5 rounded-sm border font-bold cursor-pointer ${
                  tierFilter === tf
                    ? "bg-[#1D4ED8] text-white border-[#1D4ED8]"
                    : "bg-white text-slate-600 border-slate-200"
                }`}
              >
                {tf === "ALL" ? "Tất cả" : tf === "VIP" ? "Hạng VIP" : "Đang dùng thử / Hết hạn"}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto max-h-80 overflow-y-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase text-slate-500">
                <th className="p-2.5">Mã Thiết Bị</th>
                <th className="p-2.5">Nội dung CK VietQR</th>
                <th className="p-2.5">Trạng thái</th>
                <th className="p-2.5">Phương thức / Ghi chú</th>
                <th className="p-2.5 text-right">Thao tác tức thời</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loadingDevices && (
                <tr>
                  <td colSpan={5} className="p-8 text-center">
                    <Loader2 className="w-5 h-5 animate-spin text-[#1D4ED8] inline" />
                  </td>
                </tr>
              )}

              {filteredDevices.map((d) => {
                const shortMemo = `VKT ${d.device_id.slice(-8).toUpperCase()}`;
                const expired = !d.is_vip && new Date(d.trial_expires_at).getTime() <= Date.now();
                return (
                  <tr key={d.id} className="hover:bg-slate-50/70">
                    <td className="p-2.5 font-mono font-bold text-slate-800">{d.device_id}</td>
                    <td className="p-2.5 font-mono text-[#1D4ED8] font-bold">{shortMemo}</td>
                    <td className="p-2.5">
                      {d.is_vip ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-sm bg-[#1D4ED8] text-white text-[10px] font-bold">
                          <CheckCircle2 className="w-3 h-3" />
                          THẺ VIP
                        </span>
                      ) : expired ? (
                        <span className="px-2 py-0.5 rounded-sm bg-slate-200 text-slate-700 text-[10px] font-bold">
                          HẾT HẠN 24H
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded-sm bg-blue-50 text-[#1D4ED8] text-[10px] font-bold">
                          TRIAL 24H
                        </span>
                      )}
                    </td>
                    <td className="p-2.5 text-slate-500">
                      {d.payment_note || d.unlock_method || "Tự động kích hoạt dùng thử"}
                    </td>
                    <td className="p-2.5 text-right">
                      {d.is_vip ? (
                        <button
                          type="button"
                          onClick={() => revokeMutation.mutate(d.device_id)}
                          className="px-2.5 py-1 rounded-sm border border-slate-300 text-slate-700 hover:bg-slate-100 font-semibold cursor-pointer"
                        >
                          Thu hồi VIP
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => approveMutation.mutate(d.device_id)}
                          className="px-3 py-1 rounded-sm bg-[#1D4ED8] hover:bg-blue-800 text-white font-bold cursor-pointer"
                        >
                          Cấp quyền VIP →
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}

              {!loadingDevices && filteredDevices.length === 0 && (
                <tr>
                  <td colSpan={5} className="p-8 text-center text-slate-400">
                    Chưa có thiết bị phù hợp bộ lọc.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Section 2: VIP Vouchers Management */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <form
          onSubmit={handleCreateVoucher}
          className="lg:col-span-5 bg-white border border-slate-200 border-t-4 border-t-[#1D4ED8] rounded-sm p-4 space-y-3 shadow-2xs"
        >
          <div className="flex items-center justify-between">
            <span className="font-bold uppercase tracking-wider text-[#1D4ED8]">
              Phát Hành Mã Voucher VIP Mới
            </span>
            <button
              type="button"
              onClick={generateRandomCode}
              className="text-[11px] font-bold text-[#1D4ED8] hover:underline cursor-pointer"
            >
              Sinh mã ngẫu nhiên
            </button>
          </div>

          <div>
            <label className="block font-semibold text-slate-600 mb-1">Mã Voucher *</label>
            <input
              required
              minLength={4}
              value={vCode}
              onChange={(e) => setVCode(e.target.value.toUpperCase())}
              placeholder="VD: HOIAN-VIP-2026"
              className="w-full px-3 py-1.5 rounded-sm border border-slate-300 font-mono uppercase outline-none focus:border-[#1D4ED8]"
            />
          </div>

          <div>
            <label className="block font-semibold text-slate-600 mb-1">
              Số lượt kích hoạt tối đa
            </label>
            <input
              type="number"
              min={1}
              max={10000}
              value={vMaxUses}
              onChange={(e) => setVMaxUses(Number(e.target.value))}
              className="w-full px-3 py-1.5 rounded-sm border border-slate-300 font-mono"
            />
          </div>

          <div>
            <label className="block font-semibold text-slate-600 mb-1">Ghi chú phát hành</label>
            <input
              value={vNote}
              onChange={(e) => setVNote(e.target.value)}
              placeholder="VD: Tặng đoàn khách lữ hành..."
              className="w-full px-3 py-1.5 rounded-sm border border-slate-300"
            />
          </div>

          <button
            type="submit"
            disabled={createVoucherMutation.isPending}
            className="w-full py-2 rounded-sm bg-[#1D4ED8] hover:bg-blue-800 text-white font-bold flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Tạo Mã Voucher VIP</span>
          </button>
        </form>

        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-sm p-4 space-y-3 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="font-bold uppercase tracking-wider text-slate-700">
              Danh Sách Mã Voucher Đang Lưu Hành ({vouchers.length})
            </span>
            <button
              type="button"
              onClick={() => navigate("/admin/qr-studio")}
              className="text-[11px] font-bold text-[#1D4ED8] flex items-center gap-1 hover:underline cursor-pointer"
            >
              <QrCode className="w-3.5 h-3.5" />
              <span>In thẻ QR Voucher →</span>
            </button>
          </div>

          <div className="divide-y divide-slate-100 max-h-72 overflow-y-auto">
            {loadingVouchers && (
              <div className="py-8 text-center">
                <Loader2 className="w-5 h-5 animate-spin text-[#1D4ED8] inline" />
              </div>
            )}

            {vouchers.map((v) => (
              <div key={v.id} className="py-2.5 flex items-center justify-between gap-2">
                <div>
                  <div className="font-mono font-bold text-[#1D4ED8] text-sm">{v.code}</div>
                  <div className="text-[11px] text-slate-500">
                    Đã dùng: <strong>{v.used_count}</strong> / {v.max_uses} lượt
                    {v.note ? ` • ${v.note}` : ""}
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      const link = `${window.location.origin}/unlock?code=${encodeURIComponent(v.code)}`;
                      void navigator.clipboard.writeText(link);
                      setFeedback(`Đã sao chép link kích hoạt: ${link}`);
                    }}
                    className="px-2.5 py-1 rounded-sm border border-slate-200 hover:border-[#1D4ED8] text-slate-700 font-semibold flex items-center gap-1 cursor-pointer"
                  >
                    <Copy className="w-3 h-3" />
                    <span>Copy Link</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteVoucherMutation.mutate(v.id)}
                    className="p-1.5 rounded-sm border border-slate-200 text-slate-400 hover:text-slate-700 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
