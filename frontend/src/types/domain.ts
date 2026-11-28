export type SupportedLanguage = "vi" | "en" | "ko" | "zh" | "ja";

export interface ZoneItem {
  id: number;
  slug: string;
  name_vi: string;
  name_en: string;
  province: string;
  description_vi: string;
  description_en: string;
  center_lat: number;
  center_lng: number;
  default_zoom: number;
  is_active: boolean;
  created_at: string;
  poi_count: number;
  tour_count: number;
  online_count: number;
}

export interface PoiLocalized {
  id: number;
  zone_id?: number | null;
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

export interface PoiTranslationItem {
  id: number;
  poi_id: number;
  language_code: string;
  translated_name: string;
  translated_specialty: string;
  translated_address: string;
  translated_description: string;
  translated_tts_script: string;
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

export interface PoiAdminItem {
  id: number;
  zone_id: number | null;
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
  created_at: string;
  updated_at: string;
  translations: PoiTranslationItem[];
  audio_tracks: AudioTrackResponse[];
}

export interface PoiSummary {
  id: number;
  zone_id?: number | null;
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
  zone_id?: number | null;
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

export interface DeviceSessionAdminItem {
  id: string;
  device_id: string;
  first_seen_at: string;
  trial_expires_at: string;
  is_vip: boolean;
  vip_unlocked_at: string | null;
  unlock_method: string | null;
  payment_note: string | null;
  updated_at: string;
}

export interface VipVoucherItem {
  id: number;
  code: string;
  max_uses: number;
  used_count: number;
  is_active: boolean;
  note: string;
  created_at: string;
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

export interface PoiCrowdItem {
  poi_id: number;
  zone_id?: number | null;
  poi_name: string;
  latitude: number;
  longitude: number;
  visitor_count: number;
}

export interface ZoneCrowdItem {
  zone_id: number;
  slug: string;
  name_vi: string;
  province: string;
  center_lat: number;
  center_lng: number;
  online_count: number;
}

export interface HeatmapPoint {
  latitude: number;
  longitude: number;
  weight: number;
  zone_id?: number | null;
}

export interface HeatmapPayload {
  online_devices_count: number;
  poi_crowds: PoiCrowdItem[];
  zone_crowds?: ZoneCrowdItem[];
  gps_points: HeatmapPoint[];
  updated_at?: string;
}

export interface OnlineDeviceItem {
  device_id: string;
  ip_address: string;
  user_agent: string;
  language_code: string;
  connected_at: string;
  last_seen_at: string;
  zone_id: number | null;
  zone_slug: string | null;
  zone_name: string | null;
  province: string | null;
  latitude: number | null;
  longitude: number | null;
  current_poi_id: number | null;
  current_poi_name: string | null;
  is_vip: boolean;
}

export interface AdminUser {
  id: number;
  username: string;
  full_name: string;
  is_active: boolean;
  created_at: string;
}

export interface AdminLoginResponse {
  access_token: string;
  token_type: string;
  admin: AdminUser;
}

export interface UsageLogItem {
  id: number;
  device_id: string;
  ip_address: string;
  user_agent: string;
  action_type: string;
  poi_id: number | null;
  tour_id: number | null;
  language_code: string;
  details: string;
  created_at: string;
}

export type TrendGranularity = "day" | "week" | "month" | "year";

export interface DashboardStatsResponse {
  granularity?: TrendGranularity;
  kpis: {
    total_zones: number;
    active_zones: number;
    total_pois: number;
    active_pois: number;
    total_tours: number;
    total_devices: number;
    vip_devices: number;
    total_logs: number;
    audio_plays?: number;
    radar_entries?: number;
  };
  top_pois: {
    poi_id: number;
    name: string;
    zone_name?: string;
    province?: string;
    interactions: number;
  }[];
  action_breakdown: { action_type: string; count: number }[];
  language_breakdown?: { language_code: string; count: number }[];
  zone_breakdown?: {
    zone_id: number;
    zone_name: string;
    province: string;
    interactions: number;
  }[];
  daily_trend?: { day: string; label?: string; count: number; audio_count?: number }[];
}

export interface RevenueReportResponse {
  granularity: TrendGranularity;
  unit_price_vnd: number;
  summary: {
    total_devices: number;
    total_vip_count: number;
    vietqr_count: number;
    voucher_count: number;
    vietqr_revenue_vnd: number;
    voucher_estimated_vnd: number;
    total_estimated_vnd: number;
  };
  revenue_trend: {
    label: string;
    vietqr_count: number;
    voucher_count: number;
    vip_count: number;
    vietqr_vnd: number;
    voucher_vnd: number;
    total_vnd: number;
  }[];
  vip_sessions: {
    device_id: string;
    unlocked_at: string;
    unlock_method: string;
    payment_note: string;
    estimated_vnd: number;
  }[];
}
