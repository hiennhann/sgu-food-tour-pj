# Thuyết minh du lịch tự động VNGUIDE

Tạo khu vực tham quan (Zone) → chấm tọa độ điểm đến (POI) và bán kính Radar → dịch đa ngôn ngữ và sinh giọng đọc AI → xuất mã QR → du khách quét mở thẳng bản đồ, đi tới vùng trạm tự phát thuyết minh. Không cần cài ứng dụng hay đăng nhập tài khoản.

## Cài lần đầu

Cần Docker Desktop. Các lệnh dưới chạy tại thư mục gốc dự án.

```bash
cp .env.example .env
docker compose up -d --build
```

Tạo `.env` từ `.env.example` nếu chưa có. Giữ cấu hình CSDL trong mẫu (cổng host `5433` để tránh đụng PostgreSQL `5432` cài sẵn trên máy); tự chỉnh `JWT_SECRET_KEY`, thông tin tài khoản nhận `VIETQR_*` và đơn giá `VIP_PRICE_VND` khi đưa vào sử dụng thật. Không đưa file `.env` lên Git.

Khi container `backend` khởi động lần đầu, hệ thống tự chạy tuần tự migration và nạp dữ liệu mẫu. Nếu cần chạy tay hoặc kiểm tra lại:

```bash
docker compose exec backend alembic upgrade head
docker compose exec backend python -m app.db.seed
```

`seed` tạo sẵn tài khoản Admin ban đầu (`admin` / `admin123`), 4 khu vực mẫu Bắc – Trung – Nam, danh sách điểm đến đa ngôn ngữ, 2 lộ trình Tour và mã Voucher mẫu. Chạy lại giữ nguyên dữ liệu đã có, không ghi đè các mục đã chỉnh sửa trên web Admin.

## Chạy hằng ngày

Tại gốc dự án, bật hoặc dừng toàn bộ 4 containers (`db`, `adminer`, `backend`, `frontend`):

```bash
docker compose up -d
docker compose stop
```

- Du khách (WebApp): http://localhost:5173
- Quản trị (Admin): http://localhost:5173/admin
- Backend API & Swagger: http://localhost:8000/docs
- Adminer CSDL: http://localhost:8080 (Hệ thống `PostgreSQL`, máy chủ `db`, tài khoản/mật khẩu `postgres`, CSDL `vinhkhanh_tour_v2`)

Frontend mặc định gọi backend tại `localhost:8000`. Nếu đổi địa chỉ hoặc chạy qua IP mạng LAN để quét QR bằng điện thoại thật, cập nhật `VITE_API_BASE_URL`, `VITE_WS_BASE_URL` và thêm địa chỉ frontend vào `CORS_ORIGINS` trong `.env`, rồi chạy lại `docker compose up -d`.

## Phân quyền & Truy cập

- **Quản trị viên (`/admin`):** bắt buộc đăng nhập tại `/admin/login`. Phiên làm việc cô lập theo từng tab trình duyệt và kiểm tra trực tiếp token với Backend; đóng tab, tắt trình duyệt, mở tab mới gõ `/admin`, vào lại `/admin/login` hoặc rời sang trang Du khách rồi quay lại đều tự hủy phiên và bắt buộc đăng nhập lại (chỉ giữ phiên khi bấm F5 làm mới tại chỗ).
- **Du khách (`/`):** quét QR dùng ngay, hệ thống tự cấp mã thiết bị `VNG-...`. Xem bản đồ Radar, mật độ đám đông, danh mục địa điểm và chỉ đường Google Maps luôn mở miễn phí.
- **Dùng thử 24h & Thẻ VIP:** 24 giờ đầu (`TRIAL`) nghe miễn phí thuyết minh điểm lẻ và hành trình tiêu chuẩn; hết 24 giờ (`EXPIRED`) hoặc chọn hành trình hạng VIP (`is_premium`) sẽ mở khung nâng cấp. Kích hoạt VIP vĩnh viễn trên toàn bộ các khu vực qua chuyển khoản VietQR (`VKT <8 ký tự cuối mã thiết bị>`) chờ Admin duyệt, hoặc quét mã QR Voucher.

## Thao tác chính

- **Khu vực (Zones):** chọn Tỉnh/Thành hoặc chấm trực tiếp lên bản đồ để lấy tâm tọa độ và mức zoom → nhập tên Việt/Anh và mã định danh `slug` → lưu. Dùng ô danh sách chọn Zone (có tìm kiếm Tỉnh/Thành) ở đầu các trang để chuyển nhanh giữa nhiều khu du lịch rải rác khắp Việt Nam.
- **Điểm đến (POI):** chọn Khu vực → click hoặc kéo ghim trên bản đồ kèm thanh trượt bán kính `radius` (mét) và độ ưu tiên → tải ảnh minh họa (hệ thống tự kiểm tra và nén sang `.webp`) → nhập thông tin và kịch bản Tiếng Việt gốc → lưu.
- **Đa ngôn ngữ & AI Audio:** chọn Khu vực → chọn POI → bấm dịch tự động sang 4 ngôn ngữ (`EN`, `KO`, `ZH`, `JA`) hoặc biên tập lại từng bản dịch → chọn giọng đọc Nữ/Nam và bấm sinh file `.mp3` AI (`edge-tts`), hoặc tải lên file `.mp3` thu âm phòng thu. Khi du khách vào vùng trạm, hệ thống ưu tiên phát ngay file `.mp3` đã lưu sẵn; nếu chưa tạo trước mới tự sinh tức thời.
- **Hành trình (Tours):** chọn Khu vực → thêm các POI thuộc khu vực đó vào chuỗi trạm dừng → sắp xếp thứ tự `01 → 02...` và nhập gợi ý trải nghiệm từng trạm → bật cờ Hạng VIP nếu chỉ mở cho thiết bị VIP.
- **Duyệt VIP & Mã Voucher:** tại mục Thẻ VIP & Mã Voucher (hoặc ngay trên bảng Giám sát Trực tiếp), đối chiếu nội dung chuyển khoản `VKT ...` → bấm cấp quyền VIP; tín hiệu WebSocket tự đóng màn hình khóa và nâng hạng tức thì trên điện thoại du khách mà không cần tải lại trang. Tạo mã Voucher kèm giới hạn số lượt sử dụng tại cùng trang.
- **Xuất mã QR (QR Code Studio):** đặt lại Domain gốc theo tên miền thật hoặc IP LAN trước khi in → chọn Khu vực và tải file PNG cho 4 mục đích: QR cổng khu vực (`/?zone=<slug>` — mở bảng chào theo đúng khu vực đó kèm nhãn chọn ngôn ngữ quốc tế), QR hành trình (`/?tour=<id>`), QR dán tại bàn tự phát thuyết minh (`/place/<id>?autoplay=1`) và QR thẻ quà tặng Voucher (`/unlock?code=<code>`).
- **Giám sát & Báo cáo:** trang Giám sát Trực tiếp hiển thị bản đồ 2 cấp Toàn quốc (bao gồm quần đảo Hoàng Sa, Trường Sa và Biển Đông) ↔ Cận cảnh từng Zone kèm vị trí du khách trực tuyến. Trang Báo cáo & Nhật ký tách 3 chế độ: Biểu đồ lượt khách, Báo cáo doanh thu ước tính (`số phiên VIP × đơn giá`) và Nhật ký chi tiết; hỗ trợ xem xu hướng theo Ngày/Tuần/Tháng/Năm và xuất file CSV mở trên Excel.

## Khi gặp lỗi

- **Cập nhật cấu trúc bảng CSDL:** không dùng `create_all()` trong code. Sau khi sửa `backend/app/models/entities.py`, tạo bản ghi mới bằng `docker compose exec backend alembic revision --autogenerate -m "mo_ta"` rồi áp dụng bằng `docker compose exec backend alembic upgrade head` (lùi 1 bản bằng `alembic downgrade -1`).
- **Xung đột cổng PostgreSQL:** nếu máy Windows đã chạy sẵn PostgreSQL ở cổng `5432`, giữ nguyên `DB_HOST_PORT=5433` trong `.env`; nếu cổng `5433` cũng đang bận, đổi sang cổng trống khác rồi chạy `docker compose up -d`.
- **Điện thoại không tự phát tiếng khi đi vào vùng trạm:** trình duyệt di động chặn tự phát âm thanh cho đến khi người dùng chạm màn hình lần đầu. Du khách cần bấm nút bắt đầu trên bảng chào mừng lúc mới quét QR (và giữ nút `Tự phát TTS: Bật` trên góc trái bản đồ); trên máy tính không có GPS thực có thể mở nút `Mô phỏng đi bộ` để kiểm thử.
- **Quét QR bằng điện thoại không mở được trang:** không in mã QR với địa chỉ `localhost`. Đổi sang tên miền public hoặc địa chỉ IPv4 LAN của máy chạy Docker (cùng mạng Wi-Fi với điện thoại) trong QR Studio và file `.env`.
- **Tự động quay về trang đăng nhập Admin:** phiên quản trị chỉ có hiệu lực trong tab hiện tại; mở tab mới, đóng trình duyệt hoặc chuyển sang giao diện Du khách rồi quay lại đều yêu cầu đăng nhập lại theo thiết kế bảo mật.
- **Dữ liệu mẫu:** gồm tài khoản `admin` / `admin123`, 4 khu vực (`vinh-khanh-q4`, `ben-thanh-q1`, `pho-co-hoi-an`, `pho-co-ha-noi`), các điểm thuyết minh 5 ngôn ngữ (`VI`, `EN`, `KO`, `ZH`, `JA`) và mã Voucher `VINHKHANH-VIP-2026`. Khôi phục các mục mẫu bị thiếu bằng `docker compose exec backend python -m app.db.seed`.

## Hạn chế & Hướng phát triển

### Hạn chế hiện tại

- **Đóng gói đang tối ưu cho môi trường cục bộ:** bộ `docker-compose.yml` hiện chạy Frontend qua Vite dev server và Backend một tiến trình `uvicorn --reload`, chưa bọc sẵn Reverse Proxy cấp chứng chỉ `https://` tự động. Khi chưa đưa lên Cloud hoặc chưa mở đường hầm HTTPS (như Cloudflare Tunnel), điện thoại dùng mạng 4G bên ngoài chưa quét được mã QR và trình duyệt di động sẽ chặn quyền định vị GPS trên kết nối `http://` thường.
- **Lưu trữ tệp trên ổ đĩa container và trạng thái WebSocket đơn tiến trình:** ảnh `.webp` và tệp âm thanh `.mp3` đang lưu trực tiếp tại `backend/uploads/`; danh sách thiết bị trực tuyến giữ trong RAM của một container Backend. Nếu triển khai lên dịch vụ Cloud miễn phí dùng ổ đĩa tạm (ephemeral disk) hoặc chạy nhiều bản sao Backend cùng lúc, tệp tải lên mới sẽ mất khi dựng lại container và dữ liệu Heatmap chưa đồng bộ chéo giữa các bản sao.
- **Duyệt thanh toán thủ công và doanh thu ước tính rút gọn:** khách chuyển khoản VietQR hiện cần Admin đối chiếu và bấm duyệt tay; báo cáo doanh thu đang tính nhẩm từ số phiên `device_sessions` lên VIP nhân đơn giá cấu hình hiện tại, chưa tách sổ cái hóa đơn riêng giữa mã Voucher bán đoàn theo giá sỉ và mã khuyến mãi tặng `0đ`.

### Hướng phát triển (Đóng gói & Phát hành trong tương lai)

- **Chuẩn hóa đóng gói Production & Phát hành Cloud cố định:** bổ sung `Dockerfile` đa tầng (multi-stage build đóng gói tĩnh Frontend qua Nginx / CDN như Vercel, Cloudflare Pages có sẵn `https://` cố định để mã QR in ra dùng lâu dài), tách cơ sở dữ liệu sang PostgreSQL đám mây (Neon / Supabase) và thiết lập GitHub Actions CI/CD tự động kiểm tra biên dịch, chạy `alembic upgrade head` và phát hành mỗi khi gộp nhánh `main`.
- **Tách tầng lưu trữ Media & Đồng bộ Realtime phân tán:** chuyển toàn bộ ảnh điểm đến và tệp `.mp3` thuyết minh sang Object Storage (Cloudflare R2 / Cloudinary / S3) để giữ dữ liệu bền vững độc lập với vòng đời container; tích hợp Redis Pub/Sub làm trung gian cho WebSocket khi mở rộng quy mô nhiều khu du lịch đông khách cùng lúc.
- **Đóng gói PWA hỗ trợ ngoại tuyến & Tự động hóa cổng thanh toán:** nâng cấp WebApp Du khách thành Progressive Web App (lưu đệm trước bản đồ khu vực và gói âm thanh `.mp3` của hành trình đang chọn để vẫn tự phát thuyết minh khi vào hẻm sâu hoặc mất sóng 4G); tích hợp webhook ngân hàng (SePay / PayOS) kèm bảng sổ cái giao dịch độc lập để tự động kích hoạt VIP ngay khi nhận tiền và hạch toán doanh thu chính xác theo từng Khu vực (Zone).
