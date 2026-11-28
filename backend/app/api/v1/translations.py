from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_current_admin
from app.db.session import get_db
from app.models.entities import Admin, Poi, PoiTranslation
from app.schemas.dto import (
    AutoTranslatePoiRequest,
    PoiTranslationCreate,
    PoiTranslationOut,
    PoiTranslationUpdate,
    TranslateTextPreviewRequest,
)
from app.services.translator_service import (
    normalize_lang_code,
    translate_poi_fields_async,
    translate_text_async,
)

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


@router.post("/preview")
async def preview_translation(
    payload: TranslateTextPreviewRequest,
    _: Admin = Depends(get_current_admin),
):
    translated = await translate_text_async(payload.text, payload.target_language)
    return {
        "source_text": payload.text,
        "target_language": normalize_lang_code(payload.target_language),
        "translated_text": translated,
    }


@router.post("/auto-translate", response_model=List[PoiTranslationOut])
async def auto_translate_poi(
    payload: AutoTranslatePoiRequest,
    db: AsyncSession = Depends(get_db),
    _: Admin = Depends(get_current_admin),
):
    poi = await db.get(Poi, payload.poi_id)
    if not poi:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Không tìm thấy quán ăn cần dịch.")

    saved_items: List[PoiTranslation] = []
    for raw_lang in payload.target_languages:
        lang = normalize_lang_code(raw_lang)
        if not lang or lang == "vi":
            continue

        existing = await db.scalar(
            select(PoiTranslation).where(
                PoiTranslation.poi_id == poi.id,
                PoiTranslation.language_code == lang,
            )
        )
        if existing and not payload.overwrite:
            saved_items.append(existing)
            continue

        translated_fields = await translate_poi_fields_async(poi, lang)
        if existing:
            existing.translated_name = translated_fields["translated_name"]
            existing.translated_specialty = translated_fields["translated_specialty"]
            existing.translated_address = translated_fields["translated_address"]
            existing.translated_description = translated_fields["translated_description"]
            existing.translated_tts_script = translated_fields["translated_tts_script"]
            saved_items.append(existing)
        else:
            new_item = PoiTranslation(poi_id=poi.id, **translated_fields)
            db.add(new_item)
            saved_items.append(new_item)

    await db.commit()
    for item in saved_items:
        await db.refresh(item)
    return saved_items

