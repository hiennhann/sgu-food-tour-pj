import uuid
from datetime import datetime, timezone
from typing import Any, Dict, Optional

from fastapi import APIRouter, Query, WebSocket, WebSocketDisconnect, status
from sqlalchemy import select

from app.core.security import decode_access_token
from app.db.session import AsyncSessionLocal
from app.models.entities import Admin, DeviceSession, Poi, Zone
from app.ws.manager import OnlineConnection, ws_manager

ws_router = APIRouter(prefix="/ws", tags=["websockets"])


async def _refresh_poi_cache() -> None:
    async with AsyncSessionLocal() as db:
        zone_rows = (
            await db.execute(
                select(
                    Zone.id,
                    Zone.slug,
                    Zone.name_vi,
                    Zone.province,
                    Zone.center_lat,
                    Zone.center_lng,
                ).where(Zone.is_active.is_(True))
            )
        ).all()
        zones_info = {
            z.id: {
                "id": z.id,
                "slug": z.slug,
                "name_vi": z.name_vi,
                "province": z.province,
                "center_lat": z.center_lat,
                "center_lng": z.center_lng,
            }
            for z in zone_rows
        }

        poi_rows = (
            await db.execute(
                select(Poi.id, Poi.zone_id, Poi.name, Poi.latitude, Poi.longitude).where(
                    Poi.is_active.is_(True)
                )
            )
        ).all()
        pois_info = {
            r.id: {
                "id": r.id,
                "zone_id": r.zone_id,
                "name": r.name,
                "latitude": r.latitude,
                "longitude": r.longitude,
            }
            for r in poi_rows
        }
        ws_manager.update_caches(pois_info, zones_info)


def _apply_zone_metadata(conn: OnlineConnection, zone_id: Optional[int]) -> None:
    if zone_id and zone_id in ws_manager.zone_cache:
        z = ws_manager.zone_cache[zone_id]
        conn.zone_id = zone_id
        conn.zone_slug = z["slug"]
        conn.zone_name = z["name_vi"]
        conn.province = z["province"]


@ws_router.websocket("/tourist")
async def tourist_websocket(
    websocket: WebSocket,
    device_id: str = Query(..., min_length=3, max_length=128),
    lang: str = Query("vi"),
    zone_slug: Optional[str] = Query(None),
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

    init_zone_id: Optional[int] = None
    if zone_slug:
        init_zone_id = ws_manager.zone_slug_map.get(zone_slug.strip().lower())
    if not init_zone_id and ws_manager.zone_cache:
        init_zone_id = next(iter(ws_manager.zone_cache.keys()))
    _apply_zone_metadata(conn, init_zone_id)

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
                msg_zone_slug = message.get("zone_slug")
                msg_zone_id = message.get("zone_id")

                if isinstance(lat, (int, float)) and isinstance(lng, (int, float)):
                    conn.latitude = float(lat)
                    conn.longitude = float(lng)

                if new_lang and isinstance(new_lang, str):
                    conn.language_code = new_lang.split("-")[0].lower()

                if isinstance(msg_zone_id, int) and msg_zone_id in ws_manager.zone_cache:
                    _apply_zone_metadata(conn, msg_zone_id)
                elif isinstance(msg_zone_slug, str) and msg_zone_slug.strip():
                    zid = ws_manager.zone_slug_map.get(msg_zone_slug.strip().lower())
                    if zid:
                        _apply_zone_metadata(conn, zid)

                if poi_id and isinstance(poi_id, int) and poi_id > 0:
                    if poi_id not in ws_manager.poi_cache:
                        await _refresh_poi_cache()
                    p_info = ws_manager.poi_cache.get(poi_id)
                    conn.current_poi_id = poi_id
                    conn.current_poi_name = p_info["name"] if p_info else f"POI #{poi_id}"
                    if p_info and p_info.get("zone_id"):
                        _apply_zone_metadata(conn, p_info["zone_id"])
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
                await _refresh_poi_cache()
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
