from typing import List
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    PROJECT_NAME: str = "Vĩnh Khánh Food Tour API"
    VERSION: str = "2.0.0"
    API_V1_STR: str = "/api/v1"

    DATABASE_URL: str = "postgresql+asyncpg://postgres:postgres@db:5432/vinhkhanh_tour_v2"

    JWT_SECRET_KEY: str = "vinhkhanh-food-tour-secret-key-change-in-prod-2026"
    JWT_ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 1440

    CORS_ORIGINS: str = "http://localhost:5173,http://127.0.0.1:5173"

    VIETQR_BANK_BIN: str = "970418"
    VIETQR_ACCOUNT_NO: str = "1890609952"
    VIETQR_ACCOUNT_NAME: str = "VINH KHANH FOOD TOUR"
    VIP_PRICE_VND: int = 49000

    @property
    def cors_origin_list(self) -> List[str]:
        return [origin.strip() for origin in self.CORS_ORIGINS.split(",") if origin.strip()]

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )


settings = Settings()
