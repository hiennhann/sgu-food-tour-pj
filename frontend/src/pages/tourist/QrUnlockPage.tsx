import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { CheckCircle2, Loader2, AlertCircle } from "lucide-react";
import { TouristApi } from "@/api/client";
import { UI_DICT } from "@/i18n/translations";
import { useTouristStore } from "@/stores/useTouristStore";

export default function QrUnlockPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const deviceId = useTouristStore((s) => s.deviceId);
  const lang = useTouristStore((s) => s.lang);
  const setAccessStatus = useTouristStore((s) => s.setAccessStatus);
  const completeWelcome = useTouristStore((s) => s.completeWelcome);

  const [state, setState] = useState<"loading" | "success" | "error">("loading");
  const t = UI_DICT[lang];

  useEffect(() => {
    const code = searchParams.get("code") || searchParams.get("token") || "";
    if (!code.trim()) {
      setState("error");
      return;
    }

    TouristApi.redeemVoucher(deviceId, code.trim())
      .then((updated) => {
        setAccessStatus(updated);
        completeWelcome();
        setState("success");
        window.setTimeout(() => navigate("/"), 1800);
      })
      .catch(() => {
        setState("error");
      });
  }, [deviceId, searchParams, setAccessStatus, completeWelcome, navigate]);

  return (
    <div className="flex-1 flex items-center justify-center p-6">
      <div className="w-full max-w-sm bg-white border border-slate-200 border-t-4 border-t-[#1D4ED8] rounded-sm p-6 text-center space-y-3 shadow-md">
        {state === "loading" && (
          <>
            <Loader2 className="w-7 h-7 animate-spin text-[#1D4ED8] mx-auto" />
            <div className="text-xs font-semibold text-slate-600">
              {t.qrUnlockVerifying}
            </div>
          </>
        )}

        {state === "success" && (
          <>
            <CheckCircle2 className="w-8 h-8 text-[#1D4ED8] mx-auto" />
            <div className="text-sm font-bold text-slate-800">
              {t.qrUnlockSuccessTitle}
            </div>
          </>
        )}

        {state === "error" && (
          <>
            <AlertCircle className="w-8 h-8 text-red-600 mx-auto" />
            <div className="text-xs font-medium text-slate-600">
              {t.paywallInvalidVoucher}
            </div>
            <button
              type="button"
              onClick={() => navigate("/")}
              className="px-4 py-2 rounded-sm bg-[#1D4ED8] text-white text-xs font-bold cursor-pointer"
            >
              {t.backToRadarMap}
            </button>
          </>
        )}
      </div>
    </div>
  );
}
