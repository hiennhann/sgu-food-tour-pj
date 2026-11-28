import unicodedata
from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_current_admin
from app.db.session import get_db
from app.models.entities import Admin, Poi
from app.schemas.dto import PoiAdminOut, PoiCreate, PoiLocalizedOut, PoiUpdate

router = APIRouter(prefix="/pois", tags=["pois"])


def _normalize_text(text: str) -> str:
    if not text:
        return ""
    text = text.replace("đ", "d").replace("Đ", "D").lower()
    return "".join(
        ch for ch in unicodedata.normalize("NFD", text) if unicodedata.category(ch) != "Mn"
    )


def _normalize_lang(lang: str) -> str:
    if not lang:
        return "vi"
    return lang.split("-")[0].lower().strip()


def serialize_localized_poi(poi: Poi, lang: str = "vi") -> PoiLocalizedOut:
    norm_lang = _normalize_lang(lang)
    name = poi.name
    specialty = poi.specialty
    description = poi.description_vi
    tts_script = poi.tts_script_vi
    address = poi.address

    if norm_lang != "vi":
        trans = next(
            (t for t in poi.translations if _normalize_lang(t.language_code) == norm_lang),
            None,
        )
        if trans:
            name = trans.translated_name or name
            specialty = trans.translated_specialty or specialty
            address = trans.translated_address or address
            description = trans.translated_description or description
            tts_script = trans.translated_tts_script or tts_script

    audio = next(
        (a for a in poi.audio_tracks if _normalize_lang(a.language_code) == norm_lang),
        None,
    )

    return PoiLocalizedOut(
        id=poi.id,
        name=name,
        original_name=poi.name,
        specialty=specialty,
        description=description,
        tts_script=tts_script,
        latitude=poi.latitude,
        longitude=poi.longitude,
        radius=poi.radius,
        priority=poi.priority,
        address=address,
        category=poi.category,
        opening_hours=poi.opening_hours,
        price_range=poi.price_range,
        image_url=poi.image_url,
        audio_url=audio.file_url if audio else None,
        language_code=norm_lang,
    )


@router.get("", response_model=List[PoiLocalizedOut])
async def list_public_pois(
    lang: str = Query("vi", description="Mã ngôn ngữ: vi, en, ko, zh, ja"),
    category: Optional[str] = Query(None),
    search: Optional[str] = Query(None),
    db: AsyncSession = Depends(get_db),
):
    stmt = select(Poi).where(Poi.is_active.is_(True)).order_by(Poi.priority.desc(), Poi.id.asc())
    if category:
        stmt = stmt.where(Poi.category == category)

    result = await db.execute(stmt)
    pois = result.scalars().all()
    localized = [serialize_localized_poi(p, lang) for p in pois]

    if search and search.strip():
        q = _normalize_text(search.strip())
        localized = [
            item
            for item in localized
            if q in _normalize_text(item.name)
            or q in _normalize_text(item.original_name)
            or q in _normalize_text(item.specialty)
            or q in _normalize_text(item.category)
            or q in _normalize_text(item.address)
        ]

    return localized


@router.get("/admin", response_model=List[PoiAdminOut])
async def list_admin_pois(
    db: AsyncSession = Depends(get_db),
    _: Admin = Depends(get_current_admin),
):
    result = await db.execute(select(Poi).order_by(Poi.priority.desc(), Poi.id.desc()))
    return result.scalars().all()


@router.get("/{poi_id}", response_model=PoiLocalizedOut)
async def get_public_poi(
    poi_id: int,
    lang: str = Query("vi"),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(select(Poi).where(Poi.id == poi_id, Poi.is_active.is_(True)))
    poi = result.scalar_one_or_none()
    if not poi:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Không tìm thấy quán ăn.")
    return serialize_localized_poi(poi, lang)


@router.get("/{poi_id}/admin", response_model=PoiAdminOut)
async def get_admin_poi(
    poi_id: int,
    db: AsyncSession = Depends(get_db),
    _: Admin = Depends(get_current_admin),
):
    result = await db.execute(select(Poi).where(Poi.id == poi_id))
    poi = result.scalar_one_or_none()
    if not poi:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Không tìm thấy quán ăn.")
    return poi


@router.post("", response_model=PoiAdminOut, status_code=status.HTTP_201_CREATED)
async def create_poi(
    payload: PoiCreate,
    db: AsyncSession = Depends(get_db),
    _: Admin = Depends(get_current_admin),
):
    poi = Poi(**payload.model_dump())
    db.add(poi)
    await db.commit()
    await db.refresh(poi)
    return poi


@router.put("/{poi_id}", response_model=PoiAdminOut)
async def update_poi(
    poi_id: int,
    payload: PoiUpdate,
    db: AsyncSession = Depends(get_db),
    _: Admin = Depends(get_current_admin),
):
    result = await db.execute(select(Poi).where(Poi.id == poi_id))
    poi = result.scalar_one_or_none()
    if not poi:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Không tìm thấy quán ăn.")

    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(poi, field, value)

    await db.commit()
    await db.refresh(poi)
    return poi


@router.delete("/{poi_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_poi(
    poi_id: int,
    db: AsyncSession = Depends(get_db),
    _: Admin = Depends(get_current_admin),
):
    result = await db.execute(select(Poi).where(Poi.id == poi_id))
    poi = result.scalar_one_or_none()
    if not poi:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Không tìm thấy quán ăn.")

    await db.delete(poi)
    await db.commit()
    return None
