from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import OAuth2PasswordRequestForm
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_current_admin
from app.core.security import create_access_token, verify_password
from app.db.session import get_db
from app.models.entities import Admin
from app.schemas.dto import AdminOut, LoginRequest, TokenResponse

router = APIRouter(prefix="/auth", tags=["auth"])


async def _authenticate_admin(db: AsyncSession, username: str, password: str) -> Admin:
    result = await db.execute(select(Admin).where(Admin.username == username))
    admin = result.scalar_one_or_none()
    if not admin or not verify_password(password, admin.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Tên đăng nhập hoặc mật khẩu không chính xác.",
        )
    if not admin.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Tài khoản quản trị đang bị khóa.",
        )
    return admin


@router.post("/login", response_model=TokenResponse)
async def login_form(
    form_data: OAuth2PasswordRequestForm = Depends(),
    db: AsyncSession = Depends(get_db),
):
    admin = await _authenticate_admin(db, form_data.username, form_data.password)
    token = create_access_token(subject=admin.username, role="admin")
    return TokenResponse(access_token=token, admin=AdminOut.model_validate(admin))


@router.post("/login/json", response_model=TokenResponse)
async def login_json(
    payload: LoginRequest,
    db: AsyncSession = Depends(get_db),
):
    admin = await _authenticate_admin(db, payload.username, payload.password)
    token = create_access_token(subject=admin.username, role="admin")
    return TokenResponse(access_token=token, admin=AdminOut.model_validate(admin))


@router.get("/me", response_model=AdminOut)
async def read_current_admin(current_admin: Admin = Depends(get_current_admin)):
    return current_admin
