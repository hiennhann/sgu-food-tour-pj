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
