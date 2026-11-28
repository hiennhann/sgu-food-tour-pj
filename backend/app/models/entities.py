import uuid
from datetime import datetime
from typing import List, Optional

from sqlalchemy import (
    Boolean,
    DateTime,
    Float,
    ForeignKey,
    Integer,
    String,
    Text,
    UniqueConstraint,
    func,
)
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base


class Admin(Base):
    __tablename__ = "admins"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    username: Mapped[str] = mapped_column(String(100), unique=True, index=True, nullable=False)
    password_hash: Mapped[str] = mapped_column(String(255), nullable=False)
    full_name: Mapped[str] = mapped_column(String(150), nullable=False, default="Administrator")
    is_active: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )


class Zone(Base):
    __tablename__ = "zones"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    slug: Mapped[str] = mapped_column(String(100), unique=True, index=True, nullable=False)
    name_vi: Mapped[str] = mapped_column(String(200), nullable=False)
    name_en: Mapped[str] = mapped_column(String(200), nullable=False, default="")
    province: Mapped[str] = mapped_column(String(120), index=True, nullable=False, default="TP. Hồ Chí Minh")
    description_vi: Mapped[str] = mapped_column(Text, nullable=False, default="")
    description_en: Mapped[str] = mapped_column(Text, nullable=False, default="")
    center_lat: Mapped[float] = mapped_column(Float, nullable=False, default=10.7609)
    center_lng: Mapped[float] = mapped_column(Float, nullable=False, default=106.7037)
    default_zoom: Mapped[float] = mapped_column(Float, nullable=False, default=16.4)
    is_active: Mapped[bool] = mapped_column(Boolean, index=True, nullable=False, default=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )

    pois: Mapped[List["Poi"]] = relationship("Poi", back_populates="zone")
    tours: Mapped[List["Tour"]] = relationship("Tour", back_populates="zone")


class Poi(Base):
    __tablename__ = "pois"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    zone_id: Mapped[Optional[int]] = mapped_column(
        Integer, ForeignKey("zones.id", ondelete="SET NULL"), index=True, nullable=True
    )
    name: Mapped[str] = mapped_column(String(200), nullable=False)
    specialty: Mapped[str] = mapped_column(String(255), nullable=False, default="")
    description_vi: Mapped[str] = mapped_column(Text, nullable=False, default="")
    tts_script_vi: Mapped[str] = mapped_column(Text, nullable=False, default="")
    latitude: Mapped[float] = mapped_column(Float, nullable=False)
    longitude: Mapped[float] = mapped_column(Float, nullable=False)
    radius: Mapped[float] = mapped_column(Float, nullable=False, default=30.0)
    priority: Mapped[int] = mapped_column(Integer, nullable=False, default=1)
    address: Mapped[str] = mapped_column(String(300), nullable=False, default="")
    category: Mapped[str] = mapped_column(String(100), index=True, nullable=False, default="Ốc & Hải sản")
    opening_hours: Mapped[str] = mapped_column(String(100), nullable=False, default="16:00 - 01:00")
    price_range: Mapped[str] = mapped_column(String(100), nullable=False, default="50.000đ - 150.000đ")
    image_url: Mapped[str] = mapped_column(String(500), nullable=False, default="")
    is_active: Mapped[bool] = mapped_column(Boolean, index=True, nullable=False, default=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now(), nullable=False
    )

    zone: Mapped[Optional["Zone"]] = relationship("Zone", back_populates="pois", lazy="selectin")
    translations: Mapped[List["PoiTranslation"]] = relationship(
        "PoiTranslation", back_populates="poi", cascade="all, delete-orphan", lazy="selectin"
    )
    audio_tracks: Mapped[List["AudioTrack"]] = relationship(
        "AudioTrack", back_populates="poi", cascade="all, delete-orphan", lazy="selectin"
    )
    tour_stops: Mapped[List["TourStop"]] = relationship(
        "TourStop", back_populates="poi", cascade="all, delete-orphan"
    )


class PoiTranslation(Base):
    __tablename__ = "poi_translations"
    __table_args__ = (UniqueConstraint("poi_id", "language_code"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    poi_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("pois.id", ondelete="CASCADE"), index=True, nullable=False
    )
    language_code: Mapped[str] = mapped_column(String(15), nullable=False)
    translated_name: Mapped[str] = mapped_column(String(200), nullable=False)
    translated_specialty: Mapped[str] = mapped_column(String(255), nullable=False, default="")
    translated_address: Mapped[str] = mapped_column(String(300), nullable=False, default="")
    translated_description: Mapped[str] = mapped_column(Text, nullable=False, default="")
    translated_tts_script: Mapped[str] = mapped_column(Text, nullable=False, default="")

    poi: Mapped["Poi"] = relationship("Poi", back_populates="translations")


class AudioTrack(Base):
    __tablename__ = "audio_tracks"
    __table_args__ = (UniqueConstraint("poi_id", "language_code"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    poi_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("pois.id", ondelete="CASCADE"), index=True, nullable=False
    )
    language_code: Mapped[str] = mapped_column(String(15), nullable=False)
    file_url: Mapped[str] = mapped_column(String(500), nullable=False)
    duration_sec: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    source_type: Mapped[str] = mapped_column(String(30), nullable=False, default="UPLOAD")
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )

    poi: Mapped["Poi"] = relationship("Poi", back_populates="audio_tracks")


class Tour(Base):
    __tablename__ = "tours"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    zone_id: Mapped[Optional[int]] = mapped_column(
        Integer, ForeignKey("zones.id", ondelete="SET NULL"), index=True, nullable=True
    )
    title_vi: Mapped[str] = mapped_column(String(200), nullable=False)
    title_en: Mapped[str] = mapped_column(String(200), nullable=False, default="")
    description_vi: Mapped[str] = mapped_column(Text, nullable=False, default="")
    description_en: Mapped[str] = mapped_column(Text, nullable=False, default="")
    cover_image_url: Mapped[str] = mapped_column(String(500), nullable=False, default="")
    estimated_duration_min: Mapped[int] = mapped_column(Integer, nullable=False, default=120)
    is_premium: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    is_active: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )

    zone: Mapped[Optional["Zone"]] = relationship("Zone", back_populates="tours", lazy="selectin")
    stops: Mapped[List["TourStop"]] = relationship(
        "TourStop",
        back_populates="tour",
        order_by="TourStop.stop_order",
        cascade="all, delete-orphan",
        lazy="selectin",
    )


class TourStop(Base):
    __tablename__ = "tour_stops"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    tour_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("tours.id", ondelete="CASCADE"), index=True, nullable=False
    )
    poi_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("pois.id", ondelete="CASCADE"), index=True, nullable=False
    )
    stop_order: Mapped[int] = mapped_column(Integer, nullable=False, default=1)
    dish_recommendation: Mapped[str] = mapped_column(String(255), nullable=False, default="")

    tour: Mapped["Tour"] = relationship("Tour", back_populates="stops")
    poi: Mapped["Poi"] = relationship("Poi", back_populates="tour_stops", lazy="selectin")


class DeviceSession(Base):
    __tablename__ = "device_sessions"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    device_id: Mapped[str] = mapped_column(String(128), unique=True, index=True, nullable=False)
    first_seen_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )
    trial_expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    is_vip: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    vip_unlocked_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    unlock_method: Mapped[Optional[str]] = mapped_column(String(50), nullable=True)
    payment_note: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now(), nullable=False
    )


class VipVoucher(Base):
    __tablename__ = "vip_vouchers"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    code: Mapped[str] = mapped_column(String(64), unique=True, index=True, nullable=False)
    max_uses: Mapped[int] = mapped_column(Integer, nullable=False, default=1)
    used_count: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    is_active: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    note: Mapped[str] = mapped_column(String(255), nullable=False, default="")
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )


class UsageLog(Base):
    __tablename__ = "usage_logs"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    device_id: Mapped[str] = mapped_column(String(128), index=True, nullable=False)
    ip_address: Mapped[str] = mapped_column(String(64), nullable=False, default="")
    user_agent: Mapped[str] = mapped_column(String(500), nullable=False, default="")
    action_type: Mapped[str] = mapped_column(String(50), index=True, nullable=False)
    poi_id: Mapped[Optional[int]] = mapped_column(
        Integer, ForeignKey("pois.id", ondelete="SET NULL"), nullable=True
    )
    tour_id: Mapped[Optional[int]] = mapped_column(
        Integer, ForeignKey("tours.id", ondelete="SET NULL"), nullable=True
    )
    language_code: Mapped[str] = mapped_column(String(15), nullable=False, default="vi")
    details: Mapped[str] = mapped_column(Text, nullable=False, default="")
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), index=True, nullable=False
    )
