import { ChangeEvent, FormEvent, useEffect, useMemo, useState } from "react";
import { useOutletContext } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Loader2, Sparkles, Upload, Volume2 } from "lucide-react";
import { AdminApi, resolveMediaUrl } from "@/api/client";
import ZoneSelectCombobox from "@/components/admin/ZoneSelectCombobox";
import type { AdminOutletContext } from "@/layouts/AdminLayout";
import { useAdminStore } from "@/stores/useAdminStore";

const LANG_TABS = [
  { code: "vi", label: "Tiếng Việt (Gốc)" },
  { code: "en", label: "English (EN)" },
  { code: "ko", label: "한국어 (KO)" },
  { code: "zh", label: "中文 (ZH)" },
  { code: "ja", label: "日本語 (JA)" },
];

export default function AdminLocalizationPage() {
  const queryClient = useQueryClient();
  const { zones } = useOutletContext<AdminOutletContext>();

  const manageZoneId = useAdminStore((s) => s.manageZoneId);
  const setManageZoneId = useAdminStore((s) => s.setManageZoneId);

  const activeZone = useMemo(
    () => zones.find((z) => z.id === manageZoneId) || zones[0] || null,
    [zones, manageZoneId]
  );

  const { data: pois = [], isLoading: loadingPois } = useQuery({
    queryKey: ["admin-pois", activeZone?.id],
    queryFn: () => AdminApi.listPois(activeZone?.id ?? null),
    enabled: Boolean(activeZone),
  });

  const [selectedPoiId, setSelectedPoiId] = useState<number | null>(null);
  const [activeLang, setActiveLang] = useState<string>("en");
  const [voiceGender, setVoiceGender] = useState<"female" | "male">("female");
  const [uploadingMp3, setUploadingMp3] = useState(false);
  const [statusMsg, setStatusMsg] = useState("");

  const [tName, setTName] = useState("");
  const [tSpecialty, setTSpecialty] = useState("");
  const [tAddress, setTAddress] = useState("");
  const [tDesc, setTDesc] = useState("");
  const [tScript, setTScript] = useState("");

  useEffect(() => {
    if (pois.length > 0) {
      if (!selectedPoiId || !pois.some((p) => p.id === selectedPoiId)) {
        setSelectedPoiId(pois[0].id);
      }
    } else {
      setSelectedPoiId(null);
    }
  }, [pois, selectedPoiId]);

  const currentPoi = useMemo(
    () => pois.find((p) => p.id === selectedPoiId) || null,
    [pois, selectedPoiId]
  );

  // Sync translation fields when currentPoi or activeLang changes
  useEffect(() => {
    if (!currentPoi) return;
    if (activeLang === "vi") {
      setTName(currentPoi.name);
      setTSpecialty(currentPoi.specialty);
      setTAddress(currentPoi.address);
      setTDesc(currentPoi.description_vi);
      setTScript(currentPoi.tts_script_vi);
      return;
    }
    const tr = currentPoi.translations.find((x) => x.language_code === activeLang);
    setTName(tr?.translated_name || "");
    setTSpecialty(tr?.translated_specialty || "");
    setTAddress(tr?.translated_address || "");
    setTDesc(tr?.translated_description || "");
    setTScript(tr?.translated_tts_script || "");
  }, [currentPoi, activeLang]);

  const currentAudio = useMemo(() => {
    if (!currentPoi) return null;
    return currentPoi.audio_tracks.find((a) => a.language_code === activeLang) || null;
  }, [currentPoi, activeLang]);

  const autoTranslateMutation = useMutation({
    mutationFn: async () => {
      if (!currentPoi) throw new Error("No POI");
      return AdminApi.autoTranslatePoi(currentPoi.id, ["en", "ko", "zh", "ja"], true);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["admin-pois"] });
      void queryClient.invalidateQueries({ queryKey: ["tourist-pois"] });
      setStatusMsg("Đã tự động dịch xong 4 ngôn ngữ (EN, KO, ZH, JA) từ kịch bản Tiếng Việt gốc!");
    },
  });

  const saveTransMutation = useMutation({
    mutationFn: async () => {
      if (!currentPoi) throw new Error("No POI");
      if (activeLang === "vi") {
        return AdminApi.updatePoi(currentPoi.id, {
          name: tName,
          specialty: tSpecialty,
          address: tAddress,
          description_vi: tDesc,
          tts_script_vi: tScript,
        });
      }
      return AdminApi.upsertTranslation({
        poi_id: currentPoi.id,
        language_code: activeLang,
        translated_name: tName || currentPoi.name,
        translated_specialty: tSpecialty,
        translated_address: tAddress,
        translated_description: tDesc,
        translated_tts_script: tScript,
      });
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["admin-pois"] });
      void queryClient.invalidateQueries({ queryKey: ["tourist-pois"] });
      setStatusMsg(`Đã lưu nội dung ngôn ngữ ${activeLang.toUpperCase()} thành công.`);
    },
  });

  const generateTtsMutation = useMutation({
    mutationFn: async (langs: string[]) => {
      if (!currentPoi) throw new Error("No POI");
      return AdminApi.generateTts({
        poi_id: currentPoi.id,
        language_codes: langs,
        gender: voiceGender,
        force_regenerate: true,
      });
    },
    onSuccess: (_, langs) => {
      void queryClient.invalidateQueries({ queryKey: ["admin-pois"] });
      void queryClient.invalidateQueries({ queryKey: ["tourist-pois"] });
      setStatusMsg(
        `Đã sinh tệp MP3 Giọng đọc AI Neural cho: ${langs.map((l) => l.toUpperCase()).join(", ")}!`
      );
    },
  });

  const handleUploadCustomMp3 = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !currentPoi) return;
    setUploadingMp3(true);
    setStatusMsg("");
    try {
      const up = await AdminApi.uploadAudio(file);
      await AdminApi.upsertAudio({
        poi_id: currentPoi.id,
        language_code: activeLang,
        file_url: up.url,
        source_type: "STUDIO_UPLOAD",
      });
      await queryClient.invalidateQueries({ queryKey: ["admin-pois"] });
      setStatusMsg(`Đã tải file thu âm phòng thu (.mp3) cho ngôn ngữ ${activeLang.toUpperCase()}.`);
    } catch {
      setStatusMsg("Lỗi tải tệp âm thanh (chấp nhận MP3, WAV, M4A tối đa 15MB).");
    } finally {
      setUploadingMp3(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    saveTransMutation.mutate();
  };

  return (
    <div className="space-y-4 text-xs">
      {/* Top Filter Bar: Searchable Zone Combobox + POI Selector + 1-Click AI Batch Buttons */}
      <div className="bg-white border border-slate-200 rounded-sm p-3.5 space-y-3 shadow-2xs">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          <div className="flex flex-col md:flex-row md:items-center gap-2.5">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 shrink-0">
              1. Chọn Khu vực:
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

          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              2. Điểm đến:
            </span>
            <select
              value={selectedPoiId ?? ""}
              onChange={(e) => setSelectedPoiId(Number(e.target.value))}
              className="px-3 py-2 rounded-sm border border-slate-300 bg-white font-bold text-slate-800 min-w-[230px]"
            >
              {pois.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        {currentPoi && (
          <div className="pt-2.5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="text-[11px] font-semibold text-slate-500">Giọng đọc AI:</span>
              <select
                value={voiceGender}
                onChange={(e) => setVoiceGender(e.target.value as "female" | "male")}
                className="px-2.5 py-1 rounded-sm border border-slate-300 bg-white font-semibold"
              >
                <option value="female">Giọng Nữ Chuẩn (Neural Female)</option>
                <option value="male">Giọng Nam Trầm (Neural Male)</option>
              </select>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={autoTranslateMutation.isPending}
                onClick={() => autoTranslateMutation.mutate()}
                className="px-3 py-1.5 rounded-sm border border-[#1D4ED8] text-[#1D4ED8] hover:bg-blue-50 font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
              >
                {autoTranslateMutation.isPending ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Sparkles className="w-3.5 h-3.5" />
                )}
                <span>Dịch tự động 4 ngôn ngữ (EN/KO/ZH/JA)</span>
              </button>

              <button
                type="button"
                disabled={generateTtsMutation.isPending}
                onClick={() => generateTtsMutation.mutate(["vi", "en", "ko", "zh", "ja"])}
                className="px-3 py-1.5 rounded-sm bg-[#1D4ED8] hover:bg-blue-800 text-white font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
              >
                {generateTtsMutation.isPending ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Volume2 className="w-3.5 h-3.5" />
                )}
                <span>Sinh trọn bộ 5 File MP3 AI</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {statusMsg && (
        <div className="p-2.5 rounded-sm bg-blue-50 border border-[#1D4ED8] text-slate-800 font-semibold">
          {statusMsg}
        </div>
      )}

      {loadingPois ? (
        <div className="bg-white border border-slate-200 rounded-sm p-10 flex justify-center">
          <Loader2 className="w-5 h-5 animate-spin text-[#1D4ED8]" />
        </div>
      ) : !currentPoi ? (
        <div className="bg-white border border-slate-200 rounded-sm p-10 text-center text-slate-400">
          Khu vực này chưa có Điểm đến (POI) nào. Hãy thêm POI trước để cấu hình Đa ngôn ngữ & AI Audio.
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Language Tabs & Translation Form */}
          <form
            onSubmit={handleSubmit}
            className="lg:col-span-7 bg-white border border-slate-200 border-t-4 border-t-[#1D4ED8] rounded-sm p-4 space-y-3.5 shadow-2xs"
          >
            <div className="flex flex-wrap gap-1.5 border-b border-slate-100 pb-2.5">
              {LANG_TABS.map((lt) => {
                const hasTrans =
                  lt.code === "vi" ||
                  currentPoi.translations.some((x) => x.language_code === lt.code);
                const active = activeLang === lt.code;
                return (
                  <button
                    key={lt.code}
                    type="button"
                    onClick={() => setActiveLang(lt.code)}
                    className={`px-3 py-1.5 rounded-sm border text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
                      active
                        ? "bg-[#1D4ED8] text-white border-[#1D4ED8]"
                        : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
                    }`}
                  >
                    <span>{lt.label}</span>
                    {hasTrans && (
                      <span
                        className={`w-1.5 h-1.5 rounded-full ${
                          active ? "bg-white" : "bg-[#1D4ED8]"
                        }`}
                      />
                    )}
                  </button>
                );
              })}
            </div>

            <div>
              <label className="block font-semibold text-slate-600 mb-1">
                Tên Điểm đến ({activeLang.toUpperCase()})
              </label>
              <input
                value={tName}
                onChange={(e) => setTName(e.target.value)}
                placeholder={currentPoi.name}
                className="w-full px-3 py-1.5 rounded-sm border border-slate-300 outline-none focus:border-[#1D4ED8]"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-slate-600 mb-1">
                  Điểm nhấn / Món đặc trưng ({activeLang.toUpperCase()})
                </label>
                <input
                  value={tSpecialty}
                  onChange={(e) => setTSpecialty(e.target.value)}
                  className="w-full px-3 py-1.5 rounded-sm border border-slate-300"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-600 mb-1">
                  Địa chỉ ({activeLang.toUpperCase()})
                </label>
                <input
                  value={tAddress}
                  onChange={(e) => setTAddress(e.target.value)}
                  className="w-full px-3 py-1.5 rounded-sm border border-slate-300"
                />
              </div>
            </div>

            <div>
              <label className="block font-semibold text-slate-600 mb-1">
                Mô tả giới thiệu ({activeLang.toUpperCase()})
              </label>
              <textarea
                rows={2}
                value={tDesc}
                onChange={(e) => setTDesc(e.target.value)}
                className="w-full px-3 py-1.5 rounded-sm border border-slate-300"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-600 mb-1">
                Kịch bản Thuyết minh AI đọc ({activeLang.toUpperCase()})
              </label>
              <textarea
                rows={4}
                value={tScript}
                onChange={(e) => setTScript(e.target.value)}
                placeholder="Bấm 'Dịch tự động 4 ngôn ngữ' ở trên hoặc tự biên tập tại đây..."
                className="w-full px-3 py-1.5 rounded-sm border border-slate-300 outline-none focus:border-[#1D4ED8]"
              />
            </div>

            <div className="flex justify-end pt-1">
              <button
                type="submit"
                disabled={saveTransMutation.isPending}
                className="px-4 py-2 rounded-sm bg-[#1D4ED8] hover:bg-blue-800 text-white font-bold flex items-center gap-1.5 cursor-pointer"
              >
                {saveTransMutation.isPending && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>Lưu bản dịch ({activeLang.toUpperCase()})</span>
              </button>
            </div>
          </form>

          {/* Right: Neural AI Audio & Custom Studio MP3 Panel */}
          <div className="lg:col-span-5 bg-white border border-slate-200 rounded-sm p-4 space-y-4 shadow-2xs">
            <div>
              <div className="font-bold uppercase tracking-wider text-slate-700">
                Phòng Thu Âm Thanh Thuyết Minh ({activeLang.toUpperCase()})
              </div>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Hệ thống ưu tiên phát file MP3 đã sinh sẵn trong mili-giây để tiết kiệm tài nguyên và không cần chờ đợi.
              </p>
            </div>

            <div className="p-3.5 rounded-sm bg-slate-50 border border-slate-200 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="font-bold text-slate-700">Trạng thái File MP3:</span>
                {currentAudio ? (
                  <span className="px-2 py-0.5 rounded-sm bg-[#1D4ED8] text-white text-[10px] font-bold">
                    ĐÃ SẴN SÀNG ({currentAudio.source_type})
                  </span>
                ) : (
                  <span className="px-2 py-0.5 rounded-sm bg-slate-200 text-slate-600 text-[10px] font-bold">
                    CHƯA TẠO FILE (TỰ SINH KHI KHÁCH NGHE)
                  </span>
                )}
              </div>

              {currentAudio && (
                <div className="space-y-2 pt-1">
                  <audio
                    key={currentAudio.file_url + currentAudio.created_at}
                    controls
                    src={resolveMediaUrl(currentAudio.file_url)}
                    className="w-full h-9"
                  />
                  <div className="font-mono text-[10px] text-slate-400 truncate">
                    {currentAudio.file_url}
                  </div>
                </div>
              )}
            </div>

            <div className="space-y-2">
              <button
                type="button"
                disabled={generateTtsMutation.isPending}
                onClick={() => generateTtsMutation.mutate([activeLang])}
                className="w-full py-2.5 px-3 rounded-sm bg-[#1D4ED8] hover:bg-blue-800 text-white font-bold flex items-center justify-center gap-2 cursor-pointer"
              >
                {generateTtsMutation.isPending ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Volume2 className="w-4 h-4" />
                )}
                <span>Sinh / Tạo lại Giọng Đọc AI ({activeLang.toUpperCase()})</span>
              </button>

              <label className="w-full py-2 px-3 rounded-sm border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 font-semibold flex items-center justify-center gap-2 cursor-pointer">
                {uploadingMp3 ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Upload className="w-4 h-4" />
                )}
                <span>Hoặc tải lên file MP3 thu âm thật</span>
                <input
                  type="file"
                  accept="audio/*"
                  onChange={handleUploadCustomMp3}
                  className="hidden"
                />
              </label>
            </div>

            <div className="border-t border-slate-100 pt-3 space-y-1.5">
              <div className="text-[11px] font-bold text-slate-600">
                Tổng quan Audio của "{currentPoi.name}":
              </div>
              <div className="grid grid-cols-5 gap-1.5">
                {LANG_TABS.map((lt) => {
                  const hasTrack = currentPoi.audio_tracks.some((a) => a.language_code === lt.code);
                  return (
                    <div
                      key={lt.code}
                      onClick={() => setActiveLang(lt.code)}
                      className={`p-2 rounded-sm border text-center cursor-pointer ${
                        hasTrack
                          ? "bg-blue-50 border-[#1D4ED8] text-[#1D4ED8] font-bold"
                          : "bg-slate-50 border-slate-200 text-slate-400"
                      }`}
                    >
                      <div className="uppercase text-[10px] font-mono">{lt.code}</div>
                      <div className="text-[9px] mt-0.5">{hasTrack ? "MP3 OK" : "Trống"}</div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
