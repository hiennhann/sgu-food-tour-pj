# Nhật ký Làm việc của Agent (Work History) — Vĩnh Khánh Food Tour v2.0

> **Quy tắc vận hành:** File này lưu vết toàn bộ quá trình tái cấu trúc dự án qua từng giai đoạn. Luôn **ghi nối tiếp (append)** vào cuối file sau mỗi giai đoạn, tuyệt đối không ghi đè nội dung cũ.

---

## [2026-11-28] Bước 0 — Quy hoạch Nhánh Git & Chuẩn bị Workspace (`legacy-v1` & `develop`)

- **Nhánh tác động:** `legacy-v1` (tạo từ `c5a5d4e`), `develop` (tách mới từ `main` - `c669900`), xóa nhánh thừa `mani`.
- **Phạm vi công việc đã thực hiện:**
  1. Trích xuất và sao lưu an toàn 101 tệp tài nguyên gốc (bộ ảnh món ăn/quán ăn từ thư mục `Resources/Images`, ảnh POI từ `wwwroot/images` và tài liệu PRD) ra vùng tạm để phục vụ nạp dữ liệu Seed ở Giai đoạn 2.
  2. Tạo nhánh `legacy-v1` tại commit `c5a5d4e` nhằm bảo toàn nguyên vẹn mã nguồn C# (.NET MAUI + ASP.NET Core CMS) phiên bản cũ.
  3. Xóa nhánh local gõ nhầm `mani` và dọn dẹp các thư mục thử nghiệm dở dang chưa commit (`VinhKhanhTour.MAUI_Backup/`, `VinhKhanhTour.Web/`).
  4. Khởi tạo nhánh gốc trung gian `develop` tách sạch từ `main`.
  5. Khởi tạo file `history.md` tại thư mục gốc dự án.
- **File thêm/sửa trên `develop`:**
  - Thêm mới: `history.md`
- **Kết quả kiểm tra & Trạng thái bàn giao:**
  - Workspace trên nhánh `develop` gọn sạch, chỉ chứa `README.md` và `history.md`.
  - Đã dừng lại trước bước commit/push để chờ người dùng kiểm tra và phê duyệt.

---

## [2026-11-28] Giai đoạn 1 — Khởi tạo Monorepo, Docker Compose (4 Services) & Khung Alembic (`feat/setup-docker-monorepo`)

- **Nhánh thực hiện:** `feat/setup-docker-monorepo` (tách từ `develop` - `a4d300a`).
- **Phạm vi công việc đã thực hiện:**
  1. Thiết lập cấu hình gốc của Monorepo: `.gitignore`, `.env.example`, `.env` (gitignored), `docker-compose.yml` và cập nhật `README.md` kèm sổ tay lệnh Docker & Alembic Migration.
  2. Cấu hình đồng bộ **4 containers** trong `docker-compose.yml`:
     - `vkt_db` (`postgres:17-alpine`, cổng host `5433:5432`, healthcheck tự động, persistent volume `vkt_pgdata`).
     - `vkt_adminer` (`adminer:latest`, cổng `8080:8080` để quản lý bảng trực quan trên trình duyệt).
     - `vkt_backend` (`python:3.12-slim`, cổng `8000:8000`, FastAPI + SQLAlchemy 2.0 Async + `asyncpg`).
     - `vkt_frontend` (`node:22-alpine`, cổng `5173:5173`, React 19 + TypeScript + Vite 6 + Tailwind CSS v4).
  3. Khởi tạo khung **Alembic Migration bất đồng bộ** (`backend/alembic.ini`, `backend/alembic/env.py`, `backend/app/db/base.py` có quy ước đặt tên khóa/ràng buộc chuẩn PostgreSQL), tuyệt đối không dùng `create_all()`.
  4. Tạo endpoint kiểm tra hạ tầng `GET /api/v1/health` truy vấn trực tiếp PostgreSQL và màn hình kiểm tra trạng thái kết nối ban đầu bên Frontend.
- **Các file chính đã thêm/cập nhật:**
  - Hạ tầng gốc: `docker-compose.yml`, `.env.example`, `.gitignore`, `README.md`
  - Backend: `backend/Dockerfile`, `backend/requirements.txt`, `backend/alembic.ini`, `backend/alembic/env.py`, `backend/app/core/config.py`, `backend/app/db/base.py`, `backend/app/db/session.py`, `backend/app/api/v1/health.py`, `backend/app/main.py`
  - Frontend: `frontend/Dockerfile`, `frontend/package.json`, `frontend/vite.config.ts`, `frontend/tsconfig*.json`, `frontend/src/index.css`, `frontend/src/vite-env.d.ts`, `frontend/src/App.tsx`, `frontend/src/main.tsx`
- **Kết quả kiểm tra nghiệm thu:**
  - `docker compose up -d --build`: Cả 4 containers (`vkt_db`, `vkt_adminer`, `vkt_backend`, `vkt_frontend`) đều lên trạng thái `Up` / `healthy`.
  - `GET /api/v1/health`: Trả về `{"status": "healthy", "database": {"connected": true, "name": "vinhkhanh_tour_v2", "engine": "PostgreSQL 17.12..."}}`.
  - `docker compose exec backend alembic current`: Kết nối PostgreSQL thành công (`Context impl PostgresqlImpl`).
  - `docker compose exec frontend npm run build`: Biên dịch `tsc -b && vite build` thành công không lỗi.
- **Trạng thái bàn giao:**
  - Chưa thực hiện `git commit` hay `git push` theo đúng quy tắc. Chờ người dùng kiểm tra trực tiếp và phê duyệt.
