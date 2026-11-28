import re
import unicodedata
from typing import Dict, List, Optional

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_current_admin
from app.db.session import get_db
from app.models.entities import Admin, Poi, Tour, Zone
from app.schemas.dto import ZoneCreate, ZoneOut, ZoneUpdate
from app.ws.manager import ws_manager
from app.ws.routes import _refresh_poi_cache

router = APIRouter(prefix="/zones", tags=["zones"])


def _slugify(raw: str) -> str:
    text = raw.replace("đ", "d").replace("Đ", "D").strip().lower()
    text = "".join(
        ch for ch in unicodedata.normalize("NFD", text) if unicodedata.category(ch) != "Mn"
    )
    text = re.sub(r"[^a-z0-9]+", "-", text).strip("-")
    return text or "zone"


async def _enrich_zones(db: AsyncSession, zones: List[Zone]) -> List[ZoneOut]:
    if not zones:
        return []

    poi_rows = (
        await db.execute(select(Poi.zone_id, func.count(Poi.id)).group_by(Poi.zone_id))
    ).all()
    poi_counts: Dict[int, int] = {r[0]: r[1] for r in poi_rows if r[0] is not None}

    tour_rows = (
        await db.execute(select(Tour.zone_id, func.count(Tour.id)).group_by(Tour.zone_id))
    ).all()
    tour_counts: Dict[int, int] = {r[0]: r[1] for r in tour_rows if r[0] is not None}

    online_by_zone = ws_manager.get_online_count_by_zone()

    out: List[ZoneOut] = []
    for z in zones:
        item = ZoneOut.model_validate(z)
        item.poi_count = poi_counts.get(z.id, 0)
        item.tour_count = tour_counts.get(z.id, 0)
        item.online_count = online_by_zone.get(z.id, 0)
        out.append(item)
    return out


@router.get("", response_model=List[ZoneOut])
async def list_zones(
    include_inactive: bool = Query(False),
    search: Optional[str] = Query(None),
    db: AsyncSession = Depends(get_db),
):
    stmt = select(Zone).order_by(Zone.id.asc())
    if not include_inactive:
        stmt = stmt.where(Zone.is_active.is_(True))
    result = await db.execute(stmt)
    zones = list(result.scalars().all())

    if search and search.strip():
        q = _slugify(search)
        zones = [
            z
            for z in zones
            if q in _slugify(z.name_vi)
            or q in _slugify(z.name_en)
            or q in _slugify(z.province)
            or q in z.slug.lower()
        ]

    return await _enrich_zones(db, zones)


@router.get("/{zone_key}", response_model=ZoneOut)
async def get_zone(zone_key: str, db: AsyncSession = Depends(get_db)):
    if zone_key.isdigit():
        stmt = select(Zone).where(Zone.id == int(zone_key))
    else:
        stmt = select(Zone).where(Zone.slug == zone_key.strip().lower())
    zone = await db.scalar(stmt)
    if not zone:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Không tìm thấy khu vực (Zone).")
    enriched = await _enrich_zones(db, [zone])
    return enriched[0]


@router.post("", response_model=ZoneOut, status_code=status.HTTP_201_CREATED)
async def create_zone(
    payload: ZoneCreate,
    db: AsyncSession = Depends(get_db),
    _: Admin = Depends(get_current_admin),
):
    clean_slug = _slugify(payload.slug or payload.name_vi)
    exists = await db.scalar(select(Zone).where(Zone.slug == clean_slug))
    if exists:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Mã định danh (slug) '{clean_slug}' đã tồn tại.",
        )

    data = payload.model_dump()
    data["slug"] = clean_slug
    zone = Zone(**data)
    db.add(zone)
    await db.commit()
    await db.refresh(zone)
    await _refresh_poi_cache()
    enriched = await _enrich_zones(db, [zone])
    return enriched[0]


@router.put("/{zone_id}", response_model=ZoneOut)
async def update_zone(
    zone_id: int,
    payload: ZoneUpdate,
    db: AsyncSession = Depends(get_db),
    _: Admin = Depends(get_current_admin),
):
    zone = await db.get(Zone, zone_id)
    if not zone:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Không tìm thấy khu vực (Zone).")

    updates = payload.model_dump(exclude_unset=True)
    if "slug" in updates and updates["slug"]:
        clean_slug = _slugify(updates["slug"])
        conflict = await db.scalar(select(Zone).where(Zone.slug == clean_slug, Zone.id != zone_id))
        if conflict:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Mã định danh (slug) '{clean_slug}' đã được sử dụng.",
            )
        updates["slug"] = clean_slug

    for field, val in updates.items():
        setattr(zone, field, val)

    await db.commit()
    await db.refresh(zone)
    await _refresh_poi_cache()
    enriched = await _enrich_zones(db, [zone])
    return enriched[0]


@router.delete("/{zone_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_zone(
    zone_id: int,
    db: AsyncSession = Depends(get_db),
    _: Admin = Depends(get_current_admin),
):
    zone = await db.get(Zone, zone_id)
    if not zone:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Không tìm thấy khu vực (Zone).")
    await db.delete(zone)
    await db.commit()
    await _refresh_poi_cache()
    return None
