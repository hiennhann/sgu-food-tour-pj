from datetime import date, datetime, timedelta, timezone
from typing import Dict, List, Literal, Optional

from fastapi import APIRouter, Depends, Query, Request, status
from sqlalchemy import case, func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_current_admin
from app.core.config import settings
from app.db.session import get_db
from app.models.entities import Admin, DeviceSession, Poi, Tour, UsageLog, Zone
from app.schemas.dto import UsageLogCreate, UsageLogOut

router = APIRouter(prefix="/logs", tags=["logs"])


def _shift_months(base_date: date, delta_months: int) -> date:
    total_months = (base_date.year * 12 + (base_date.month - 1)) + delta_months
    yr = total_months // 12
    mo = (total_months % 12) + 1
    return date(yr, mo, 1)


@router.post("", response_model=UsageLogOut, status_code=status.HTTP_201_CREATED)
async def create_usage_log(
    payload: UsageLogCreate,
    request: Request,
    db: AsyncSession = Depends(get_db),
):
    log = UsageLog(
        device_id=payload.device_id.strip(),
        ip_address=request.client.host if request.client else "",
        user_agent=request.headers.get("user-agent", "")[:500],
        action_type=payload.action_type.strip().upper(),
        poi_id=payload.poi_id,
        tour_id=payload.tour_id,
        language_code=payload.language_code.split("-")[0].lower(),
        details=payload.details,
    )
    db.add(log)
    await db.commit()
    await db.refresh(log)
    return log


@router.get("", response_model=List[UsageLogOut])
async def list_usage_logs(
    action_type: Optional[str] = Query(None),
    device_id: Optional[str] = Query(None),
    zone_id: Optional[int] = Query(None),
    days: Optional[int] = Query(None, ge=1, le=3650),
    limit: int = Query(250, ge=1, le=1000),
    db: AsyncSession = Depends(get_db),
    _: Admin = Depends(get_current_admin),
):
    stmt = select(UsageLog).order_by(UsageLog.created_at.desc()).limit(limit)
    if days is not None:
        cutoff = datetime.now(timezone.utc) - timedelta(days=days)
        stmt = stmt.where(UsageLog.created_at >= cutoff)
    if zone_id is not None:
        poi_subq = select(Poi.id).where(Poi.zone_id == zone_id)
        tour_subq = select(Tour.id).where(Tour.zone_id == zone_id)
        stmt = stmt.where(
            or_(UsageLog.poi_id.in_(poi_subq), UsageLog.tour_id.in_(tour_subq))
        )
    if action_type:
        stmt = stmt.where(UsageLog.action_type == action_type.strip().upper())
    if device_id:
        stmt = stmt.where(UsageLog.device_id.ilike(f"%{device_id.strip()}%"))
    result = await db.execute(stmt)
    return result.scalars().all()


@router.get("/stats")
async def get_dashboard_stats(
    zone_id: Optional[int] = Query(None),
    days: Optional[int] = Query(None, ge=1, le=3650),
    granularity: Literal["day", "week", "month", "year"] = Query("day"),
    db: AsyncSession = Depends(get_db),
    _: Admin = Depends(get_current_admin),
):
    now_utc = datetime.now(timezone.utc)
    cutoff = now_utc - timedelta(days=days) if days is not None else None

    total_zones = await db.scalar(select(func.count()).select_from(Zone)) or 0
    active_zones = await db.scalar(select(func.count()).select_from(Zone).where(Zone.is_active.is_(True))) or 0

    poi_count_stmt = select(func.count()).select_from(Poi)
    active_poi_stmt = select(func.count()).select_from(Poi).where(Poi.is_active.is_(True))
    tour_count_stmt = select(func.count()).select_from(Tour)

    def _apply_log_filters(stmt):
        if cutoff is not None:
            stmt = stmt.where(UsageLog.created_at >= cutoff)
        if zone_id is not None:
            poi_subq = select(Poi.id).where(Poi.zone_id == zone_id)
            tour_subq = select(Tour.id).where(Tour.zone_id == zone_id)
            stmt = stmt.where(
                or_(UsageLog.poi_id.in_(poi_subq), UsageLog.tour_id.in_(tour_subq))
            )
        return stmt

    if zone_id is not None:
        poi_count_stmt = poi_count_stmt.where(Poi.zone_id == zone_id)
        active_poi_stmt = active_poi_stmt.where(Poi.zone_id == zone_id)
        tour_count_stmt = tour_count_stmt.where(Tour.zone_id == zone_id)

    total_pois = await db.scalar(poi_count_stmt) or 0
    active_pois = await db.scalar(active_poi_stmt) or 0
    total_tours = await db.scalar(tour_count_stmt) or 0
    total_devices = await db.scalar(select(func.count()).select_from(DeviceSession)) or 0
    vip_devices = (
        await db.scalar(select(func.count()).select_from(DeviceSession).where(DeviceSession.is_vip.is_(True)))
        or 0
    )

    total_logs = await db.scalar(_apply_log_filters(select(func.count()).select_from(UsageLog))) or 0
    audio_plays = (
        await db.scalar(
            _apply_log_filters(
                select(func.count()).select_from(UsageLog).where(UsageLog.action_type == "PLAY_AUDIO")
            )
        )
        or 0
    )
    radar_entries = (
        await db.scalar(
            _apply_log_filters(
                select(func.count()).select_from(UsageLog).where(UsageLog.action_type == "ENTER_RADAR")
            )
        )
        or 0
    )

    # Top 10 POIs with full name + Zone info
    top_pois_stmt = (
        select(
            Poi.id,
            Poi.name,
            Zone.name_vi.label("zone_name"),
            Zone.province.label("province"),
            func.count(UsageLog.id).label("interactions"),
        )
        .join(UsageLog, UsageLog.poi_id == Poi.id)
        .outerjoin(Zone, Poi.zone_id == Zone.id)
    )
    if cutoff is not None:
        top_pois_stmt = top_pois_stmt.where(UsageLog.created_at >= cutoff)
    if zone_id is not None:
        top_pois_stmt = top_pois_stmt.where(Poi.zone_id == zone_id)
    top_pois_stmt = (
        top_pois_stmt.group_by(Poi.id, Poi.name, Zone.name_vi, Zone.province)
        .order_by(func.count(UsageLog.id).desc())
        .limit(10)
    )
    top_pois_rows = (await db.execute(top_pois_stmt)).all()

    # Action Breakdown
    action_stmt = (
        _apply_log_filters(select(UsageLog.action_type, func.count(UsageLog.id).label("count")))
        .group_by(UsageLog.action_type)
        .order_by(func.count(UsageLog.id).desc())
    )
    action_rows = (await db.execute(action_stmt)).all()

    # Language Demographics Breakdown
    lang_stmt = (
        _apply_log_filters(select(UsageLog.language_code, func.count(UsageLog.id).label("count")))
        .group_by(UsageLog.language_code)
        .order_by(func.count(UsageLog.id).desc())
    )
    lang_rows = (await db.execute(lang_stmt)).all()

    # Zone Comparison Breakdown
    zone_stmt = (
        select(
            Zone.id,
            Zone.name_vi,
            Zone.province,
            func.count(UsageLog.id).label("interactions"),
        )
        .join(Poi, Poi.zone_id == Zone.id)
        .outerjoin(UsageLog, UsageLog.poi_id == Poi.id)
    )
    if cutoff is not None:
        zone_stmt = zone_stmt.where(or_(UsageLog.id.is_(None), UsageLog.created_at >= cutoff))
    zone_stmt = (
        zone_stmt.group_by(Zone.id, Zone.name_vi, Zone.province)
        .order_by(func.count(UsageLog.id).desc())
    )
    zone_rows = (await db.execute(zone_stmt)).all()

    # Multi-Granularity Continuous Trend Series (Day / Week / Month / Year)
    today = now_utc.date()
    bucket_keys: List[str] = []
    bucket_labels: Dict[str, str] = {}

    if granularity == "day":
        span_days = min(days, 30) if days else 14
        start_dt = datetime.combine(today - timedelta(days=span_days - 1), datetime.min.time(), tzinfo=timezone.utc)
        pg_fmt = "YYYY-MM-DD"
        for i in range(span_days):
            d = today - timedelta(days=span_days - 1 - i)
            k = d.strftime("%Y-%m-%d")
            bucket_keys.append(k)
            bucket_labels[k] = d.strftime("%d/%m")
    elif granularity == "week":
        current_monday = today - timedelta(days=today.weekday())
        num_weeks = 12
        first_monday = current_monday - timedelta(weeks=num_weeks - 1)
        start_dt = datetime.combine(first_monday, datetime.min.time(), tzinfo=timezone.utc)
        pg_fmt = "IYYY-IW"
        for i in range(num_weeks):
            wk_mon = first_monday + timedelta(weeks=i)
            iso_yr, iso_wk, _ = wk_mon.isocalendar()
            k = f"{iso_yr:04d}-{iso_wk:02d}"
            bucket_keys.append(k)
            bucket_labels[k] = f"T{iso_wk} ({wk_mon:%d/%m})"
    elif granularity == "month":
        cur_month = date(today.year, today.month, 1)
        num_months = 12
        first_month = _shift_months(cur_month, -(num_months - 1))
        start_dt = datetime.combine(first_month, datetime.min.time(), tzinfo=timezone.utc)
        pg_fmt = "YYYY-MM"
        for i in range(num_months):
            m_date = _shift_months(first_month, i)
            k = f"{m_date.year:04d}-{m_date.month:02d}"
            bucket_keys.append(k)
            bucket_labels[k] = f"Thg {m_date.month:02d}/{str(m_date.year)[-2:]}"
    else:  # year
        num_years = 5
        first_year = today.year - (num_years - 1)
        start_dt = datetime(first_year, 1, 1, tzinfo=timezone.utc)
        pg_fmt = "YYYY"
        for yr in range(first_year, today.year + 1):
            k = f"{yr:04d}"
            bucket_keys.append(k)
            bucket_labels[k] = str(yr)

    bucket_expr = func.to_char(UsageLog.created_at, pg_fmt)
    audio_case = func.sum(case((UsageLog.action_type == "PLAY_AUDIO", 1), else_=0))

    trend_stmt = select(
        bucket_expr.label("bkey"),
        func.count(UsageLog.id).label("count"),
        audio_case.label("audio_count"),
    ).where(UsageLog.created_at >= start_dt)

    if zone_id is not None:
        poi_subq = select(Poi.id).where(Poi.zone_id == zone_id)
        tour_subq = select(Tour.id).where(Tour.zone_id == zone_id)
        trend_stmt = trend_stmt.where(
            or_(UsageLog.poi_id.in_(poi_subq), UsageLog.tour_id.in_(tour_subq))
        )
    trend_stmt = trend_stmt.group_by(bucket_expr)
    trend_rows = (await db.execute(trend_stmt)).all()
    counts_by_key = {r.bkey: (int(r.count or 0), int(r.audio_count or 0)) for r in trend_rows}

    trend_series = [
        {
            "day": bucket_labels[k],
            "label": bucket_labels[k],
            "count": counts_by_key.get(k, (0, 0))[0],
            "audio_count": counts_by_key.get(k, (0, 0))[1],
        }
        for k in bucket_keys
    ]

    return {
        "kpis": {
            "total_zones": total_zones,
            "active_zones": active_zones,
            "total_pois": total_pois,
            "active_pois": active_pois,
            "total_tours": total_tours,
            "total_devices": total_devices,
            "vip_devices": vip_devices,
            "total_logs": total_logs,
            "audio_plays": audio_plays,
            "radar_entries": radar_entries,
        },
        "granularity": granularity,
        "top_pois": [
            {
                "poi_id": r.id,
                "name": r.name,
                "zone_name": r.zone_name or "",
                "province": r.province or "",
                "interactions": r.interactions,
            }
            for r in top_pois_rows
        ],
        "action_breakdown": [{"action_type": r.action_type, "count": r.count} for r in action_rows],
        "language_breakdown": [
            {"language_code": (r.language_code or "vi").lower(), "count": r.count} for r in lang_rows
        ],
        "zone_breakdown": [
            {
                "zone_id": r.id,
                "zone_name": r.name_vi,
                "province": r.province,
                "interactions": r.interactions,
            }
            for r in zone_rows
        ],
        "daily_trend": trend_series,
    }


@router.get("/revenue")
async def get_revenue_report(
    days: Optional[int] = Query(None, ge=1, le=3650),
    granularity: Literal["day", "week", "month", "year"] = Query("day"),
    db: AsyncSession = Depends(get_db),
    _: Admin = Depends(get_current_admin),
):
    """Báo cáo doanh thu rút gọn toàn quốc ước tính trực tiếp từ device_sessions × VIP_PRICE_VND."""
    now_utc = datetime.now(timezone.utc)
    cutoff = now_utc - timedelta(days=days) if days is not None else None
    unit_price = int(settings.VIP_PRICE_VND)

    unlocked_ts = func.coalesce(DeviceSession.vip_unlocked_at, DeviceSession.updated_at)

    total_devices = await db.scalar(select(func.count()).select_from(DeviceSession)) or 0

    base_vip_filter = [DeviceSession.is_vip.is_(True)]
    if cutoff is not None:
        base_vip_filter.append(unlocked_ts >= cutoff)

    vietqr_count = (
        await db.scalar(
            select(func.count())
            .select_from(DeviceSession)
            .where(*base_vip_filter, DeviceSession.unlock_method != "QR_VOUCHER")
        )
        or 0
    )
    voucher_count = (
        await db.scalar(
            select(func.count())
            .select_from(DeviceSession)
            .where(*base_vip_filter, DeviceSession.unlock_method == "QR_VOUCHER")
        )
        or 0
    )
    total_vip_count = vietqr_count + voucher_count

    # Continuous Buckets for Day / Week / Month / Year
    today = now_utc.date()
    bucket_keys: List[str] = []
    bucket_labels: Dict[str, str] = {}

    if granularity == "day":
        span_days = min(days, 30) if days else 14
        start_dt = datetime.combine(
            today - timedelta(days=span_days - 1), datetime.min.time(), tzinfo=timezone.utc
        )
        pg_fmt = "YYYY-MM-DD"
        for i in range(span_days):
            d = today - timedelta(days=span_days - 1 - i)
            k = d.strftime("%Y-%m-%d")
            bucket_keys.append(k)
            bucket_labels[k] = d.strftime("%d/%m")
    elif granularity == "week":
        current_monday = today - timedelta(days=today.weekday())
        num_weeks = 12
        first_monday = current_monday - timedelta(weeks=num_weeks - 1)
        start_dt = datetime.combine(first_monday, datetime.min.time(), tzinfo=timezone.utc)
        pg_fmt = "IYYY-IW"
        for i in range(num_weeks):
            wk_mon = first_monday + timedelta(weeks=i)
            iso_yr, iso_wk, _ = wk_mon.isocalendar()
            k = f"{iso_yr:04d}-{iso_wk:02d}"
            bucket_keys.append(k)
            bucket_labels[k] = f"T{iso_wk} ({wk_mon:%d/%m})"
    elif granularity == "month":
        cur_month = date(today.year, today.month, 1)
        num_months = 12
        first_month = _shift_months(cur_month, -(num_months - 1))
        start_dt = datetime.combine(first_month, datetime.min.time(), tzinfo=timezone.utc)
        pg_fmt = "YYYY-MM"
        for i in range(num_months):
            m_date = _shift_months(first_month, i)
            k = f"{m_date.year:04d}-{m_date.month:02d}"
            bucket_keys.append(k)
            bucket_labels[k] = f"Thg {m_date.month:02d}/{str(m_date.year)[-2:]}"
    else:  # year
        num_years = 5
        first_year = today.year - (num_years - 1)
        start_dt = datetime(first_year, 1, 1, tzinfo=timezone.utc)
        pg_fmt = "YYYY"
        for yr in range(first_year, today.year + 1):
            k = f"{yr:04d}"
            bucket_keys.append(k)
            bucket_labels[k] = str(yr)

    effective_start = max(start_dt, cutoff) if cutoff is not None else start_dt
    bucket_expr = func.to_char(unlocked_ts, pg_fmt)
    vietqr_case = func.sum(case((DeviceSession.unlock_method != "QR_VOUCHER", 1), else_=0))
    voucher_case = func.sum(case((DeviceSession.unlock_method == "QR_VOUCHER", 1), else_=0))

    trend_stmt = (
        select(
            bucket_expr.label("bkey"),
            vietqr_case.label("vietqr_cnt"),
            voucher_case.label("voucher_cnt"),
        )
        .where(DeviceSession.is_vip.is_(True), unlocked_ts >= effective_start)
        .group_by(bucket_expr)
    )
    trend_rows = (await db.execute(trend_stmt)).all()
    by_key = {
        r.bkey: (int(r.vietqr_cnt or 0), int(r.voucher_cnt or 0)) for r in trend_rows
    }

    revenue_trend = []
    for k in bucket_keys:
        vq_c, vc_c = by_key.get(k, (0, 0))
        revenue_trend.append(
            {
                "label": bucket_labels[k],
                "vietqr_count": vq_c,
                "voucher_count": vc_c,
                "vip_count": vq_c + vc_c,
                "vietqr_vnd": vq_c * unit_price,
                "voucher_vnd": vc_c * unit_price,
                "total_vnd": (vq_c + vc_c) * unit_price,
            }
        )

    # Recent VIP sessions list for reconciliation
    sessions_stmt = (
        select(DeviceSession)
        .where(*base_vip_filter)
        .order_by(unlocked_ts.desc())
        .limit(100)
    )
    vip_sessions = (await db.execute(sessions_stmt)).scalars().all()

    return {
        "granularity": granularity,
        "unit_price_vnd": unit_price,
        "summary": {
            "total_devices": total_devices,
            "total_vip_count": total_vip_count,
            "vietqr_count": vietqr_count,
            "voucher_count": voucher_count,
            "vietqr_revenue_vnd": vietqr_count * unit_price,
            "voucher_estimated_vnd": voucher_count * unit_price,
            "total_estimated_vnd": total_vip_count * unit_price,
        },
        "revenue_trend": revenue_trend,
        "vip_sessions": [
            {
                "device_id": s.device_id,
                "unlocked_at": (s.vip_unlocked_at or s.updated_at).isoformat(),
                "unlock_method": s.unlock_method or "ADMIN_APPROVE",
                "payment_note": s.payment_note or "",
                "estimated_vnd": unit_price,
            }
            for s in vip_sessions
        ],
    }
