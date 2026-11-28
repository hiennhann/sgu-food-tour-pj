import uuid
from datetime import datetime
from typing import List, Optional

from pydantic import BaseModel, ConfigDict, Field


# ==========================================
# Auth Schemas
# ==========================================
class LoginRequest(BaseModel):
    username: str
    password: str


class AdminOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    username: str
    full_name: str
    is_active: bool
    created_at: datetime


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    admin: AdminOut


# ==========================================
# Zone (Multi-Region) Schemas
# ==========================================
class ZoneBase(BaseModel):
    slug: str = Field(..., min_length=2, max_length=100)
    name_vi: str = Field(..., min_length=2, max_length=200)
    name_en: str = ""
    province: str = "TP. Hồ Chí Minh"
    description_vi: str = ""
    description_en: str = ""
    center_lat: float = 10.7609
    center_lng: float = 106.7037
    default_zoom: float = 16.4
    is_active: bool = True


class ZoneCreate(ZoneBase):
    pass


class ZoneUpdate(BaseModel):
    slug: Optional[str] = None
    name_vi: Optional[str] = None
    name_en: Optional[str] = None
    province: Optional[str] = None
    description_vi: Optional[str] = None
    description_en: Optional[str] = None
    center_lat: Optional[float] = None
    center_lng: Optional[float] = None
    default_zoom: Optional[float] = None
    is_active: Optional[bool] = None


class ZoneOut(ZoneBase):
    model_config = ConfigDict(from_attributes=True)

    id: int
    created_at: datetime
    poi_count: int = 0
    tour_count: int = 0
    online_count: int = 0


# ==========================================
# Translation & Audio Schemas
# ==========================================
class PoiTranslationBase(BaseModel):
    poi_id: int
    language_code: str = Field(..., min_length=2, max_length=15)
    translated_name: str
    translated_specialty: str = ""
    translated_address: str = ""
    translated_description: str = ""
    translated_tts_script: str = ""


class PoiTranslationCreate(PoiTranslationBase):
    pass


class PoiTranslationUpdate(BaseModel):
    translated_name: Optional[str] = None
    translated_specialty: Optional[str] = None
    translated_address: Optional[str] = None
    translated_description: Optional[str] = None
    translated_tts_script: Optional[str] = None


class PoiTranslationOut(PoiTranslationBase):
    model_config = ConfigDict(from_attributes=True)

    id: int


class AudioTrackBase(BaseModel):
    poi_id: int
    language_code: str = Field(..., min_length=2, max_length=15)
    file_url: str
    duration_sec: Optional[float] = None
    source_type: str = "UPLOAD"


class AudioTrackCreate(AudioTrackBase):
    pass


class AudioTrackOut(AudioTrackBase):
    model_config = ConfigDict(from_attributes=True)

    id: int
    created_at: datetime


# ==========================================
# POI Schemas
# ==========================================
class PoiBase(BaseModel):
    zone_id: Optional[int] = None
    name: str
    specialty: str = ""
    description_vi: str = ""
    tts_script_vi: str = ""
    latitude: float
    longitude: float
    radius: float = 30.0
    priority: int = 1
    address: str = ""
    category: str = "Ốc & Hải sản"
    opening_hours: str = "16:00 - 01:00"
    price_range: str = "50.000đ - 150.000đ"
    image_url: str = ""
    is_active: bool = True


class PoiCreate(PoiBase):
    pass


class PoiUpdate(BaseModel):
    zone_id: Optional[int] = None
    name: Optional[str] = None
    specialty: Optional[str] = None
    description_vi: Optional[str] = None
    tts_script_vi: Optional[str] = None
    latitude: Optional[float] = None
    longitude: Optional[float] = None
    radius: Optional[float] = None
    priority: Optional[int] = None
    address: Optional[str] = None
    category: Optional[str] = None
    opening_hours: Optional[str] = None
    price_range: Optional[str] = None
    image_url: Optional[str] = None
    is_active: Optional[bool] = None


class PoiAdminOut(PoiBase):
    model_config = ConfigDict(from_attributes=True)

    id: int
    created_at: datetime
    updated_at: datetime
    translations: List[PoiTranslationOut] = []
    audio_tracks: List[AudioTrackOut] = []


class PoiLocalizedOut(BaseModel):
    """Schema trả về cho Du khách đã được tự động map theo ngôn ngữ chọn."""

    id: int
    zone_id: Optional[int] = None
    name: str
    original_name: str
    specialty: str
    description: str
    tts_script: str
    latitude: float
    longitude: float
    radius: float
    priority: int
    address: str
    category: str
    opening_hours: str
    price_range: str
    image_url: str
    audio_url: Optional[str] = None
    language_code: str = "vi"


# ==========================================
# Tour Schemas
# ==========================================
class PoiSummaryOut(PoiBase):
    model_config = ConfigDict(from_attributes=True)

    id: int


class TourStopInput(BaseModel):
    poi_id: int
    stop_order: int = 1
    dish_recommendation: str = ""


class TourStopOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    poi_id: int
    stop_order: int
    dish_recommendation: str
    poi: Optional[PoiSummaryOut] = None


class TourBase(BaseModel):
    zone_id: Optional[int] = None
    title_vi: str
    title_en: str = ""
    description_vi: str = ""
    description_en: str = ""
    cover_image_url: str = ""
    estimated_duration_min: int = 120
    is_premium: bool = False
    is_active: bool = True


class TourCreate(TourBase):
    stops: List[TourStopInput] = []


class TourUpdate(BaseModel):
    zone_id: Optional[int] = None
    title_vi: Optional[str] = None
    title_en: Optional[str] = None
    description_vi: Optional[str] = None
    description_en: Optional[str] = None
    cover_image_url: Optional[str] = None
    estimated_duration_min: Optional[int] = None
    is_premium: Optional[bool] = None
    is_active: Optional[bool] = None
    stops: Optional[List[TourStopInput]] = None


class TourOut(TourBase):
    model_config = ConfigDict(from_attributes=True)

    id: int
    created_at: datetime
    stops: List[TourStopOut] = []


# ==========================================
# Device Access & Voucher Schemas
# ==========================================
class DeviceCheckRequest(BaseModel):
    device_id: str = Field(..., min_length=4, max_length=128)


class DeviceAccessStatusOut(BaseModel):
    device_id: str
    status: str  # TRIAL | EXPIRED | VIP
    is_vip: bool
    trial_expires_at: datetime
    seconds_remaining: int
    can_play_audio: bool
    can_access_premium_tours: bool
    device_token: str


class DeviceSessionAdminOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    device_id: str
    first_seen_at: datetime
    trial_expires_at: datetime
    is_vip: bool
    vip_unlocked_at: Optional[datetime] = None
    unlock_method: Optional[str] = None
    payment_note: Optional[str] = None
    updated_at: datetime


class ApproveDeviceRequest(BaseModel):
    payment_note: str = "Admin duyệt chuyển khoản VietQR"


class RedeemVoucherRequest(BaseModel):
    device_id: str
    code: str


class VipVoucherCreate(BaseModel):
    code: str = Field(..., min_length=4, max_length=64)
    max_uses: int = 1
    note: str = ""


class VipVoucherOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    code: str
    max_uses: int
    used_count: int
    is_active: bool
    note: str
    created_at: datetime


# ==========================================
# Usage Logs & Dashboard Analytics Schemas
# ==========================================
class UsageLogCreate(BaseModel):
    device_id: str
    action_type: str
    poi_id: Optional[int] = None
    tour_id: Optional[int] = None
    language_code: str = "vi"
    details: str = ""


class UsageLogOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    device_id: str
    ip_address: str
    user_agent: str
    action_type: str
    poi_id: Optional[int] = None
    tour_id: Optional[int] = None
    language_code: str
    details: str
    created_at: datetime


# ==========================================
# Phase 3: Realtime, Auto-Translate, AI TTS & Paywall Schemas
# ==========================================
class AutoTranslatePoiRequest(BaseModel):
    poi_id: int
    target_languages: List[str] = ["en", "ko", "zh", "ja"]
    overwrite: bool = True


class TranslateTextPreviewRequest(BaseModel):
    text: str
    target_language: str = "en"


class GenerateTtsRequest(BaseModel):
    poi_id: int
    language_codes: List[str] = ["vi", "en"]
    gender: str = "female"
    force_regenerate: bool = False


class PaywallInfoOut(BaseModel):
    device_id: str
    bank_bin: str
    account_no: str
    account_name: str
    amount_vnd: int
    transfer_content: str
    vietqr_image_url: str
    access: DeviceAccessStatusOut
