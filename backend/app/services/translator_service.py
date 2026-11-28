import asyncio
from typing import Dict

from deep_translator import GoogleTranslator

from app.models.entities import Poi

GOOGLE_LANG_MAP: Dict[str, str] = {
    "vi": "vi",
    "en": "en",
    "ko": "ko",
    "zh": "zh-CN",
    "ja": "ja",
    "fr": "fr",
    "de": "de",
    "es": "es",
    "ru": "ru",
}


def normalize_lang_code(lang: str) -> str:
    return lang.split("-")[0].lower().strip()


def _sync_translate(text: str, target_google_lang: str, source_lang: str = "vi") -> str:
    if not text or not text.strip():
        return ""
    if target_google_lang == source_lang:
        return text
    try:
        return GoogleTranslator(source=source_lang, target=target_google_lang).translate(text) or text
    except Exception:
        return text


async def translate_text_async(text: str, target_lang: str, source_lang: str = "vi") -> str:
    norm = normalize_lang_code(target_lang)
    google_target = GOOGLE_LANG_MAP.get(norm, norm)
    return await asyncio.to_thread(_sync_translate, text, google_target, source_lang)


async def translate_poi_fields_async(poi: Poi, target_lang: str) -> Dict[str, str]:
    norm = normalize_lang_code(target_lang)
    t_name, t_spec, t_addr, t_desc, t_tts = await asyncio.gather(
        translate_text_async(poi.name, norm),
        translate_text_async(poi.specialty, norm),
        translate_text_async(poi.address, norm),
        translate_text_async(poi.description_vi, norm),
        translate_text_async(poi.tts_script_vi, norm),
    )
    return {
        "language_code": norm,
        "translated_name": t_name or poi.name,
        "translated_specialty": t_spec or poi.specialty,
        "translated_address": t_addr or poi.address,
        "translated_description": t_desc or poi.description_vi,
        "translated_tts_script": t_tts or poi.tts_script_vi,
    }
