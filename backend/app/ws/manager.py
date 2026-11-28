from dataclasses import dataclass
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional

from fastapi import WebSocket


@dataclass
class OnlineConnection:
    conn_id: str
    websocket: WebSocket
    device_id: str
    ip_address: str
    user_agent: str
    language_code: str
    connected_at: str
    last_seen_at: str
    zone_id: Optional[int] = None
    zone_slug: Optional[str] = None
    zone_name: Optional[str] = None
    province: Optional[str] = None
    latitude: Optional[float] = None
    longitude: Optional[float] = None
    current_poi_id: Optional[int] = None
    current_poi_name: Optional[str] = None
    is_vip: bool = False


class RealtimeConnectionManager:
    def __init__(self) -> None:
        self.tourist_connections: Dict[str, OnlineConnection] = {}
        self.admin_connections: Dict[str, WebSocket] = {}
        self.poi_cache: Dict[int, Dict[str, Any]] = {}
        self.zone_cache: Dict[int, Dict[str, Any]] = {}
        self.zone_slug_map: Dict[str, int] = {}

    def update_caches(
        self,
        pois_info: Dict[int, Dict[str, Any]],
        zones_info: Dict[int, Dict[str, Any]],
    ) -> None:
        self.poi_cache = pois_info
        self.zone_cache = zones_info
        self.zone_slug_map = {
            str(z["slug"]).lower(): zid for zid, z in zones_info.items() if z.get("slug")
        }

    def update_poi_cache(self, pois_info: Dict[int, Dict[str, Any]]) -> None:
        self.poi_cache = pois_info

    def get_online_devices(self) -> List[Dict[str, Any]]:
        """Gộp theo từng device_id duy nhất (ưu tiên phiên cập nhật mới nhất)."""
        by_device: Dict[str, OnlineConnection] = {}
        for conn in self.tourist_connections.values():
            prev = by_device.get(conn.device_id)
            if prev is None or conn.last_seen_at >= prev.last_seen_at:
                by_device[conn.device_id] = conn

        devices = [
            {
                "device_id": c.device_id,
                "ip_address": c.ip_address,
                "user_agent": c.user_agent,
                "language_code": c.language_code,
                "connected_at": c.connected_at,
                "last_seen_at": c.last_seen_at,
                "zone_id": c.zone_id,
                "zone_slug": c.zone_slug,
                "zone_name": c.zone_name,
                "province": c.province,
                "latitude": c.latitude,
                "longitude": c.longitude,
                "current_poi_id": c.current_poi_id,
                "current_poi_name": c.current_poi_name,
                "is_vip": c.is_vip,
            }
            for c in by_device.values()
        ]
        devices.sort(key=lambda d: d["last_seen_at"], reverse=True)
        return devices

    def get_online_count_by_zone(self) -> Dict[int, int]:
        counts: Dict[int, int] = {}
        for dev in self.get_online_devices():
            zid = dev.get("zone_id")
            if isinstance(zid, int):
                counts[zid] = counts.get(zid, 0) + 1
        return counts

    def build_heatmap_payload(self) -> Dict[str, Any]:
        devices = self.get_online_devices()
        poi_counts: Dict[int, int] = {}
        zone_counts: Dict[int, int] = {}
        gps_points: List[Dict[str, Any]] = []

        for dev in devices:
            zid = dev.get("zone_id")
            if isinstance(zid, int):
                zone_counts[zid] = zone_counts.get(zid, 0) + 1

            pid = dev["current_poi_id"]
            if pid and pid > 0:
                poi_counts[pid] = poi_counts.get(pid, 0) + 1

            if dev["latitude"] is not None and dev["longitude"] is not None:
                gps_points.append(
                    {
                        "latitude": float(dev["latitude"]),
                        "longitude": float(dev["longitude"]),
                        "weight": 1.0,
                        "zone_id": zid,
                    }
                )
            elif pid and pid in self.poi_cache:
                p_info = self.poi_cache[pid]
                gps_points.append(
                    {
                        "latitude": float(p_info["latitude"]),
                        "longitude": float(p_info["longitude"]),
                        "weight": 1.0,
                        "zone_id": p_info.get("zone_id"),
                    }
                )

        poi_crowds: List[Dict[str, Any]] = []
        for pid, count in poi_counts.items():
            p_info = self.poi_cache.get(pid)
            if p_info:
                poi_crowds.append(
                    {
                        "poi_id": pid,
                        "zone_id": p_info.get("zone_id"),
                        "poi_name": p_info["name"],
                        "latitude": p_info["latitude"],
                        "longitude": p_info["longitude"],
                        "visitor_count": count,
                    }
                )
        poi_crowds.sort(key=lambda x: x["visitor_count"], reverse=True)

        zone_crowds: List[Dict[str, Any]] = []
        for zid, z_info in self.zone_cache.items():
            zone_crowds.append(
                {
                    "zone_id": zid,
                    "slug": z_info["slug"],
                    "name_vi": z_info["name_vi"],
                    "province": z_info["province"],
                    "center_lat": z_info["center_lat"],
                    "center_lng": z_info["center_lng"],
                    "online_count": zone_counts.get(zid, 0),
                }
            )

        return {
            "online_devices_count": len(devices),
            "poi_crowds": poi_crowds,
            "zone_crowds": zone_crowds,
            "gps_points": gps_points,
            "updated_at": datetime.now(timezone.utc).isoformat(),
        }

    async def _safe_send(self, ws: WebSocket, payload: Dict[str, Any]) -> bool:
        try:
            await ws.send_json(payload)
            return True
        except Exception:
            return False

    async def broadcast_to_admins(self, payload: Dict[str, Any]) -> None:
        stale_ids: List[str] = []
        for aid, ws in list(self.admin_connections.items()):
            if not await self._safe_send(ws, payload):
                stale_ids.append(aid)
        for aid in stale_ids:
            self.admin_connections.pop(aid, None)

    async def broadcast_heatmap_all(self) -> None:
        heatmap = self.build_heatmap_payload()
        msg = {"type": "heatmap_update", "heatmap": heatmap}

        stale_tourists: List[str] = []
        for cid, conn in list(self.tourist_connections.items()):
            if not await self._safe_send(conn.websocket, msg):
                stale_tourists.append(cid)
        for cid in stale_tourists:
            self.tourist_connections.pop(cid, None)

        await self.broadcast_to_admins(
            {
                "type": "live_sync",
                "online_count": heatmap["online_devices_count"],
                "devices": self.get_online_devices(),
                "heatmap": heatmap,
            }
        )

    async def notify_device_vip_changed(self, device_id: str, status_payload: Dict[str, Any]) -> None:
        is_vip = bool(status_payload.get("is_vip", False))
        for conn in list(self.tourist_connections.values()):
            if conn.device_id == device_id:
                conn.is_vip = is_vip
                await self._safe_send(
                    conn.websocket,
                    {
                        "type": "vip_status_changed",
                        "data": status_payload,
                    },
                )

        heatmap = self.build_heatmap_payload()
        await self.broadcast_to_admins(
            {
                "type": "live_sync",
                "online_count": heatmap["online_devices_count"],
                "devices": self.get_online_devices(),
                "heatmap": heatmap,
            }
        )


ws_manager = RealtimeConnectionManager()
