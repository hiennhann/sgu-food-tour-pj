from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_current_admin
from app.db.session import get_db
from app.models.entities import Admin, Poi, PoiTranslation
from app.schemas.dto import PoiTranslationCreate, PoiTranslationOut, PoiTranslationUpdate

router = APIRouter(prefix="/translations", tags=["translations"])


@router.get("", response_model=List[PoiTranslationOut])
async def list_translations(
    poi_id: Optional[int] = Query(None),
    language_code: Optional[str] = Query(None),
    db: AsyncSession = Depends(get_db),
):
    stmt = select(PoiTranslation).order_by(PoiTranslation.poi_id.asc(), PoiTranslation.language_code.asc())
    if poi_id is not None:
        stmt = stmt.where(PoiTranslation.poi_id == poi_id)
    if language_code:
        stmt = stmt.where(PoiTranslation.language_code == language_code.split("-")[0].lower())
    result = await db.execute(stmt)
    return result.scalars().all()


@router.post("", response_model=PoiTranslationOut, status_code=status.HTTP_201_CREATED)
async def upsert_translation(
    payload: PoiTranslationCreate,
    db: AsyncSession = Depends(get_db),
    _: Admin = Depends(get_current_admin),
):
    poi = await db.get(Poi, payload.poi_id)
    if not poi:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Không tìm thấy POI gốc.")

    lang = payload.language_code.split("-")[0].lower().strip()
    existing_res = await db.execute(
        select(PoiTranslation).where(
            PoiTranslation.poi_id == payload.poi_id,
            PoiTranslation.language_code == lang,
        )
    )
    existing = existing_res.scalar_one_or_none()

    if existing:
        existing.translated_name = payload.translated_name
        existing.translated_specialty = payload.translated_specialty
        existing.translated_address = payload.translated_address
        existing.translated_description = payload.translated_description
        existing.translated_tts_script = payload.translated_tts_script
        await db.commit()
        await db.refresh(existing)
        return existing

    trans = PoiTranslation(
        poi_id=payload.poi_id,
        language_code=lang,
        translated_name=payload.translated_name,
        translated_specialty=payload.translated_specialty,
        translated_address=payload.translated_address,
        translated_description=payload.translated_description,
        translated_tts_script=payload.translated_tts_script,
    )
    db.add(trans)
    await db.commit()
    await db.refresh(trans)
    return trans


@router.put("/{translation_id}", response_model=PoiTranslationOut)
async def update_translation(
    translation_id: int,
    payload: PoiTranslationUpdate,
    db: AsyncSession = Depends(get_db),
    _: Admin = Depends(get_current_admin),
):
    trans = await db.get(PoiTranslation, translation_id)
    if not trans:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Không tìm thấy bản dịch.")

    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(trans, field, value)

    await db.commit()
    await db.refresh(trans)
    return trans


@router.delete("/{translation_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_translation(
    translation_id: int,
    db: AsyncSession = Depends(get_db),
    _: Admin = Depends(get_current_admin),
):
    trans = await db.get(PoiTranslation, translation_id)
    if not trans:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Không tìm thấy bản dịch.")
    await db.delete(trans)
    await db.commit()
    return None
