import uuid
from datetime import datetime, timezone
from typing import Dict, Any

from fastapi import APIRouter, Query, WebSocket, WebSocketDisconnect, status
from sqlalchemy import select

from app.core.security import decode_access_token
from app.db.session import AsyncSessionLocal
from app.models.entities import Admin, DeviceSession, Poi
from app.ws.manager import OnlineConnection, ws_manager

ws_router = APIRouter(prefix="/ws", tags=["websockets"])


async def _refresh_poi_cache() -> None:
    async with AsyncSessionLocal() as db:
        rows = (
            await db.execute(
                select(Poi.id, Poi.name, Poi.latitude, Poi.longitude).where(Poi.is_active.is_(True))
            )
        ).all()
        ws_manager.update_poi_cache(
            {
                r.id: {"id": r.id, "name": r.name, "latitude": r.latitude, "longitude": r.longitude}
                for r in rows
            }
        )


@ws_router.websocket("/tourist")
async def tourist_websocket(
    websocket: WebSocket,
    device_id: str = Query(..., min_length=3, max_length=128),
    lang: str = Query("vi"),
):
    await websocket.accept()
    await _refresh_poi_cache()

    is_vip = False
    async with AsyncSessionLocal() as db:
        session = await db.scalar(select(DeviceSession).where(DeviceSession.device_id == device_id.strip()))
        if session:
            is_vip = session.is_vip

    conn_id = uuid.uuid4().hex
    now_iso = datetime.now(timezone.utc).isoformat()
    ip_addr = websocket.client.host if websocket.client else "unknown"
    user_agent = websocket.headers.get("user-agent", "")[:250]

    conn = OnlineConnection(
        conn_id=conn_id,
        websocket=websocket,
        device_id=device_id.strip(),
        ip_address=ip_addr,
        user_agent=user_agent,
        language_code=lang.split("-")[0].lower(),
        connected_at=now_iso,
        last_seen_at=now_iso,
        is_vip=is_vip,
    )
    ws_manager.tourist_connections[conn_id] = conn

    await websocket.send_json(
        {
            "type": "connected",
            "device_id": conn.device_id,
            "heatmap": ws_manager.build_heatmap_payload(),
        }
    )
    await ws_manager.broadcast_heatmap_all()

    try:
        while True:
            message: Dict[str, Any] = await websocket.receive_json()
            msg_type = message.get("type")
            conn.last_seen_at = datetime.now(timezone.utc).isoformat()

            if msg_type == "ping":
                await websocket.send_json({"type": "pong"})
            elif msg_type == "location_update":
                lat = message.get("latitude")
                lng = message.get("longitude")
                poi_id = message.get("current_poi_id")
                new_lang = message.get("language_code")

                if isinstance(lat, (int, float)) and isinstance(lng, (int, float)):
                    conn.latitude = float(lat)
                    conn.longitude = float(lng)

                if new_lang and isinstance(new_lang, str):
                    conn.language_code = new_lang.split("-")[0].lower()

                if poi_id and isinstance(poi_id, int) and poi_id > 0:
                    if poi_id not in ws_manager.poi_cache:
                        await _refresh_poi_cache()
                    p_info = ws_manager.poi_cache.get(poi_id)
                    conn.current_poi_id = poi_id
                    conn.current_poi_name = p_info["name"] if p_info else f"POI #{poi_id}"
                else:
                    conn.current_poi_id = None
                    conn.current_poi_name = None

                await ws_manager.broadcast_heatmap_all()
    except WebSocketDisconnect:
        pass
    except Exception:
        pass
    finally:
        ws_manager.tourist_connections.pop(conn_id, None)
        await ws_manager.broadcast_heatmap_all()


@ws_router.websocket("/admin")
async def admin_websocket(
    websocket: WebSocket,
    token: str = Query(...),
):
    payload = decode_access_token(token)
    if not payload or payload.get("role") != "admin" or not payload.get("sub"):
        await websocket.close(code=status.WS_1008_POLICY_VIOLATION)
        return

    async with AsyncSessionLocal() as db:
        admin = await db.scalar(select(Admin).where(Admin.username == payload["sub"], Admin.is_active.is_(True)))
        if not admin:
            await websocket.close(code=status.WS_1008_POLICY_VIOLATION)
            return

    await websocket.accept()
    await _refresh_poi_cache()

    admin_conn_id = uuid.uuid4().hex
    ws_manager.admin_connections[admin_conn_id] = websocket

    heatmap = ws_manager.build_heatmap_payload()
    await websocket.send_json(
        {
            "type": "initial_state",
            "online_count": heatmap["online_devices_count"],
            "devices": ws_manager.get_online_devices(),
            "heatmap": heatmap,
        }
    )

    try:
        while True:
            msg = await websocket.receive_json()
            if msg.get("type") == "ping":
                await websocket.send_json({"type": "pong"})
            elif msg.get("type") == "refresh":
                hm = ws_manager.build_heatmap_payload()
                await websocket.send_json(
                    {
                        "type": "live_sync",
                        "online_count": hm["online_devices_count"],
                        "devices": ws_manager.get_online_devices(),
                        "heatmap": hm,
                    }
                )
    except WebSocketDisconnect:
        pass
    except Exception:
        pass
    finally:
        ws_manager.admin_connections.pop(admin_conn_id, None)
