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

---

## [2026-11-28] Giai đoạn 2 — Schema Database, Alembic Migration đầu tiên, Seed Data & Core REST API (`feat/db-migrations-core-api`)

- **Nhánh thực hiện:** `feat/db-migrations-core-api` (tách từ `develop` sau khi đã gộp `feat/setup-docker-monorepo`).
- **Phạm vi công việc đã thực hiện:**
  1. Thiết kế đầy đủ **9 bảng chuẩn hóa** bằng SQLAlchemy 2.0 (`backend/app/models/entities.py`):
     - `admins`: Tài khoản quản trị bảo mật bằng `bcrypt`.
     - `pois`: Địa điểm ẩm thực Vĩnh Khánh (tọa độ GPS chuẩn Quận 4, bán kính `radius`, độ ưu tiên `priority`, món đặc trưng, khung giờ, khoảng giá).
     - `poi_translations`: Bản dịch đa ngôn ngữ (`en`, `ko`, `zh`, `ja`) có khóa ngoại `ON DELETE CASCADE` và ràng buộc `UNIQUE(poi_id, language_code)`.
     - `audio_tracks`: Quản lý tệp âm thanh thuyết minh theo từng `(poi_id, language_code)`.
     - `tours` & `tour_stops`: Chuẩn hóa lộ trình nhiều trạm dừng theo thứ tự `stop_order`, có cờ `is_premium` phân biệt Tour cơ bản và Tour VIP đặc biệt.
     - `device_sessions` & `vip_vouchers`: Quản lý phiên dùng thử 24h (`TRIAL` / `EXPIRED` / `VIP`), duyệt thanh toán và mã Voucher QR kích hoạt VIP.
     - `usage_logs`: Ghi nhận hành vi thực khách và tổng hợp thống kê Dashboard.
  2. Sinh tự động và áp dụng bản **Alembic Migration** đầu tiên: `backend/alembic/versions/bde840b5c0d1_0001_initial_schema.py` (`alembic upgrade head`).
  3. Chép 10 ảnh món ăn/quán ăn thực tế vào `backend/uploads/seed/` và viết script `backend/app/db/seed.py` nạp 8 quán tiêu biểu phố Vĩnh Khánh + bản dịch đa ngôn ngữ + 2 lộ trình Tour (1 Cơ bản, 1 VIP) + tài khoản Admin (`admin` / `admin123`) + mã Voucher mẫu (`VINHKHANH-VIP-2026`).
  4. Xây dựng hệ thống xác thực **JWT** (`backend/app/core/security.py`, `backend/app/api/deps.py`) và đầy đủ các router REST API v1:
     - `auth.py`: `/api/v1/auth/login` (OAuth2 form cho Swagger), `/api/v1/auth/login/json`, `/api/v1/auth/me`.
     - `pois.py`: Trả về POI tự động theo ngôn ngữ chọn + tìm kiếm bỏ dấu tiếng Việt, kèm CRUD đầy đủ cho Admin.
     - `translations.py`, `audios.py`, `tours.py`: CRUD đầy đủ có cơ chế upsert an toàn và cập nhật danh sách trạm dừng `tour_stops`.
     - `devices.py`: Kiểm tra/khởi tạo phiên Dùng thử 24h kết hợp phân quyền Tour VIP, đổi mã Voucher QR, Admin duyệt/thu hồi VIP.
     - `logs.py`: Ghi log truy cập và thống kê KPI / Top quán cho Dashboard (`/api/v1/logs/stats`).
     - `uploads.py`: Upload ảnh tự động kiểm tra định dạng, nén và chuyển sang `.webp` bằng `Pillow`; upload file âm thanh an toàn.
- **Kết quả kiểm tra nghiệm thu:**
  - `alembic upgrade head`: Khởi tạo thành công toàn bộ 9 bảng + khóa ngoại + chỉ mục trên PostgreSQL (`vinhkhanh_tour_v2`).
  - `python -m app.db.seed`: Nạp thành công Admin, 8 POI đa ngôn ngữ, 2 Tour và Voucher mẫu.
  - Kiểm thử tự động toàn trình (`ALL_PHASE2_API_CHECKS_PASSED`): Xác thực JWT (401/200), lấy POI đa ngôn ngữ (`vi`, `ko`), tìm kiếm không dấu (`oc oanh`), thêm/sửa/xóa POI, kiểm tra phân quyền `TRIAL` → đổi Voucher lên `VIP` → thu hồi/cấp lại, upload ảnh chuyển `.webp`, và thống kê logs.
- **Trạng thái bàn giao:**
  - Chưa thực hiện `git commit` hay `git push` trên nhánh `feat/db-migrations-core-api`. Chờ người dùng kiểm tra trên Adminer (`:8080`) / Swagger (`:8000/docs`) và phê duyệt.

---

## [2026-11-28] Giai đoạn 3 — WebSocket Realtime Hub, Dịch tự động & Giọng đọc AI (`feat/realtime-and-tts`)

- **Nhánh thực hiện:** `feat/realtime-and-tts` (tách từ `develop` sau khi đã gộp `feat/db-migrations-core-api` - `ec55e76`).
- **Phạm vi công việc đã thực hiện:**
  1. Xây dựng **WebSocket Realtime Hub** (`backend/app/ws/manager.py`, `backend/app/ws/routes.py`) và REST snapshot (`backend/app/api/v1/realtime.py`):
     - Kênh Du khách `/ws/tourist?device_id=...&lang=...`: Theo dõi phiên online, nhận cập nhật tọa độ GPS & quán đang đứng (`location_update`), phát sóng dữ liệu **Heatmap** chuẩn hóa (gồm cả `poi_crowds` đếm mật độ theo quán và `gps_points` tọa độ thực).
     - Kênh Quản trị `/ws/admin?token=<jwt>`: Xác thực JWT ngay khi bắt tay, đồng bộ trực tiếp danh sách thiết bị đang hoạt động (`live_sync`) và Heatmap.
     - Kênh **Mở khóa VIP tức thời (`vip_status_changed`)**: Tích hợp trực tiếp vào `devices.py` để ngay khi Admin bấm Duyệt/Thu hồi hoặc khách quét mã Voucher VIP, tín hiệu được đẩy tức thì xuống trình duyệt điện thoại của khách.
  2. Bổ sung API tạo thông tin thanh toán **VietQR động** (`GET /api/v1/devices/{device_id}/paywall-info`) cấu hình linh hoạt qua `.env`.
  3. Xây dựng dịch vụ **Dịch tự động đa ngôn ngữ** (`backend/app/services/translator_service.py` dùng `deep-translator` chạy bất đồng bộ) cùng 2 API cho Admin: `/api/v1/translations/preview` và `/api/v1/translations/auto-translate`.
  4. Xây dựng dịch vụ **Giọng đọc AI Neural TTS** (`backend/app/services/tts_service.py` dùng `edge-tts`) hỗ trợ giọng đọc tự nhiên cho `vi`, `en`, `ko`, `zh`, `ja`, `fr`:
     - API Admin `/api/v1/audios/generate-tts`: Tạo hàng loạt file `.mp3` đa ngôn ngữ và lưu vào bảng `audio_tracks`.
     - API Du khách `/api/v1/audios/ensure/{poi_id}`: Tự động kiểm tra quyền Dùng thử 24h / VIP, trả về file `.mp3` đã cache hoặc sinh mới tức thời để phát ổn định trên mọi trình duyệt di động khi quét QR.
- **Kết quả kiểm tra nghiệm thu:**
  - Kiểm thử tự động toàn trình (`ALL_PHASE3_CHECKS_PASSED`): Kết nối đồng thời Admin WS & Tourist WS, gửi vị trí cập nhật Heatmap hai chiều, Admin duyệt VIP bắn sự kiện `vip_status_changed` tức thời sang Tourist WS, dịch tự động Việt → Anh, và sinh + tải thành công file âm thanh `.mp3` đa ngôn ngữ (`vi`, `en`).
- **Trạng thái bàn giao:**
  - Chưa thực hiện `git commit` hay `git push` trên nhánh `feat/realtime-and-tts`. Chờ người dùng kiểm tra và phê duyệt.

---

## [2026-11-28] Giai đoạn 4 — Giao diện WebApp Du khách Quét QR `VNGUIDE` (`feat/tourist-webapp-ui`)

- **Nhánh thực hiện:** `feat/tourist-webapp-ui` (tách từ `develop` - `ca6cdb7`).
- **Phạm vi công việc đã thực hiện (sau khi duyệt UI Mẫu v5):**
  1. Thiết lập nhận diện nền tảng mở rộng **`VNGUIDE`** (chữ thuần sắc nét, không dùng icon logo, hiển thị tuyến điểm đang tham quan động ở dòng phụ) theo phong cách **Sáng trang nhã – Vuông vức kiến trúc – Xanh Lam Cobalt (`#1D4ED8`) trên nền Trắng Sứ (`#F8FAFC`)**, loại bỏ hoàn toàn màu cam và màu đen.
  2. Xây dựng bộ từ điển **Quốc tế hóa 100% toàn WebApp (`frontend/src/i18n/translations.ts`)** cho 5 ngôn ngữ (`VI`, `EN`, `KO`, `ZH`, `JA`), bao phủ mọi chi tiết nhỏ (nhãn nút, trạng thái GPS, khoảng cách, danh mục địa điểm, định dạng tiền tệ, tiêu đề/mô tả lộ trình Tour, Paywall VietQR/Voucher và fallback dịch thuật cho các POI mẫu).
  3. Xây dựng tầng quản lý trạng thái & âm thanh/định vị thời gian thực:
     - `useTouristStore.ts`: Định danh thiết bị ẩn `VNG-...` không cần đăng nhập, lưu ngôn ngữ, trạng thái Dùng thử 24h / VIP, chế độ GPS thực hoặc mô phỏng bước chân.
     - `useAudioStore.ts`: Mở khóa quyền phát tự động HTML5 `<audio>` ngay lần chạm đầu tiên trên iOS/Android, tự động gọi `/api/v1/audios/ensure/{poi_id}` phát giọng đọc AI `.mp3` (`edge-tts`) kèm cơ chế chống lặp `cooldown 2 phút` và fallback `speechSynthesis`.
     - `useGeofenceRadar.ts` & `useTouristRealtime.ts`: Tính khoảng cách Haversine liên tục, xét bán kính `radius` + bù trễ `hysteresis +10m` + độ ưu tiên `priority` để tự động phát TTS khi khách đi tới trạm, đồng bộ vị trí/Heatmap và nhận sự kiện mở khóa VIP tức thời qua WebSocket.
  4. Xây dựng đầy đủ các màn hình Du khách (với **Radar Map là trang chính mặc định `/`**):
     - `RadarMapPage.tsx` (`/`): Bản đồ Vector `MapLibre GL JS` tràn viền độ tương phản cao, kẻ trục tuyến tham quan màu Cobalt nổi bật, lớp phủ **Heatmap** mật độ khách, vòng bán kính Geofence, ghim trạm vuông vức có sóng nhạc trực tiếp, nút **Mô phỏng đi bộ** (tiện kiểm thử trên máy tính) và **HUD nổi dưới đáy có thể thu gọn**.
     - `PoiDetailPage.tsx` (`/place/:id`): Hỗ trợ cả quét QR đặt tại bàn (`?autoplay=1`), ảnh thực tế, món đặc trưng, chỉ đường Google Maps và toàn văn lời thuyết minh.
     - `DirectoryPage.tsx` (`/explore`): Tìm kiếm bỏ dấu tiếng Việt, lọc danh mục và nút *Xem trên Map* bay thẳng tới trạm.
     - `TrailsPage.tsx` (`/tours`): Chọn lộ trình Tiêu chuẩn (miễn phí 24h) hoặc lộ trình VIP dẫn đường theo thứ tự trạm trên Radar Map.
     - `VipPaywallModal.tsx` & `QrUnlockPage.tsx` (`/unlock`): Hiển thị mã thanh toán VietQR động từ Backend, đổi mã Voucher (`VINHKHANH-VIP-2026`) và tự động tắt Paywall ngay khi nhận tín hiệu VIP qua WebSocket.
- **Kết quả kiểm tra nghiệm thu:**
  - `docker compose exec frontend npm run build`: Biên dịch TypeScript (`tsc -b`) và Vite build thành công 0 lỗi.
  - Dev server Vite cập nhật HMR trực tiếp tại `http://localhost:5173`.
- **Trạng thái bàn giao:**
  - Chưa thực hiện `git commit` hay `git push` trên nhánh `feat/tourist-webapp-ui`. Chờ người dùng trải nghiệm thực tế và phê duyệt.


---

## [2026-11-28] Giai đoạn 5 — Kiến trúc Đa Khu Vực Toàn Quốc (Multi-Zone) & Hệ Thống Quản Trị `VNGUIDE ADMIN CONSOLE` (`feat/admin-cms-ui`)

- **Nhánh thực hiện:** `feat/admin-cms-ui` (tách từ `develop` - `9138beb`).
- **Phạm vi công việc đã thực hiện (sau khi duyệt UI Mẫu Admin v3):**
  1. **Mở rộng CSDL & Backend Đa Khu Vực (Multi-Zone Architecture):**
     - Bổ sung thực thể `Zone` (`zones`) và khóa ngoại `zone_id` liên kết tới `pois`, `tours` trong `backend/app/models/entities.py` và `backend/app/schemas/dto.py`.
     - Sinh và chạy **Alembic Migration** `backend/alembic/versions/3e9d85404314_0002_add_zones_table.py` (`alembic upgrade head`) kèm cơ chế tự động gán dữ liệu cũ về Zone mặc định `vinh-khanh-q4`.
     - Xây dựng router `backend/app/api/v1/zones.py` (CRUD Khu vực toàn quốc kèm thống kê `poi_count`, `tour_count`, `online_count`), mở rộng lọc theo `zone_id` / `zone_slug` cho `/api/v1/pois`, `/api/v1/tours`, `/api/v1/logs`, `/api/v1/logs/stats` và đồng bộ `zone_crowds` thời gian thực trong `backend/app/ws/manager.py` & `backend/app/ws/routes.py`.
     - Mở rộng `backend/app/db/seed.py` nạp sẵn 4 Khu vực mẫu Bắc – Trung – Nam (`vinh-khanh-q4`, `ben-thanh-q1`, `pho-co-hoi-an`, `pho-co-ha-noi`) kèm các điểm thuyết minh đa ngôn ngữ để kiểm thử chuyển vùng tức thì.
  2. **Đồng bộ Đa Khu Vực trên WebApp Du khách:**
     - Cập nhật `TouristLayout.tsx`, `RadarMapPage.tsx`, `TrailsPage.tsx`, `PoiDetailPage.tsx`, `useTouristStore.ts`, `useTouristRealtime.ts` hỗ trợ chuyển đổi Khu vực có tìm kiếm ngay dưới chữ `VNGUIDE`, nhận diện tự động link QR cổng khu vực (`/?zone=<slug>`), link QR hành trình (`/?tour=<id>`) và tự bay bản đồ (`flyTo`) về đúng tâm Zone.
  3. **Xây dựng trọn bộ `VNGUIDE Admin Console` (`/admin`) chuẩn phong cách Sáng – Vuông vức – Lam Cobalt (`#1D4ED8`, không đen, không cam):**
     - `ZoneSelectCombobox.tsx`: Combobox Danh sách Khu vực có ô tìm kiếm nhanh Tỉnh/Thành, hỗ trợ hàng chục/hàng trăm điểm tham quan rải rác khắp Việt Nam, dùng thống nhất xuyên suốt toàn bộ các tab quản trị.
     - `AdminLoginPage.tsx` (`/admin/login`): Đăng nhập quản trị JWT (`admin` / `admin123`).
     - `AdminDashboardPage.tsx` (`/admin`): Bảng Giám sát Trực tiếp 2 cấp — chế độ **Toàn quốc** (Bản đồ cụm Việt Nam kèm danh sách cuộn mật độ khách theo Zone) và chế độ **Cận cảnh Zone** (Heatmap + Vòng bán kính Geofence + POI), bảng thiết bị WebSocket trực tuyến có nút duyệt VIP nhanh và biểu đồ phân tích `Recharts`.
     - `AdminZonesPage.tsx` (`/admin/zones`): Quản lý danh sách Khu vực 63 tỉnh thành kèm Bản đồ `MapLibre` click chọn tọa độ tâm & nút nhảy nhanh tới các thành phố du lịch.
     - `AdminPoisPage.tsx` (`/admin/pois`): CRUD Điểm đến theo từng Zone, nén ảnh `.webp` tự động và **Bản đồ tương tác Click/Kéo chọn tọa độ + xem trực quan vòng bán kính Radar (`radius`)**.
     - `AdminToursPage.tsx` (`/admin/tours`): Thiết kế lộ trình Tiêu chuẩn / VIP theo từng Zone, sắp xếp thứ tự chuỗi trạm dừng (`01 → 02 → ...`).
     - `AdminLocalizationPage.tsx` (`/admin/localization`): Dịch tự động 1-chạm sang 4 ngôn ngữ (`EN`, `KO`, `ZH`, `JA`), biên tập kịch bản, sinh hàng loạt file `.mp3` giọng đọc AI Neural (`edge-tts` Nữ/Nam), tải file thu âm phòng thu và nghe thử trực tiếp.
     - `AdminDevicesPage.tsx` (`/admin/devices`): Đối soát mã chuyển khoản VietQR (`VKT ...`), cấp/thu hồi quyền VIP đẩy tín hiệu mở khóa tức thời qua WebSocket và quản lý mã Voucher VIP.
     - `AdminQrStudioPage.tsx` (`/admin/qr-studio`): Xuất ảnh PNG in ấn độ nét cao cho đủ 4 loại mã QR (Cổng Khu vực `/?zone=...`, Hành trình `/?tour=...`, Tại bàn `/place/:id?autoplay=1`, Thẻ Voucher `/unlock?code=...`).
     - `AdminLogsPage.tsx` (`/admin/logs`): Tra cứu lịch sử tương tác lọc theo Khu vực, Hành động và Thiết bị.
- **Kết quả kiểm tra nghiệm thu:**
  - `alembic upgrade head` & `python -m app.db.seed`: Nâng cấp bảng `zones` và liên kết khóa ngoại thành công 100%.
  - `docker compose exec -T frontend npm run build`: Biên dịch `tsc -b && vite build` thành công 0 lỗi.
  - Kiểm thử tích hợp đầu-cuối (`ALL_PHASE5_E2E_CHECKS_PASSED`): Toàn bộ API Đa khu vực, Thống kê theo Zone, Heatmap WebSocket và các route Vite `/admin/*` đều hoạt động chuẩn xác.
- **Trạng thái bàn giao:**
  - Chưa thực hiện `git commit` hay `git push` trên nhánh `feat/admin-cms-ui`. Chờ người dùng kiểm tra trực tiếp và phê duyệt.

- **Tinh chỉnh bổ sung trên `feat/admin-cms-ui` theo phản hồi thực tế:**
  - Tối ưu khung bản đồ `MapLibre` (`ResizeObserver` + bọc lớp cố định) và làm gọn trang **Giám sát Trực tiếp (`/admin`)** vừa khít 1 màn hình, nạp sẵn toàn bộ điểm POI để tự động căn khung (`fitBounds`) ngay khi chọn Zone.
  - Hợp nhất trang **Báo cáo & Nhật ký (`/admin/logs`)** gồm 3 chế độ: **Biểu đồ Lượt khách** (Top POI thanh ngang hiển thị trọn tên, Cơ cấu 5 ngôn ngữ, So sánh Zone, Xu hướng theo *Ngày / Tuần / Tháng / Năm*), **Báo cáo Doanh thu** (`/api/v1/logs/revenue` ước tính toàn quốc từ phiên VIP × `49.000 ₫` theo *Ngày / Tuần / Tháng / Năm*, tách rõ VietQR & Voucher) và **Nhật ký Chi tiết**, hỗ trợ xuất CSV chuẩn tiếng Việt (UTF-8 BOM) cho Excel.


---

## [2026-11-28] Giai đoạn 6 — Tối ưu Đóng gói, Kiểm thử Tích hợp 4 Containers & Hoàn thiện Tài liệu (`feat/final-polish-docs`)

- **Nhánh thực hiện:** `feat/final-polish-docs` (tách từ `develop` - `563edf2` sau khi đã gộp `feat/admin-cms-ui`).
- **Phạm vi công việc đã thực hiện:**
  1. **Tự động hóa Khởi chạy 1-Lệnh Docker Compose:**
     - Nâng cấp `backend/Dockerfile` tự động thực thi `alembic upgrade head && python -m app.db.seed && uvicorn ...` ngay khi khởi động container, đảm bảo bất kỳ máy nào clone dự án mới chỉ cần chạy duy nhất lệnh `docker compose up -d --build` là lên đủ cấu trúc bảng và dữ liệu mẫu mà không dùng `create_all()`.
     - Tinh chỉnh `docker-compose.yml` (`env_file` với `required: false`) giúp hệ thống tự chạy mượt ngay cả khi chưa kịp tạo file `.env`.
  2. **Tối ưu Hiệu năng Đóng gói Frontend (`frontend/vite.config.ts`):**
     - Phân tách gói độc lập (`manualChunks`) cho `maplibre`, `charts` (`recharts`), `ui` (`lucide-react`, `qrcode.react`, `axios`, `zustand`) và `vendor` (`react`, `react-router-dom`, `@tanstack/react-query`), giúp bản build production sạch hoàn toàn không còn cảnh báo kích thước gói.
  3. **Viết mới toàn diện Tài liệu Kỹ thuật `README.md`:**
     - Bổ sung sơ đồ kiến trúc tổng thể **VNGUIDE v2.0**, bảng công nghệ, hướng dẫn chạy 1 lệnh Docker, bảng cổng truy cập & tài khoản mẫu (`admin` / `admin123`, Voucher `VINHKHANH-VIP-2026`), giải thích chi tiết 4 loại mã QR, thuật toán Geofence Radar + AI TTS, cơ chế Dùng thử 24h / Mở khóa VIP WebSocket, sổ tay lệnh **Alembic Migration** và cây thư mục Monorepo.
- **Kết quả kiểm tra nghiệm thu:**
  - `docker compose ps`: Cả 4 containers (`vkt_db`, `vkt_adminer`, `vkt_backend`, `vkt_frontend`) đều hoạt động ổn định (`Up` / `healthy`).
  - `docker compose exec -T frontend npm run build`: Biên dịch `tsc -b && vite build` thành công **0 lỗi, 0 cảnh báo**.
  - Kiểm thử tích hợp toàn trình (`ALL_4_CONTAINERS_FINAL_INTEGRATION_PASSED`): Xác nhận kết nối PostgreSQL 17, Adminer (`:8080`), Swagger (`:8000/docs`), các API Đa khu vực / Báo cáo Lượt khách / Báo cáo Doanh thu và toàn bộ định tuyến WebApp & Admin (`:5173`).
- **Trạng thái bàn giao:**
  - Chưa thực hiện `git commit` trên nhánh cuối `feat/final-polish-docs` theo đúng quy tắc. Sẵn sàng chờ người dùng duyệt lần cuối để gộp vào `develop` và phát hành sang `main`.

- **Gia cố Bảo mật Phiên Quản trị Admin (`/admin` & `/admin/login`):**
  - Chuyển hoàn toàn từ `localStorage` sang phiên theo Tab (`sessionStorage`) kết hợp xác thực thực tế `GET /api/v1/auth/me` mỗi lần vào `/admin` và chống khôi phục BFCache (`pageshow`).
  - Xóa sẵn tài khoản/mật khẩu mẫu trên ô nhập `/admin/login`; bất kỳ thao tác đóng tab, tắt trình duyệt, mở tab mới gõ `/admin`, vào `/admin/login` hoặc rời khỏi vùng `/admin` sang trang khác quay lại đều hủy phiên ngay và bắt buộc đăng nhập lại (chỉ giữ phiên khi bấm F5 làm mới tại chỗ trong lúc làm việc).

- **Cá nhân hóa Bảng Chào Mừng theo Khu Vực Quét QR (`QrWelcomeModal.tsx`):**
  - Tự động hiển thị lời chào mừng, Tỉnh/Thành và mô tả đúng theo từng Khu vực (`/?zone=<slug>`) mà du khách vừa quét (hỗ trợ đầy đủ 5 ngôn ngữ `VI`, `EN`, `KO`, `ZH`, `JA`).
  - Cố định nhãn chọn ngôn ngữ bằng Tiếng Anh quốc tế (`Display & Audio Language:`) kèm tên bản địa trên từng nút ngôn ngữ để khách nước ngoài dễ dàng nhận biết và chuyển đổi ngay từ màn hình đầu tiên.

- **Hiển thị Chủ quyền Biển Đảo Việt Nam trên toàn bộ Bản đồ (`vietnamMap.ts`):**
  - Tích hợp lớp bản đồ chủ quyền lên tất cả các màn hình `MapLibre` (`AdminDashboardPage`, `AdminZonesPage`, `AdminPoisPage`, `RadarMapPage`): tự động lọc bỏ các nhãn tiếng nước ngoài sai lệch trên nền bản đồ quốc tế và hiển thị rõ ràng **`BIỂN ĐÔNG`**, **`QĐ. HOÀNG SA (VIỆT NAM) — TP. Đà Nẵng`** và **`QĐ. TRƯỜNG SA (VIỆT NAM) — Tỉnh Khánh Hòa`** (kèm vùng quần đảo và tọa độ các đảo chính), đồng thời mở rộng khung nhìn Toàn quốc (`VIETNAM_FULL_BOUNDS`) ôm trọn đất liền và hai quần đảo.


---

## [2026-11-28] Hoàn tất Phát hành `VNGUIDE v2.0` (`feat/final-polish-docs` → `develop` → `main`)

- **Trạng thái hoàn thành:** Toàn bộ 6 giai đoạn tái cấu trúc từ hệ thống C#/.NET cũ (`legacy-v1`) sang nền tảng **VNGUIDE v2.0** (Docker Compose 4 services, FastAPI + SQLAlchemy 2.0 + Alembic Migration, WebSocket Realtime, AI Neural TTS `edge-tts`, Đa ngôn ngữ, Đa khu vực toàn quốc kèm Hoàng Sa – Trường Sa) đã được nghiệm thu, gộp tuần tự vào `develop` và phát hành sang nhánh chính `main`.
