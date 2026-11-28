# Vĩnh Khánh Food Tour (v2.0)

Hệ thống thuyết minh du lịch ẩm thực đường phố Vĩnh Khánh (Quận 4, TP.HCM) — Kiến trúc **WebApp Quét QR Dùng Ngay (Zero-Login, Zero-Install)** kết hợp quản trị thời gian thực.

## Công nghệ sử dụng

- **Backend:** Python 3.12, FastAPI, SQLAlchemy 2.0 (Async), Alembic Migration, WebSockets, `edge-tts`
- **Database:** PostgreSQL 17 + Adminer Web UI
- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS v4, MapLibre GL JS
- **Hạ tầng:** Docker & Docker Compose (4 containers đồng bộ)

## Khởi chạy bằng Docker Compose

```bash
# 1. Tạo file biến môi trường (nếu chưa có)
cp .env.example .env

# 2. Build và khởi chạy toàn bộ 4 containers
docker compose up -d --build
```

### Cổng dịch vụ mặc định

| Dịch vụ | Địa chỉ | Ghi chú |
| :--- | :--- | :--- |
| **Frontend WebApp** | `http://localhost:5173` | Giao diện Du khách (`/`) & Admin (`/admin`) |
| **Backend Swagger API** | `http://localhost:8000/docs` | Tài liệu OpenAPI tương tác |
| **Adminer DB UI** | `http://localhost:8080` | Hệ thống: `PostgreSQL`, Server: `db`, User/Pass: `postgres`, DB: `vinhkhanh_tour_v2` |
| **PostgreSQL (Host)** | `localhost:5433` | Cổng ánh xạ ra máy host (tránh trùng cổng `5432` local) |

## Quản lý Database Migration (Alembic)

Mọi thay đổi cấu trúc bảng đều quản lý qua **Alembic**:

```bash
# Kiểm tra phiên bản migration hiện tại
docker compose exec backend alembic current

# Sinh file migration mới tự động từ Models
docker compose exec backend alembic revision --autogenerate -m "mo_ta_thay_doi"

# Áp dụng migration mới nhất lên PostgreSQL
docker compose exec backend alembic upgrade head

# Hoàn tác 1 bước migration gần nhất
docker compose exec backend alembic downgrade -1
```
