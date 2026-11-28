from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_current_admin
from app.db.session import get_db
from app.models.entities import Admin, AudioTrack, Poi
from app.schemas.dto import AudioTrackCreate, AudioTrackOut

router = APIRouter(prefix="/audios", tags=["audios"])


@router.get("", response_model=List[AudioTrackOut])
async def list_audio_tracks(
    poi_id: Optional[int] = Query(None),
    language_code: Optional[str] = Query(None),
    db: AsyncSession = Depends(get_db),
):
    stmt = select(AudioTrack).order_by(AudioTrack.poi_id.asc(), AudioTrack.language_code.asc())
    if poi_id is not None:
        stmt = stmt.where(AudioTrack.poi_id == poi_id)
    if language_code:
        stmt = stmt.where(AudioTrack.language_code == language_code.split("-")[0].lower())
    result = await db.execute(stmt)
    return result.scalars().all()


@router.post("", response_model=AudioTrackOut, status_code=status.HTTP_201_CREATED)
async def upsert_audio_track(
    payload: AudioTrackCreate,
    db: AsyncSession = Depends(get_db),
    _: Admin = Depends(get_current_admin),
):
    poi = await db.get(Poi, payload.poi_id)
    if not poi:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Không tìm thấy POI gốc.")

    lang = payload.language_code.split("-")[0].lower().strip()
    existing_res = await db.execute(
        select(AudioTrack).where(AudioTrack.poi_id == payload.poi_id, AudioTrack.language_code == lang)
    )
    existing = existing_res.scalar_one_or_none()

    if existing:
        existing.file_url = payload.file_url
        existing.duration_sec = payload.duration_sec
        existing.source_type = payload.source_type
        await db.commit()
        await db.refresh(existing)
        return existing

    track = AudioTrack(
        poi_id=payload.poi_id,
        language_code=lang,
        file_url=payload.file_url,
        duration_sec=payload.duration_sec,
        source_type=payload.source_type,
    )
    db.add(track)
    await db.commit()
    await db.refresh(track)
    return track


@router.delete("/{audio_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_audio_track(
    audio_id: int,
    db: AsyncSession = Depends(get_db),
    _: Admin = Depends(get_current_admin),
):
    track = await db.get(AudioTrack, audio_id)
    if not track:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Không tìm thấy bản ghi âm thanh.")
    await db.delete(track)
    await db.commit()
    return None
