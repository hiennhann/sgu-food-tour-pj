from fastapi import APIRouter, Depends

from app.api.deps import get_current_admin
from app.models.entities import Admin
from app.ws.manager import ws_manager
from app.ws.routes import _refresh_poi_cache

router = APIRouter(prefix="/realtime", tags=["realtime"])


@router.get("/heatmap")
async def get_current_heatmap():
    if not ws_manager.poi_cache:
        await _refresh_poi_cache()
    return ws_manager.build_heatmap_payload()


@router.get("/devices")
async def get_online_devices(_: Admin = Depends(get_current_admin)):
    if not ws_manager.poi_cache:
        await _refresh_poi_cache()
    devices = ws_manager.get_online_devices()
    return {
        "online_count": len(devices),
        "devices": devices,
    }
