from datetime import datetime, timedelta, timezone
from typing import List
from urllib.parse import quote

from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_current_admin
from app.core.config import settings
from app.core.security import create_access_token
from app.db.session import get_db
from app.models.entities import Admin, DeviceSession, UsageLog, VipVoucher
from app.schemas.dto import (
    ApproveDeviceRequest,
    DeviceAccessStatusOut,
    DeviceCheckRequest,
    DeviceSessionAdminOut,
    PaywallInfoOut,
    RedeemVoucherRequest,
    VipVoucherCreate,
    VipVoucherOut,
)
from app.ws.manager import ws_manager

router = APIRouter(prefix="/devices", tags=["devices"])

TRIAL_DURATION_HOURS = 24


def _build_device_status(session: DeviceSession) -> DeviceAccessStatusOut:
    now = datetime.now(timezone.utc)
    if session.is_vip:
        access_status = "VIP"
        seconds_remaining = -1
        can_play_audio = True
        can_access_premium_tours = True
    elif now < session.trial_expires_at:
        access_status = "TRIAL"
        seconds_remaining = max(0, int((session.trial_expires_at - now).total_seconds()))
        can_play_audio = True
        can_access_premium_tours = False
    else:
        access_status = "EXPIRED"
        seconds_remaining = 0
        can_play_audio = False
        can_access_premium_tours = False

    device_token = create_access_token(
        subject=session.device_id,
        role="device",
        expires_delta=timedelta(days=30),
        extra_claims={"status": access_status, "is_vip": session.is_vip},
    )

    return DeviceAccessStatusOut(
        device_id=session.device_id,
        status=access_status,
        is_vip=session.is_vip,
        trial_expires_at=session.trial_expires_at,
        seconds_remaining=seconds_remaining,
        can_play_audio=can_play_audio,
        can_access_premium_tours=can_access_premium_tours,
        device_token=device_token,
    )


@router.post("/session", response_model=DeviceAccessStatusOut)
async def check_or_init_device_session(
    payload: DeviceCheckRequest,
    db: AsyncSession = Depends(get_db),
):
    device_id = payload.device_id.strip()
    result = await db.execute(select(DeviceSession).where(DeviceSession.device_id == device_id))
    session = result.scalar_one_or_none()

    if not session:
        now = datetime.now(timezone.utc)
        session = DeviceSession(
            device_id=device_id,
            first_seen_at=now,
            trial_expires_at=now + timedelta(hours=TRIAL_DURATION_HOURS),
            is_vip=False,
        )
        db.add(session)
        await db.commit()
        await db.refresh(session)

    return _build_device_status(session)


@router.post("/redeem-voucher", response_model=DeviceAccessStatusOut)
async def redeem_vip_voucher(
    payload: RedeemVoucherRequest,
    request: Request,
    db: AsyncSession = Depends(get_db),
):
    code = payload.code.strip().upper()
    v_res = await db.execute(select(VipVoucher).where(VipVoucher.code == code))
    voucher = v_res.scalar_one_or_none()

    if not voucher or not voucher.is_active or voucher.used_count >= voucher.max_uses:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Mã QR / Voucher VIP không hợp lệ hoặc đã hết lượt sử dụng.",
        )

    device_id = payload.device_id.strip()
    s_res = await db.execute(select(DeviceSession).where(DeviceSession.device_id == device_id))
    session = s_res.scalar_one_or_none()

    now = datetime.now(timezone.utc)
    if not session:
        session = DeviceSession(
            device_id=device_id,
            first_seen_at=now,
            trial_expires_at=now + timedelta(hours=TRIAL_DURATION_HOURS),
        )
        db.add(session)

    if not session.is_vip:
        voucher.used_count += 1
        session.is_vip = True
        session.vip_unlocked_at = now
        session.unlock_method = "QR_VOUCHER"
        session.payment_note = f"Kích hoạt qua Voucher {code}"

        db.add(
            UsageLog(
                device_id=device_id,
                ip_address=request.client.host if request.client else "",
                user_agent=request.headers.get("user-agent", "")[:500],
                action_type="UNLOCK_VIP",
                details=f"Mở khóa VIP qua mã {code}",
            )
        )

    await db.commit()
    await db.refresh(session)
    status_out = _build_device_status(session)
    await ws_manager.notify_device_vip_changed(device_id, status_out.model_dump(mode="json"))
    return status_out


@router.get("/{device_id}/paywall-info", response_model=PaywallInfoOut)
async def get_device_paywall_info(
    device_id: str,
    db: AsyncSession = Depends(get_db),
):
    clean_id = device_id.strip()
    result = await db.execute(select(DeviceSession).where(DeviceSession.device_id == clean_id))
    session = result.scalar_one_or_none()
    if not session:
        now = datetime.now(timezone.utc)
        session = DeviceSession(
            device_id=clean_id,
            first_seen_at=now,
            trial_expires_at=now + timedelta(hours=TRIAL_DURATION_HOURS),
            is_vip=False,
        )
        db.add(session)
        await db.commit()
        await db.refresh(session)

    short_tag = clean_id[-8:].upper() if len(clean_id) >= 8 else clean_id.upper()
    transfer_content = f"VKT {short_tag}"
    vietqr_url = (
        f"https://img.vietqr.io/image/{settings.VIETQR_BANK_BIN}-{settings.VIETQR_ACCOUNT_NO}-compact2.png"
        f"?amount={settings.VIP_PRICE_VND}"
        f"&addInfo={quote(transfer_content)}"
        f"&accountName={quote(settings.VIETQR_ACCOUNT_NAME)}"
    )

    return PaywallInfoOut(
        device_id=clean_id,
        bank_bin=settings.VIETQR_BANK_BIN,
        account_no=settings.VIETQR_ACCOUNT_NO,
        account_name=settings.VIETQR_ACCOUNT_NAME,
        amount_vnd=settings.VIP_PRICE_VND,
        transfer_content=transfer_content,
        vietqr_image_url=vietqr_url,
        access=_build_device_status(session),
    )


@router.get("", response_model=List[DeviceSessionAdminOut])
async def list_device_sessions(
    db: AsyncSession = Depends(get_db),
    _: Admin = Depends(get_current_admin),
):
    result = await db.execute(select(DeviceSession).order_by(DeviceSession.updated_at.desc()))
    return result.scalars().all()


@router.post("/{device_id}/approve", response_model=DeviceSessionAdminOut)
async def approve_device_vip(
    device_id: str,
    payload: ApproveDeviceRequest = ApproveDeviceRequest(),
    db: AsyncSession = Depends(get_db),
    _: Admin = Depends(get_current_admin),
):
    result = await db.execute(select(DeviceSession).where(DeviceSession.device_id == device_id))
    session = result.scalar_one_or_none()
    if not session:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Không tìm thấy thiết bị này.")

    now = datetime.now(timezone.utc)
    session.is_vip = True
    session.vip_unlocked_at = now
    session.unlock_method = "ADMIN_APPROVE"
    session.payment_note = payload.payment_note
    await db.commit()
    await db.refresh(session)

    status_out = _build_device_status(session)
    await ws_manager.notify_device_vip_changed(device_id, status_out.model_dump(mode="json"))
    return session


@router.post("/{device_id}/revoke", response_model=DeviceSessionAdminOut)
async def revoke_device_vip(
    device_id: str,
    db: AsyncSession = Depends(get_db),
    _: Admin = Depends(get_current_admin),
):
    result = await db.execute(select(DeviceSession).where(DeviceSession.device_id == device_id))
    session = result.scalar_one_or_none()
    if not session:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Không tìm thấy thiết bị này.")

    session.is_vip = False
    session.payment_note = f"Đã thu hồi quyền VIP lúc {datetime.now(timezone.utc):%Y-%m-%d %H:%M} UTC"
    await db.commit()
    await db.refresh(session)

    status_out = _build_device_status(session)
    await ws_manager.notify_device_vip_changed(device_id, status_out.model_dump(mode="json"))
    return session


@router.get("/vouchers", response_model=List[VipVoucherOut])
async def list_vouchers(
    db: AsyncSession = Depends(get_db),
    _: Admin = Depends(get_current_admin),
):
    result = await db.execute(select(VipVoucher).order_by(VipVoucher.id.desc()))
    return result.scalars().all()


@router.post("/vouchers", response_model=VipVoucherOut, status_code=status.HTTP_201_CREATED)
async def create_voucher(
    payload: VipVoucherCreate,
    db: AsyncSession = Depends(get_db),
    _: Admin = Depends(get_current_admin),
):
    code = payload.code.strip().upper()
    existing = await db.execute(select(VipVoucher).where(VipVoucher.code == code))
    if existing.scalar_one_or_none():
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Mã Voucher này đã tồn tại.")

    voucher = VipVoucher(code=code, max_uses=payload.max_uses, note=payload.note)
    db.add(voucher)
    await db.commit()
    await db.refresh(voucher)
    return voucher


@router.delete("/vouchers/{voucher_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_voucher(
    voucher_id: int,
    db: AsyncSession = Depends(get_db),
    _: Admin = Depends(get_current_admin),
):
    voucher = await db.get(VipVoucher, voucher_id)
    if not voucher:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Không tìm thấy mã Voucher.")
    await db.delete(voucher)
    await db.commit()
    return None
