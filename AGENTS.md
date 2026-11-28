# AGENT RULES & ARCHITECTURE SPECIFICATION: BƠ STUDIO

## 1. TỔNG QUAN DỰ ÁN & CÔNG NGHỆ CHÍNH
- Tên đồ án: Hệ thống Quản trị Vận hành & Cổng Duyệt ảnh Trực tuyến cho Studio Nhiếp ảnh — "Bơ Studio".
- Mục tiêu: Khóa luận Tốt nghiệp Công nghệ Thông tin.
- Tech Stack:
  - **Frontend (`frontend/`)**: ReactJS (Vite), JavaScript thuần (`.js`/`.jsx`), React Router DOM, Axios, Tailwind CSS v4, Lucide Icons, Recharts.
  - **Backend (`backend/`)**: Node.js, Express.js, JavaScript thuần (`.js`), RESTful API, JWT (`Authorization: Bearer <token>`), `mysql2/promise` (SQL thuần tham số hóa `?`), Multer, Sharp, JSZip, Nodemailer.
  - **Database**: MySQL (phpMyAdmin), 11 bảng (`users`, `services`, `concepts`, `photographers`, `photographer_leaves`, `bookings`, `albums`, `photos`, `reviews`, `notifications`, `audit_logs`).

---

## 2. KIẾN TRÚC RESTFUL API & BẢO MẬT MYSQL
- Mọi câu lệnh SQL bắt buộc dùng Prepared Statement (`?`) qua `pool` trong `backend/src/config/db.js`.
- Giao dịch liên hoàn (VD: tạo Booking đồng thời khởi tạo Album, điều phối lịch chụp) bắt buộc dùng `withTransaction(...)` hoặc `withScheduleLock(...)`.
- Không bao giờ trả cột `password_hash` ra API response.
- Bảo vệ route phân quyền 3 cấp bằng middleware `verifyToken`, `requireAdmin`, `requirePhotographer` và `requireStaff`.

---

## 3. HỆ THỐNG THIẾT KẾ (DESIGN SYSTEM - ORGANIC SOFT MODERN)
- 100% Giao diện tiếng Việt tự nhiên, tiền tệ định dạng VNĐ có dấu chấm phân cách (VD: `1.200.000 VNĐ`).
- Bảng màu chuẩn:
  - Nền chính: `#F4F1EA` | Bề mặt Card: `#FAF9F5`, `#FFFFFF`
  - Màu thương hiệu: Xanh bơ `#8B9E7B`, Xanh rêu trầm `#3E5C3B`
  - Nút hành động: Cam đất `#E07A5F`
  - Chữ chính: `#1E231D`, chữ phụ `#4F564D`.
