# 🥑 Bơ Studio — Hệ Thống Quản Trị Vận Hành & Cổng Duyệt Ảnh Trực Tuyến

Kiến trúc tách biệt **Client–Server (RESTful API)**:
- **Frontend (`frontend/`)**: ReactJS (Vite), JavaScript thuần (`.jsx`), React Router, Axios, Tailwind CSS v4, Recharts, Lucide Icons.
- **Backend (`backend/`)**: Node.js, Express.js, JavaScript thuần (`.js`), `mysql2/promise` (SQL thuần tham số hóa `?`), JWT Bearer Auth + Google OAuth 2.0, Server-Sent Events (SSE), Multer, Sharp (Watermark vật lý), JSZip, Nodemailer.
- **Database**: MySQL (`bo_studio_db`, **11 bảng** có đầy đủ khóa ngoại toàn vẹn tham chiếu).

---

## Cách Khởi Chạy Dự Án

### 1. Cấu hình biến môi trường & MySQL
- Sao chép `backend/.env.example` thành `backend/.env` và `frontend/.env.example` thành `frontend/.env`.
- Đảm bảo database `bo_studio_db` đã tồn tại (nếu tạo mới từ đầu, import file `backend/database/schema.sql` vào phpMyAdmin rồi chạy `npm run seed`).

### 2. Chạy Backend (Port `5000`)
```bash
cd backend
npm run dev
```
Kiểm tra kết nối: mở `http://localhost:5000/api/health`.  
Chạy bộ kiểm thử đơn vị tự động: `npm test`.

### 3. Chạy Frontend (Port `5173`)
Mở một cửa sổ terminal khác:
```bash
cd frontend
npm run dev
```
Mở trình duyệt tại: `http://localhost:5173`.

---

## Tài Khoản Demo Phân Quyền 3 Cấp (khi chạy `npm run seed`)
- **Quản trị viên (`ADMIN`)**: `admin@gmail.com` / `123456789`
- **Nhiếp ảnh gia (`PHOTOGRAPHER`)**: `thoanh@gmail.com` / `123456789`
- **Khách hàng (`CUSTOMER`)**: `khachhang@gmail.com` / `123456789`
