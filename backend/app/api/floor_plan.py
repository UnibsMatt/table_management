import os
import uuid

from fastapi import APIRouter, Depends, HTTPException, UploadFile
from fastapi.responses import FileResponse
from sqlmodel import Session

from app.database import get_session
from app.models import RestaurantSettings

router = APIRouter(prefix="/api/floor-plan", tags=["floor-plan"])

UPLOAD_DIR = os.getenv("UPLOAD_DIR", "/app/uploads")
ALLOWED_CONTENT_TYPES = {"image/png", "image/jpeg", "image/webp", "image/gif"}
MAX_UPLOAD_BYTES = 8 * 1024 * 1024  # 8 MB


def _get_settings(session: Session) -> RestaurantSettings:
    settings = session.get(RestaurantSettings, 1)
    if not settings:
        settings = RestaurantSettings(id=1)
        session.add(settings)
        session.commit()
        session.refresh(settings)
    return settings


@router.get("/background")
def get_background(session: Session = Depends(get_session)):
    settings = _get_settings(session)
    if not settings.background_image_path or not os.path.exists(
        settings.background_image_path
    ):
        raise HTTPException(status_code=404, detail="No background image set")
    return FileResponse(
        settings.background_image_path,
        media_type=settings.background_image_content_type or "image/png",
    )


@router.post("/background")
async def upload_background(
    file: UploadFile, session: Session = Depends(get_session)
):
    if file.content_type not in ALLOWED_CONTENT_TYPES:
        raise HTTPException(
            status_code=400,
            detail="Unsupported image type. Use PNG, JPEG, WEBP or GIF.",
        )

    contents = await file.read()
    if len(contents) > MAX_UPLOAD_BYTES:
        raise HTTPException(status_code=400, detail="Image must be smaller than 8 MB")

    os.makedirs(UPLOAD_DIR, exist_ok=True)

    settings = _get_settings(session)

    if settings.background_image_path and os.path.exists(settings.background_image_path):
        os.remove(settings.background_image_path)

    ext = os.path.splitext(file.filename or "")[1] or ".png"
    new_path = os.path.join(UPLOAD_DIR, f"background-{uuid.uuid4().hex}{ext}")
    with open(new_path, "wb") as f:
        f.write(contents)

    settings.background_image_path = new_path
    settings.background_image_content_type = file.content_type
    session.add(settings)
    session.commit()

    return {"ok": True}


@router.delete("/background")
def delete_background(session: Session = Depends(get_session)):
    settings = _get_settings(session)
    if settings.background_image_path and os.path.exists(settings.background_image_path):
        os.remove(settings.background_image_path)
    settings.background_image_path = None
    settings.background_image_content_type = None
    session.add(settings)
    session.commit()
    return {"ok": True}
