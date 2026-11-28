from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_current_admin
from app.db.session import get_db
from app.models.entities import Admin, Poi, Tour, TourStop, Zone
from app.schemas.dto import TourCreate, TourOut, TourUpdate

router = APIRouter(prefix="/tours", tags=["tours"])


@router.get("", response_model=List[TourOut])
async def list_tours(
    include_inactive: bool = Query(False),
    zone_id: Optional[int] = Query(None),
    zone_slug: Optional[str] = Query(None),
    db: AsyncSession = Depends(get_db),
):
    stmt = select(Tour).order_by(Tour.is_premium.asc(), Tour.id.asc())
    if not include_inactive:
        stmt = stmt.where(Tour.is_active.is_(True))
    if zone_id is not None:
        stmt = stmt.where(Tour.zone_id == zone_id)
    elif zone_slug and zone_slug.strip():
        z = await db.scalar(select(Zone).where(Zone.slug == zone_slug.strip().lower()))
        if z:
            stmt = stmt.where(Tour.zone_id == z.id)
        else:
            return []
    result = await db.execute(stmt)
    return result.scalars().all()


@router.get("/{tour_id}", response_model=TourOut)
async def get_tour(tour_id: int, db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(Tour).where(Tour.id == tour_id))
    tour = result.scalar_one_or_none()
    if not tour:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Không tìm thấy lộ trình Tour.")
    return tour


@router.post("", response_model=TourOut, status_code=status.HTTP_201_CREATED)
async def create_tour(
    payload: TourCreate,
    db: AsyncSession = Depends(get_db),
    _: Admin = Depends(get_current_admin),
):
    tour_data = payload.model_dump(exclude={"stops"})
    if not tour_data.get("zone_id"):
        default_zone = await db.scalar(select(Zone).order_by(Zone.id.asc()).limit(1))
        if default_zone:
            tour_data["zone_id"] = default_zone.id

    tour = Tour(**tour_data)
    db.add(tour)
    await db.flush()

    for idx, stop_in in enumerate(payload.stops, start=1):
        poi = await db.get(Poi, stop_in.poi_id)
        if not poi:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"POI id={stop_in.poi_id} không tồn tại.",
            )
        db.add(
            TourStop(
                tour_id=tour.id,
                poi_id=stop_in.poi_id,
                stop_order=stop_in.stop_order or idx,
                dish_recommendation=stop_in.dish_recommendation,
            )
        )

    await db.commit()
    result = await db.execute(select(Tour).where(Tour.id == tour.id))
    return result.scalar_one()


@router.put("/{tour_id}", response_model=TourOut)
async def update_tour(
    tour_id: int,
    payload: TourUpdate,
    db: AsyncSession = Depends(get_db),
    _: Admin = Depends(get_current_admin),
):
    result = await db.execute(select(Tour).where(Tour.id == tour_id))
    tour = result.scalar_one_or_none()
    if not tour:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Không tìm thấy lộ trình Tour.")

    update_fields = payload.model_dump(exclude_unset=True, exclude={"stops"})
    for field, value in update_fields.items():
        setattr(tour, field, value)

    if payload.stops is not None:
        tour.stops.clear()
        await db.flush()
        for idx, stop_in in enumerate(payload.stops, start=1):
            poi = await db.get(Poi, stop_in.poi_id)
            if not poi:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail=f"POI id={stop_in.poi_id} không tồn tại.",
                )
            tour.stops.append(
                TourStop(
                    tour_id=tour.id,
                    poi_id=stop_in.poi_id,
                    stop_order=stop_in.stop_order or idx,
                    dish_recommendation=stop_in.dish_recommendation,
                )
            )

    await db.commit()
    refreshed = await db.execute(select(Tour).where(Tour.id == tour_id))
    return refreshed.scalar_one()


@router.delete("/{tour_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_tour(
    tour_id: int,
    db: AsyncSession = Depends(get_db),
    _: Admin = Depends(get_current_admin),
):
    tour = await db.get(Tour, tour_id)
    if not tour:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Không tìm thấy lộ trình Tour.")
    await db.delete(tour)
    await db.commit()
    return None
