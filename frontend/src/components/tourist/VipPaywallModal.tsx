import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { X, CheckCircle2 } from "lucide-react";
import { TouristApi } from "@/api/client";
import { UI_DICT } from "@/i18n/translations";
import { useTouristStore } from "@/stores/useTouristStore";

export default function VipPaywallModal() {
  const paywallOpen = useTouristStore((s) => s.paywallOpen);
  const setPaywallOpen = useTouristStore((s) => s.setPaywallOpen);
  const deviceId = useTouristStore((s) => s.deviceId);
  const lang = useTouristStore((s) => s.lang);
  const setAccessStatus = useTouristStore((s) => s.setAccessStatus);
  const setVipToastVisible = useTouristStore((s) => s.setVipToastVisible);

  const [voucherCode, setVoucherCode] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  const t = UI_DICT[lang];

  const { data: paywall } = useQuery({
    queryKey: ["paywall-info", deviceId],
    queryFn: () => TouristApi.getPaywallInfo(deviceId),
    enabled: paywallOpen,
  });

  if (!paywallOpen) return null;

  const formattedFee = paywall
    ? lang === "vi"
      ? `${paywall.amount_vnd.toLocaleString("vi-VN")} VNĐ`
      : `${paywall.amount_vnd.toLocaleString("en-US")} VND`
    : "49,000 VND";

  const handleRedeem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!voucherCode.trim()) return;
    setSubmitting(true);
    setErrorMsg("");
    try {
      const updated = await TouristApi.redeemVoucher(deviceId, voucherCode.trim());
      setAccessStatus(updated);
      setPaywallOpen(false);
      setVipToastVisible(true);
      window.setTimeout(() => setVipToastVisible(false), 4500);
    } catch {
      setErrorMsg(t.paywallInvalidVoucher);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-800/30 backdrop-blur-[2px] flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white border border-slate-200 border-t-4 border-t-[#1D4ED8] rounded-md p-5 space-y-4 shadow-2xl max-h-[90vh] overflow-y-auto">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="text-[10px] font-bold uppercase tracking-widest text-[#1D4ED8]">
              {t.paywallKicker}
            </div>
            <h2 className="text-base font-bold text-slate-800 mt-0.5 leading-snug">
              {t.paywallTitle}
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setPaywallOpen(false)}
            title={t.paywallCloseBtn}
            className="p-1 rounded-sm border border-slate-200 text-slate-500 hover:bg-slate-50 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-xs text-slate-500 leading-relaxed">{t.paywallSubtitle}</p>

        {/* VietQR Payment Box */}
        <div className="bg-slate-50 border border-slate-200 rounded-sm p-4 text-center space-y-2.5">
          <div className="text-xs font-bold text-slate-800">
            {t.paywallOneTimeFee(formattedFee)}
          </div>

          {paywall?.vietqr_image_url ? (
            <img
              src={paywall.vietqr_image_url}
              alt="VietQR"
              className="w-44 h-44 object-contain mx-auto bg-white p-2 border border-slate-200 rounded-sm"
            />
          ) : (
            <div className="w-44 h-44 mx-auto bg-white border border-slate-200 rounded-sm flex items-center justify-center text-xs text-slate-400">
              QR...
            </div>
          )}

          {paywall?.transfer_content && (
            <div className="px-3 py-1.5 rounded-sm bg-blue-50 border border-blue-200 text-xs font-mono font-bold text-[#1D4ED8] inline-block">
              {t.paywallTransferMemo}: {paywall.transfer_content}
            </div>
          )}

          <div className="flex items-center justify-center gap-1.5 text-[11px] text-slate-600 pt-1">
            <CheckCircle2 className="w-3.5 h-3.5 text-[#1D4ED8] shrink-0" />
            <span>{t.paywallAutoUnlockHint}</span>
          </div>
        </div>

        {/* Voucher Code Form */}
        <form onSubmit={handleRedeem} className="space-y-2 pt-1 border-t border-slate-100">
          <label className="block text-[11px] font-bold text-slate-600">
            {t.paywallVoucherLabel}
          </label>
          <div className="flex gap-2">
            <input
              type="text"
              value={voucherCode}
              onChange={(e) => setVoucherCode(e.target.value)}
              placeholder={t.paywallVoucherPlaceholder}
              className="flex-1 px-3 py-2 rounded-sm border border-slate-300 bg-white text-xs font-mono text-slate-800 uppercase outline-none focus:border-[#1D4ED8]"
            />
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 rounded-sm bg-[#1D4ED8] hover:bg-blue-800 disabled:opacity-50 text-white text-xs font-bold transition cursor-pointer"
            >
              {t.paywallRedeemBtn}
            </button>
          </div>
          {errorMsg && <p className="text-[11px] font-medium text-red-600">{errorMsg}</p>}
        </form>
      </div>
    </div>
  );
}
