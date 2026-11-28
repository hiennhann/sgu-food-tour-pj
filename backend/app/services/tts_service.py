import hashlib
from pathlib import Path
from typing import Dict

import edge_tts
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.entities import AudioTrack, Poi, PoiTranslation
from app.services.translator_service import normalize_lang_code, translate_text_async

AUDIO_UPLOAD_DIR = Path(__file__).resolve().parent.parent.parent / "uploads" / "audios"

VOICE_MAP: Dict[str, Dict[str, str]] = {
    "vi": {"female": "vi-VN-HoaiMyNeural", "male": "vi-VN-NamMinhNeural"},
    "en": {"female": "en-US-AriaNeural", "male": "en-US-ChristopherNeural"},
    "ko": {"female": "ko-KR-SunHiNeural", "male": "ko-KR-InJoonNeural"},
    "zh": {"female": "zh-CN-XiaoxiaoNeural", "male": "zh-CN-YunxiNeural"},
    "ja": {"female": "ja-JP-NanamiNeural", "male": "ja-JP-KeitaNeural"},
    "fr": {"female": "fr-FR-DeniseNeural", "male": "fr-FR-HenriNeural"},
}


def resolve_voice_name(lang: str, gender: str = "female") -> str:
    norm = normalize_lang_code(lang)
    voices = VOICE_MAP.get(norm, VOICE_MAP["en"])
    return voices.get(gender if gender in ("female", "male") else "female", voices["female"])


async def resolve_poi_tts_script(db: AsyncSession, poi: Poi, lang: str) -> str:
    norm = normalize_lang_code(lang)
    base_script = poi.tts_script_vi or poi.description_vi or poi.name

    if norm == "vi":
        return base_script

    trans = await db.scalar(
        select(PoiTranslation).where(
            PoiTranslation.poi_id == poi.id,
            PoiTranslation.language_code == norm,
        )
    )
    if trans and trans.translated_tts_script.strip():
        return trans.translated_tts_script

    return await translate_text_async(base_script, norm)


async def generate_or_get_poi_audio(
    db: AsyncSession,
    poi: Poi,
    lang: str = "vi",
    gender: str = "female",
    force_regenerate: bool = False,
) -> AudioTrack:
    norm = normalize_lang_code(lang)
    AUDIO_UPLOAD_DIR.mkdir(parents=True, exist_ok=True)

    existing = await db.scalar(
        select(AudioTrack).where(
            AudioTrack.poi_id == poi.id,
            AudioTrack.language_code == norm,
        )
    )

    if existing and not force_regenerate:
        if existing.source_type == "UPLOAD":
            return existing
        rel_name = existing.file_url.replace("/uploads/audios/", "")
        if (AUDIO_UPLOAD_DIR / rel_name).exists():
            return existing

    script_text = await resolve_poi_tts_script(db, poi, norm)
    voice_name = resolve_voice_name(norm, gender)
    digest = hashlib.sha256(f"{poi.id}:{norm}:{voice_name}:{script_text}".encode("utf-8")).hexdigest()[:10]
    filename = f"tts_poi_{poi.id}_{norm}_{digest}.mp3"
    dest_path = AUDIO_UPLOAD_DIR / filename

    if not dest_path.exists():
        communicate = edge_tts.Communicate(text=script_text, voice=voice_name)
        await communicate.save(str(dest_path))

    new_url = f"/uploads/audios/{filename}"

    if existing:
        if existing.source_type == "AI_TTS" and existing.file_url != new_url:
            old_name = existing.file_url.replace("/uploads/audios/", "")
            (AUDIO_UPLOAD_DIR / old_name).unlink(missing_ok=True)
        existing.file_url = new_url
        existing.source_type = "AI_TTS"
        await db.commit()
        await db.refresh(existing)
        return existing

    track = AudioTrack(
        poi_id=poi.id,
        language_code=norm,
        file_url=new_url,
        source_type="AI_TTS",
    )
    db.add(track)
    await db.commit()
    await db.refresh(track)
    return track
