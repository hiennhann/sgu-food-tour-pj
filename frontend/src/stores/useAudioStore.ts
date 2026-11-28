import { create } from "zustand";
import axios from "axios";
import { resolveMediaUrl, TouristApi } from "@/api/client";
import { LANGUAGE_OPTIONS } from "@/i18n/translations";
import type { PoiLocalized, SupportedLanguage } from "@/types/domain";

const COOLDOWN_MS = 2 * 60 * 1000; // 2 minutes anti-repeat cooldown per POI

// Tiny silent WAV to unlock iOS Safari & Android Chrome HTMLAudioElement autoplay on first user gesture
const SILENT_WAV =
  "data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA";

let sharedAudio: HTMLAudioElement | null = null;

function getAudioElement(): HTMLAudioElement {
  if (!sharedAudio) {
    sharedAudio = new Audio();
    sharedAudio.preload = "auto";
  }
  return sharedAudio;
}

interface AudioState {
  activePoi: PoiLocalized | null;
  isPlaying: boolean;
  isLoading: boolean;
  cooldownByPoi: Record<number, number>;

  unlockMobileAudio: () => void;
  playPoi: (
    poi: PoiLocalized,
    lang: SupportedLanguage,
    deviceId: string,
    opts?: { isAuto?: boolean; onPaywallRequired?: () => void }
  ) => Promise<void>;
  togglePlayPause: (
    lang: SupportedLanguage,
    deviceId: string,
    onPaywallRequired?: () => void
  ) => Promise<void>;
  stopAudio: () => void;
  syncActivePoiTranslation: (updatedPoi: PoiLocalized) => void;
}

export const useAudioStore = create<AudioState>((set, get) => ({
  activePoi: null,
  isPlaying: false,
  isLoading: false,
  cooldownByPoi: {},

  unlockMobileAudio: () => {
    try {
      const audio = getAudioElement();
      audio.src = SILENT_WAV;
      audio.volume = 0.01;
      const p = audio.play();
      if (p) {
        p.then(() => {
          audio.pause();
          audio.volume = 1.0;
        }).catch(() => {
          audio.volume = 1.0;
        });
      }
      if ("speechSynthesis" in window) {
        const u = new SpeechSynthesisUtterance("");
        u.volume = 0;
        window.speechSynthesis.speak(u);
      }
    } catch {
      // Ignore unlock errors
    }
  },

  playPoi: async (poi, lang, deviceId, opts) => {
    const isAuto = opts?.isAuto ?? false;
    const now = Date.now();
    const lastPlayed = get().cooldownByPoi[poi.id] || 0;

    if (isAuto && now - lastPlayed < COOLDOWN_MS) {
      // Update displayed active POI card without repeating narration inside 2-min cooldown
      set({ activePoi: poi });
      return;
    }

    const audio = getAudioElement();
    audio.pause();
    if ("speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }

    set((s) => ({
      activePoi: poi,
      isLoading: true,
      isPlaying: false,
      cooldownByPoi: { ...s.cooldownByPoi, [poi.id]: now },
    }));

    try {
      const track = await TouristApi.ensurePoiAudio(poi.id, lang, deviceId);
      const mp3Url = resolveMediaUrl(track.file_url);

      audio.onended = () => set({ isPlaying: false });
      audio.onerror = () => set({ isPlaying: false, isLoading: false });
      audio.src = mp3Url;
      audio.volume = 1.0;

      await audio.play();
      set({ isPlaying: true, isLoading: false });

      void TouristApi.logAction({
        device_id: deviceId,
        action_type: "PLAY_AUDIO",
        poi_id: poi.id,
        language_code: lang,
        details: isAuto ? `Auto Radar TTS: ${poi.original_name}` : `Manual TTS: ${poi.original_name}`,
      });
    } catch (err) {
      if (axios.isAxiosError(err) && err.response?.status === 403) {
        set({ isLoading: false, isPlaying: false });
        opts?.onPaywallRequired?.();
        return;
      }

      // Fallback to browser SpeechSynthesis if offline / MP3 unreachable
      if ("speechSynthesis" in window && poi.tts_script) {
        const speechCfg = LANGUAGE_OPTIONS.find((l) => l.code === lang);
        const utterance = new SpeechSynthesisUtterance(poi.tts_script);
        utterance.lang = speechCfg?.speechLang || "vi-VN";
        utterance.onend = () => set({ isPlaying: false });
        utterance.onerror = () => set({ isPlaying: false });
        set({ isPlaying: true, isLoading: false });
        window.speechSynthesis.speak(utterance);
      } else {
        set({ isLoading: false, isPlaying: false });
      }
    }
  },

  togglePlayPause: async (lang, deviceId, onPaywallRequired) => {
    const { activePoi, isPlaying, playPoi } = get();
    if (!activePoi) return;

    const audio = getAudioElement();
    if (isPlaying) {
      audio.pause();
      if ("speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
      set({ isPlaying: false });
      return;
    }

    await playPoi(activePoi, lang, deviceId, {
      isAuto: false,
      onPaywallRequired,
    });
  },

  stopAudio: () => {
    const audio = getAudioElement();
    audio.pause();
    if ("speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    set({ isPlaying: false, isLoading: false });
  },

  syncActivePoiTranslation: (updatedPoi) => {
    set({ activePoi: updatedPoi });
  },
}));
