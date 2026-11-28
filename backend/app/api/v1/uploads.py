import io
import uuid
from pathlib import Path

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile, status
from PIL import Image, UnidentifiedImageError

from app.api.deps import get_current_admin
from app.models.entities import Admin

router = APIRouter(prefix="/uploads", tags=["uploads"])

BASE_UPLOAD_DIR = Path(__file__).resolve().parent.parent.parent.parent / "uploads"
IMAGE_DIR = BASE_UPLOAD_DIR / "images"
AUDIO_DIR = BASE_UPLOAD_DIR / "audios"

ALLOWED_IMAGE_EXTS = {".jpg", ".jpeg", ".png", ".webp"}
ALLOWED_AUDIO_EXTS = {".mp3", ".wav", ".ogg", ".m4a"}
MAX_IMAGE_BYTES = 5 * 1024 * 1024   # 5 MB
MAX_AUDIO_BYTES = 15 * 1024 * 1024  # 15 MB


@router.post("/image")
async def upload_image(
    file: UploadFile = File(...),
    _: Admin = Depends(get_current_admin),
):
    ext = Path(file.filename or "").suffix.lower()
    if ext not in ALLOWED_IMAGE_EXTS:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Định dạng ảnh không hợp lệ. Chỉ chấp nhận: {', '.join(sorted(ALLOWED_IMAGE_EXTS))}",
        )

    content = await file.read()
    if not content or len(content) > MAX_IMAGE_BYTES:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Dung lượng ảnh trống hoặc vượt quá giới hạn 5MB.",
        )

    IMAGE_DIR.mkdir(parents=True, exist_ok=True)
    new_filename = f"{uuid.uuid4().hex}.webp"
    dest_path = IMAGE_DIR / new_filename

    try:
        with Image.open(io.BytesIO(content)) as img:
            if img.mode in ("RGBA", "LA", "P"):
                img = img.convert("RGBA")
            else:
                img = img.convert("RGB")
            img.thumbnail((1600, 1600))
            img.save(dest_path, format="WEBP", quality=85)
    except UnidentifiedImageError:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Tệp tải lên không phải là hình ảnh hợp lệ.",
        )

    return {"url": f"/uploads/images/{new_filename}", "filename": new_filename}


@router.post("/audio")
async def upload_audio(
    file: UploadFile = File(...),
    _: Admin = Depends(get_current_admin),
):
    ext = Path(file.filename or "").suffix.lower()
    if ext not in ALLOWED_AUDIO_EXTS:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Định dạng âm thanh không hợp lệ. Chỉ chấp nhận: {', '.join(sorted(ALLOWED_AUDIO_EXTS))}",
        )

    content = await file.read()
    if not content or len(content) > MAX_AUDIO_BYTES:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Dung lượng tệp âm thanh trống hoặc vượt quá giới hạn 15MB.",
        )

    AUDIO_DIR.mkdir(parents=True, exist_ok=True)
    new_filename = f"{uuid.uuid4().hex}{ext}"
    dest_path = AUDIO_DIR / new_filename
    dest_path.write_bytes(content)

    return {"url": f"/uploads/audios/{new_filename}", "filename": new_filename}
