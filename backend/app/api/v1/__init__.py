from fastapi import APIRouter

from app.api.v1.audios import router as audios_router
from app.api.v1.auth import router as auth_router
from app.api.v1.devices import router as devices_router
from app.api.v1.health import router as health_router
from app.api.v1.logs import router as logs_router
from app.api.v1.pois import router as pois_router
from app.api.v1.realtime import router as realtime_router
from app.api.v1.tours import router as tours_router
from app.api.v1.translations import router as translations_router
from app.api.v1.uploads import router as uploads_router
from app.api.v1.zones import router as zones_router

api_router = APIRouter()
api_router.include_router(health_router, tags=["system"])
api_router.include_router(auth_router)
api_router.include_router(zones_router)
api_router.include_router(pois_router)
api_router.include_router(translations_router)
api_router.include_router(audios_router)
api_router.include_router(tours_router)
api_router.include_router(devices_router)
api_router.include_router(logs_router)
api_router.include_router(uploads_router)
api_router.include_router(realtime_router)
