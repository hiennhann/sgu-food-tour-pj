# VNGUIDE (v2.0) — Nền Tảng Thuyết Minh Du Lịch Tự Động Đa Khu Vực Qua Radar GPS & QR

**VNGUIDE** là nền tảng **WebApp Quét QR Dùng Ngay (Zero-Login, Zero-Install)** kết hợp **Hệ thống Quản trị & Giám sát Thời gian thực Đa Khu vực Toàn quốc (Multi-Zone Admin Console)**. Khởi điểm từ khu phố ẩm thực đêm Vĩnh Khánh (Quận 4, TP.HCM), kiến trúc v2.0 hỗ trợ mở rộng không giới hạn ra hàng chục/hàng trăm khu phố, di tích và điểm du lịch trên khắp 63 tỉnh thành Việt Nam.

---

## 1. Kiến trúc Tổng thể & Công nghệ

```mermaid
flowchart LR
    subgraph Client["Trình duyệt (React 19 + TypeScript + Tailwind v4)"]
        Tourist["WebApp Du khách (/)\nMapLibre Radar • Auto TTS • 5 Ngôn ngữ"]
        Admin["Admin Console (/admin)\nMulti-Zone Map • AI Studio • Báo cáo & QR"]
    end

    subgraph Backend["FastAPI Async Server (:8000)"]
        API["REST API v1 + JWT Auth"]
        WS["WebSocket Hub\n(/ws/tourist & /ws/admin)"]
        AI["AI Pipeline\nedge-tts (.mp3) + deep-translator"]
    end

    subgraph Data["Lưu trữ & Quản trị CSDL"]
        PG[("PostgreSQL 17 (:5433)\nSQLAlchemy 2.0 + Alembic")]
        ADM["Adminer Web UI (:8080)"]
    end

    Tourist <-->|"HTTP & WebSocket Live"| API
    Tourist <--> WS
    Admin <-->|"JWT & WebSocket Live"| API
    Admin <--> WS
    API --> AI
    API <--> PG
    ADM --> PG
```

| Tầng hệ thống | Công nghệ chính |
| :--- | :--- |
| **Frontend** | React 19, TypeScript, Vite 6, Tailwind CSS v4, MapLibre GL JS (Vector Map & Heatmap), TanStack Query v5, Zustand, Recharts, `qrcode.react` |
| **Backend** | Python 3.12, FastAPI, SQLAlchemy 2.0 (`AsyncSession` + `asyncpg`), Native WebSockets, JWT (`python-jose` + `bcrypt`), Pillow (`.webp` nén tự động) |
| **AI & Đa ngôn ngữ** | `edge-tts` (Giọng đọc AI Neural tự nhiên `.mp3` cho `VI`, `EN`, `KO`, `ZH`, `JA`), `deep-translator` (Dịch tự động kịch bản 1-chạm) |
| **Cơ sở dữ liệu** | PostgreSQL 17 Alpine + **Alembic Migration** *(quản lý phiên bản schema chặt chẽ, tuyệt đối không dùng `create_all()`)* |
| **Hạ tầng DevOps** | Docker & Docker Compose đồng bộ **4 containers** (`vkt_db`, `vkt_adminer`, `vkt_backend`, `vkt_frontend`) |

---

## 2. Khởi chạy Toàn hệ thống bằng 1 Lệnh Docker

### Yêu cầu
- Đã cài đặt **Docker Desktop** (Windows / macOS / Linux).

### Các bước chạy

```bash
# Bước 1 (Tuỳ chọn): Tạo file .env từ mẫu nếu muốn tùy chỉnh thông tin tài khoản nhận VietQR / giá VIP
cp .env.example .env

# Bước 2: Dựng và khởi chạy đồng bộ cả 4 containers
docker compose up -d --build
```

> **Tự động hóa hoàn toàn:** Khi `vkt_backend` khởi động, container tự động thực thi tuần tự `alembic upgrade head` (tạo/nâng cấp toàn bộ 10 bảng PostgreSQL) → `python -m app.db.seed` (nạp tài khoản Admin, 4 Khu vực mẫu Bắc – Trung – Nam, các điểm đến đa ngôn ngữ, 2 hành trình và mã Voucher mẫu) → mở cổng API & WebSocket.

### Địa chỉ truy cập & Tài khoản mặc định

| Dịch vụ | Đường dẫn | Thông tin đăng nhập / Ghi chú |
| :--- | :--- | :--- |
| **WebApp Du khách** | http://localhost:5173 | Quét QR vào thẳng Bản đồ Radar (Không cần đăng nhập) |
| **VNGUIDE Admin Console** | http://localhost:5173/admin | Tài khoản: **`admin`** / Mật khẩu: **`admin123`** |
| **Swagger OpenAPI** | http://localhost:8000/docs | Tài liệu và giao diện thử nghiệm trực tiếp REST API v1 |
| **Adminer DB Web UI** | http://localhost:8080 | Hệ thống: `PostgreSQL` • Máy chủ: `db` • User: `postgres` • Pass: `postgres` • DB: `vinhkhanh_tour_v2` |
| **PostgreSQL (Host)** | `localhost:5433` | Ánh xạ cổng `5433` ngoài máy thật để không xung đột PostgreSQL `5432` cài sẵn trên Windows |

- **Mã Voucher kích hoạt VIP mẫu:** `VINHKHANH-VIP-2026` (hoặc truy cập nhanh http://localhost:5173/unlock?code=VINHKHANH-VIP-2026).

---

## 3. Các Luồng Nghiệp Vụ Trọng Tâm

### 3.1. Hệ thống 4 Loại Mã QR Thông Minh (`/admin/qr-studio`)
1. **QR Cổng Khu Vực (`/?zone=<slug>`):** Đặt tại cổng phố đi bộ/khu du lịch (VD: `/?zone=vinh-khanh-q4`, `/?zone=pho-co-hoi-an`). Du khách quét bằng camera mặc định sẽ mở thẳng Bản đồ Radar tại đúng tâm khu vực đó.
2. **QR Tuyến Hành Trình (`/?tour=<id>`):** Mở thẳng Bản đồ Radar kèm vạch dẫn đường màu xanh Cobalt theo thứ tự từng trạm dừng (`01 → 02 → ...`).
3. **QR Đặt Tại Bàn / Bia Di Tích (`/place/<id>?autoplay=1`):** Mở trang chi tiết địa điểm đó và tự động phát ngay lời thuyết minh theo ngôn ngữ máy khách.
4. **QR Thẻ Quà Tặng Voucher VIP (`/unlock?code=<code>`):** Quét mã tự động nâng cấp thiết bị lên **THẺ VIP** vĩnh viễn trên toàn bộ các Khu vực.

### 3.2. Định vị Radar Geofence & Thuyết minh Tự động AI
- Tính khoảng cách thời gian thực bằng công thức **Haversine** (kèm chế độ **Mô phỏng đi bộ** ngay trên giao diện giúp kiểm thử dễ dàng trên máy tính).
- Khi khách bước vào bán kính `radius` của điểm đến (kết hợp ngưỡng chống lặp `hysteresis +10m`, xét `priority` và `cooldown`), WebApp tự gọi `/api/v1/audios/ensure/{poi_id}` phát tệp `.mp3` giọng đọc AI Neural (`edge-tts`) đã lưu đệm trên máy chủ.
- **Quốc tế hóa 100% (`VI`, `EN`, `KO`, `ZH`, `JA`):** Chuyển đổi toàn diện từ nhãn giao diện, đơn vị khoảng cách, danh mục món đến văn bản và giọng đọc thuyết minh.

### 3.3. Dùng thử 24h (`TRIAL`) & Mở khóa `VIP` Tức thời qua WebSocket
- **24h đầu (`TRIAL`):** Miễn phí nghe thuyết minh các điểm lẻ và đi theo Hành trình Tiêu chuẩn.
- **Hết 24h (`EXPIRED`) hoặc chọn Hành trình VIP (`is_premium = true`):** Hiển thị bảng nâng cấp VIP gồm **mã chuyển khoản VietQR động** (`VKT <8 ký tự cuối Device ID>`) và ô nhập **Voucher**.
- Ngay khi Admin bấm **"Duyệt VIP"** trên `/admin` hoặc `/admin/devices`, tín hiệu `vip_status_changed` truyền qua WebSocket tự động đóng bảng khóa và mở quyền VIP ngay trên màn hình điện thoại khách mà không cần tải lại trang.

### 3.4. Quản trị Đa Khu Vực & Báo cáo Đa chiều (`/admin`)
- **Combobox Danh sách Zone có tìm kiếm Tỉnh/Thành:** Quản lý mượt mà dù hệ thống mở rộng lên 50–100 khu tham quan khắp Việt Nam.
- **Giám sát Trực tiếp (`/admin`):** Bản đồ `MapLibre` 2 cấp (**Toàn quốc** ↔ **Cận cảnh từng Zone** hiển thị trọn bộ điểm POI, vòng bán kính Geofence, Heatmap và chấm GPS du khách trực tuyến).
- **Báo cáo & Nhật ký (`/admin/logs`):** Gồm 3 chế độ **Biểu đồ Lượt khách**, **Báo cáo Doanh thu** (ước tính theo đơn giá VIP) và **Nhật ký Chi tiết**; lọc linh hoạt theo chu kỳ **`Ngày` | `Tuần` | `Tháng` | `Năm`** và xuất file `.csv` (UTF-8 BOM) mở trực tiếp trên Excel.

---

## 4. Sổ tay Lệnh Alembic Database Migration

Dự án tuân thủ nghiêm ngặt quy trình **Database Migration bằng Alembic** (mọi lịch sử thay đổi cấu trúc bảng nằm tại `backend/alembic/versions/`):

```bash
# 1. Xem phiên bản schema hiện tại đang áp dụng trên PostgreSQL
docker compose exec backend alembic current

# 2. Xem toàn bộ lịch sử các bản migration
docker compose exec backend alembic history --verbose

# 3. Tự động sinh file migration mới sau khi chỉnh sửa backend/app/models/entities.py
docker compose exec backend alembic revision --autogenerate -m "mo_ta_thay_doi"

# 4. Nâng cấp CSDL lên phiên bản mới nhất
docker compose exec backend alembic upgrade head

# 5. Hoàn tác (rollback) lùi về 1 phiên bản trước đó
docker compose exec backend alembic downgrade -1

# 6. Chạy lại script nạp dữ liệu mẫu an toàn (không ghi đè dữ liệu đã có)
docker compose exec backend python -m app.db.seed
```

---

## 5. Cấu trúc Thư mục Dự án

```text
VinhKhanhTour/
├── docker-compose.yml          # Định nghĩa đồng bộ 4 services: db, adminer, backend, frontend
├── .env.example                # Mẫu cấu hình biến môi trường, cổng dịch vụ & VietQR
├── history.md                  # Nhật ký lưu vết xuyên suốt toàn bộ các giai đoạn phát triển
├── backend/
│   ├── Dockerfile              # Tự động chạy Alembic migrate + Seed + Uvicorn
│   ├── alembic/                # Cấu hình Async Alembic & các phiên bản Migration (0001, 0002...)
│   ├── uploads/                # Lưu trữ ảnh (.webp), ảnh seed mẫu và tệp âm thanh AI (.mp3)
│   └── app/
│       ├── api/v1/             # Các REST Routers: auth, zones, pois, tours, translations, audios, devices, logs, uploads, realtime
│       ├── core/               # Cấu hình hệ thống & bảo mật JWT / Bcrypt
│       ├── db/                 # AsyncEngine, Session & kịch bản Seed đa khu vực
│       ├── models/             # Định nghĩa 10 bảng SQLAlchemy 2.0 (Admin, Zone, Poi, PoiTranslation, AudioTrack, Tour, TourStop, DeviceSession, VipVoucher, UsageLog)
│       ├── schemas/            # Pydantic v2 DTOs kiểm tra dữ liệu đầu vào/đầu ra
│       ├── services/           # Dịch tự động (deep-translator) & Giọng đọc AI (edge-tts)
│       └── ws/                 # WebSocket Connection Manager cho Du khách & Admin
└── frontend/
    ├── Dockerfile              # Node 22 Alpine chạy Vite Dev / Production Build
    └── src/
        ├── api/                # Axios Clients & Interceptor gắn JWT tự động
        ├── components/         # ZoneSelectCombobox, QrWelcomeModal, VipPaywallModal
        ├── hooks/              # useGeofenceRadar, useTouristRealtime, useAdminRealtime
        ├── i18n/               # Từ điển đa ngôn ngữ 100% (VI, EN, KO, ZH, JA)
        ├── layouts/            # TouristLayout & AdminLayout
        ├── pages/
        │   ├── tourist/        # RadarMapPage, DirectoryPage, TrailsPage, PoiDetailPage, QrUnlockPage
        │   └── admin/          # AdminLoginPage, AdminDashboardPage, AdminZonesPage, AdminPoisPage, AdminToursPage, AdminLocalizationPage, AdminDevicesPage, AdminQrStudioPage, AdminLogsPage
        └── stores/             # Zustand Stores (useTouristStore, useAudioStore, useAdminStore)
```

---

## 6. Quy hoạch Nhánh Git

- **`legacy-v1`:** Lưu trữ nguyên vẹn phiên bản mã nguồn C# (.NET MAUI + ASP.NET Core) ban đầu.
- **`develop`:** Nhánh tích hợp chính của kiến trúc mới **VNGUIDE v2.0** qua 6 giai đoạn (`feat/setup-docker-monorepo` → `feat/db-migrations-core-api` → `feat/realtime-and-tts` → `feat/tourist-webapp-ui` → `feat/admin-cms-ui` → `feat/final-polish-docs`).
- **`main`:** Nhánh phát hành ổn định cuối cùng.
