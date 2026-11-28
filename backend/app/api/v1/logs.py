from typing import List, Optional

from fastapi import APIRouter, Depends, Query, Request, status
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_current_admin
from app.db.session import get_db
from app.models.entities import Admin, DeviceSession, Poi, Tour, UsageLog
from app.schemas.dto import UsageLogCreate, UsageLogOut

router = APIRouter(prefix="/logs", tags=["logs"])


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
    limit: int = Query(200, ge=1, le=1000),
    db: AsyncSession = Depends(get_db),
    _: Admin = Depends(get_current_admin),
):
    stmt = select(UsageLog).order_by(UsageLog.created_at.desc()).limit(limit)
    if action_type:
        stmt = stmt.where(UsageLog.action_type == action_type.strip().upper())
    if device_id:
        stmt = stmt.where(UsageLog.device_id.ilike(f"%{device_id.strip()}%"))
    result = await db.execute(stmt)
    return result.scalars().all()


@router.get("/stats")
async def get_dashboard_stats(
    db: AsyncSession = Depends(get_db),
    _: Admin = Depends(get_current_admin),
):
    total_pois = await db.scalar(select(func.count()).select_from(Poi)) or 0
    active_pois = await db.scalar(select(func.count()).select_from(Poi).where(Poi.is_active.is_(True))) or 0
    total_tours = await db.scalar(select(func.count()).select_from(Tour)) or 0
    total_devices = await db.scalar(select(func.count()).select_from(DeviceSession)) or 0
    vip_devices = (
        await db.scalar(select(func.count()).select_from(DeviceSession).where(DeviceSession.is_vip.is_(True)))
        or 0
    )
    total_logs = await db.scalar(select(func.count()).select_from(UsageLog)) or 0

    top_pois_stmt = (
        select(Poi.id, Poi.name, func.count(UsageLog.id).label("interactions"))
        .join(UsageLog, UsageLog.poi_id == Poi.id)
        .group_by(Poi.id, Poi.name)
        .order_by(func.count(UsageLog.id).desc())
        .limit(5)
    )
    top_pois_rows = (await db.execute(top_pois_stmt)).all()

    action_stmt = (
        select(UsageLog.action_type, func.count(UsageLog.id).label("count"))
        .group_by(UsageLog.action_type)
        .order_by(func.count(UsageLog.id).desc())
    )
    action_rows = (await db.execute(action_stmt)).all()

    return {
        "kpis": {
            "total_pois": total_pois,
            "active_pois": active_pois,
            "total_tours": total_tours,
            "total_devices": total_devices,
            "vip_devices": vip_devices,
            "total_logs": total_logs,
        },
        "top_pois": [{"poi_id": r.id, "name": r.name, "interactions": r.interactions} for r in top_pois_rows],
        "action_breakdown": [{"action_type": r.action_type, "count": r.count} for r in action_rows],
    }
