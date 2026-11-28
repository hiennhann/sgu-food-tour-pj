export type SupportedLanguage = "vi" | "en" | "ko" | "zh" | "ja";

export interface PoiLocalized {
  id: number;
  name: string;
  original_name: string;
  specialty: string;
  description: string;
  tts_script: string;
  latitude: number;
  longitude: number;
  radius: number;
  priority: number;
  address: string;
  category: string;
  opening_hours: string;
  price_range: string;
  image_url: string;
  audio_url: string | null;
  language_code: string;
}

export interface PoiSummary {
  id: number;
  name: string;
  specialty: string;
  description_vi: string;
  tts_script_vi: string;
  latitude: number;
  longitude: number;
  radius: number;
  priority: number;
  address: string;
  category: string;
  opening_hours: string;
  price_range: string;
  image_url: string;
  is_active: boolean;
}

export interface TourStopItem {
  id: number;
  poi_id: number;
  stop_order: number;
  dish_recommendation: string;
  poi: PoiSummary | null;
}

export interface TourItem {
  id: number;
  title_vi: string;
  title_en: string;
  description_vi: string;
  description_en: string;
  cover_image_url: string;
  estimated_duration_min: number;
  is_premium: boolean;
  is_active: boolean;
  created_at: string;
  stops: TourStopItem[];
}

export type DeviceAccessTier = "TRIAL" | "EXPIRED" | "VIP";

export interface DeviceAccessStatus {
  device_id: string;
  status: DeviceAccessTier;
  is_vip: boolean;
  trial_expires_at: string;
  seconds_remaining: number;
  can_play_audio: boolean;
  can_access_premium_tours: boolean;
  device_token: string;
}

export interface PaywallInfo {
  device_id: string;
  bank_bin: string;
  account_no: string;
  account_name: string;
  amount_vnd: number;
  transfer_content: string;
  vietqr_image_url: string;
  access: DeviceAccessStatus;
}

export interface AudioTrackResponse {
  id: number;
  poi_id: number;
  language_code: string;
  file_url: string;
  duration_sec: number | null;
  source_type: string;
  created_at: string;
}

export interface PoiCrowdItem {
  poi_id: number;
  poi_name: string;
  latitude: number;
  longitude: number;
  visitor_count: number;
}

export interface HeatmapPoint {
  latitude: number;
  longitude: number;
  weight: number;
}

export interface HeatmapPayload {
  online_devices_count: number;
  poi_crowds: PoiCrowdItem[];
  gps_points: HeatmapPoint[];
  updated_at?: string;
}
