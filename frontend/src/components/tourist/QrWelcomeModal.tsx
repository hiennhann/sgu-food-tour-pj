import { TouristApi } from "@/api/client";
import { LANGUAGE_OPTIONS, UI_DICT } from "@/i18n/translations";
import { useAudioStore } from "@/stores/useAudioStore";
import { useTouristStore } from "@/stores/useTouristStore";

export default function QrWelcomeModal() {
  const hasCompletedWelcome = useTouristStore((s) => s.hasCompletedWelcome);
  const lang = useTouristStore((s) => s.lang);
  const deviceId = useTouristStore((s) => s.deviceId);
  const setLang = useTouristStore((s) => s.setLang);
  const completeWelcome = useTouristStore((s) => s.completeWelcome);
  const unlockMobileAudio = useAudioStore((s) => s.unlockMobileAudio);

  if (hasCompletedWelcome) return null;

  const t = UI_DICT[lang];

  const handleStart = () => {
    unlockMobileAudio();
    completeWelcome();
    void TouristApi.logAction({
      device_id: deviceId,
      action_type: "SCAN_QR",
      language_code: lang,
      details: "Entered VNGUIDE Radar WebApp",
    });
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-800/30 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-4">
      <div className="w-full max-w-md bg-white border border-slate-200 rounded-md p-5 space-y-4 shadow-2xl">
        <div className="space-y-1 border-l-4 border-[#1D4ED8] pl-3">
          <div className="text-[10px] font-bold uppercase tracking-widest text-[#1D4ED8]">
            {t.welcomeKicker}
          </div>
          <h2 className="text-base font-bold text-slate-800 tracking-tight">
            {t.welcomeTitle}
          </h2>
        </div>

        <p className="text-xs text-slate-600 leading-relaxed">
          {t.welcomeDescription}
        </p>

        <div className="space-y-2 pt-2 border-t border-slate-100">
          <div className="text-[11px] font-semibold text-slate-600">
            {t.welcomeSelectLang}
          </div>
          <div className="grid grid-cols-5 gap-1.5">
            {LANGUAGE_OPTIONS.map((opt) => {
              const active = opt.code === lang;
              return (
                <button
                  key={opt.code}
                  type="button"
                  onClick={() => setLang(opt.code)}
                  className={`py-2 rounded-sm border text-xs font-bold transition cursor-pointer ${
                    active
                      ? "bg-[#1D4ED8] text-white border-[#1D4ED8]"
                      : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100"
                  }`}
                >
                  {opt.short}
                </button>
              );
            })}
          </div>
        </div>

        <button
          type="button"
          onClick={handleStart}
          className="w-full py-3 rounded-sm bg-[#1D4ED8] hover:bg-blue-800 text-white text-xs font-bold uppercase tracking-wider shadow-sm transition cursor-pointer"
        >
          {t.welcomeStartBtn}
        </button>
      </div>
    </div>
  );
}
