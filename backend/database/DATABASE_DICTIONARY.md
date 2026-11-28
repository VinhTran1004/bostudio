# TỪ ĐIỂN CƠ SỞ DỮ LIỆU (DATA DICTIONARY) — HỆ THỐNG BƠ STUDIO

- **Hệ quản trị CSDL:** MySQL 8.x / MariaDB (Engine: `InnoDB`, Charset: `utf8mb4`, Collation: `utf8mb4_unicode_ci`)
- **Tên cơ sở dữ liệu:** `bo_studio_db`
- **Tổng số bảng:** **11 bảng** (8 bảng nghiệp vụ cốt lõi + 3 bảng mở rộng: Đánh giá xác thực, Thông báo thời gian thực SSE và Nhật ký hoạt động Audit Log)
- **Tệp định nghĩa SQL tương ứng:** `backend/database/schema.sql`

---

## 1. TỔNG QUAN DANH SÁCH 11 BẢNG (ENTITIES)

| STT | Tên bảng (Tiếng Anh) | Tên thực thể (Tiếng Việt) | Vai trò chính trong hệ thống |
| :-: | :--- | :--- | :--- |
| 1 | `users` | Người dùng / Tài khoản | Lưu thông tin Khách hàng (`CUSTOMER`), Nhiếp ảnh gia (`PHOTOGRAPHER`) và Quản trị viên (`ADMIN`), hỗ trợ đăng nhập thường và Google OAuth 2.0 |
| 2 | `services` | Gói dịch vụ chụp ảnh | Lưu danh mục gói chụp, giá cơ bản, thời lượng, định mức số ảnh retouch miễn phí và đơn giá retouch thêm |
| 3 | `concepts` | Concept / Bối cảnh chụp | Lưu các ý tưởng, bối cảnh (Tại Studio hoặc Ngoại cảnh) thuộc từng gói dịch vụ và phụ thu concept |
| 4 | `photographers` | Nhiếp ảnh gia | Lưu hồ sơ đội ngũ thợ chụp, chuyên môn, số năm kinh nghiệm và ảnh đại diện |
| 5 | `photographer_leaves` | Lịch nghỉ phép thợ ảnh | Lưu các ngày nghỉ phép của từng nhiếp ảnh gia để hệ thống tự động khóa ca khi khách đặt lịch |
| 6 | `bookings` | Đơn đặt lịch chụp | Thực thể trung tâm lưu lịch chụp, khung giờ, tài chính (tổng tiền, cọc 30%, quyết toán 100%), hạn giữ chỗ 30 phút và máy trạng thái đơn |
| 7 | `albums` | Bộ ảnh (Cổng duyệt ảnh) | Gắn 1–1 với mỗi đơn chụp; quản lý trạng thái duyệt ảnh, xác nhận hài lòng 2 chiều của khách và số lần yêu cầu sửa lại |
| 8 | `photos` | Từng bức ảnh trong Album | Lưu đường dẫn ảnh có watermark, ảnh gốc watermark (để so sánh song song), ảnh gốc sạch HQ, ảnh retouch HQ và ghi chú chỉnh sửa từng tấm |
| 9 | `reviews` | Đánh giá 5 sao xác thực | Lưu điểm sao (1–5) riêng cho Gói chụp và Nhiếp ảnh gia; ràng buộc `UNIQUE(booking_id)` chống đánh giá ảo |
| 10 | `notifications` | Thông báo thời gian thực | Lưu thông báo đẩy qua Server-Sent Events (SSE) cho Quản trị viên, Nhiếp ảnh gia và từng Khách hàng |
| 11 | `audit_logs` | Nhật ký hoạt động | Lưu vết toàn bộ thao tác tài chính và vận hành (ai duyệt cọc, ai quyết toán, ai đổi trạng thái, lúc mấy giờ) |

---

## 2. SƠ ĐỒ QUAN HỆ THỰC THỂ (ERD)

```mermaid
erDiagram
    users ||--o{ bookings : "đặt lịch"
    services ||--o{ concepts : "có nhiều"
    services ||--o{ bookings : "được chọn"
    concepts ||--o{ bookings : "tùy chọn"
    photographers ||--o{ photographer_leaves : "đăng ký nghỉ"
    photographers ||--o{ bookings : "phụ trách"
    bookings ||--|| albums : "khởi tạo 1-1"
    albums ||--o{ photos : "chứa nhiều"
    bookings ||--o| reviews : "đánh giá 1 lần"
    users ||--o{ notifications : "nhận thông báo"
    users ||--o{ audit_logs : "thực hiện"
```

---

## 3. CHI TIẾT CÁC BẢNG VÀ THUỘC TÍNH

### Bảng 1: `users` — Tài khoản Người dùng
Lưu thông tin xác thực, phân quyền và hồ sơ cá nhân.

| Tên cột | Kiểu dữ liệu | Ràng buộc | Chú thích tiếng Việt & Nghiệp vụ |
| :--- | :--- | :--- | :--- |
| `id` | `VARCHAR(36)` | `PK` | Mã định danh người dùng (UUID) |
| `email` | `VARCHAR(191)` | `NOT NULL, UNIQUE` | Địa chỉ email đăng nhập (duy nhất toàn hệ thống) |
| `password_hash` | `VARCHAR(255)` | `NULL` | Mật khẩu đã băm bằng `bcrypt` (có thể `NULL` nếu đăng ký bằng Google; tuyệt đối không trả ra API) |
| `full_name` | `VARCHAR(100)` | `NOT NULL` | Họ và tên hiển thị |
| `phone` | `VARCHAR(20)` | `NULL` | Số điện thoại liên hệ |
| `role` | `ENUM` | `DEFAULT 'CUSTOMER'` | Vai trò hệ thống: `CUSTOMER` (Khách hàng), `PHOTOGRAPHER` (Nhiếp ảnh gia), `ADMIN` (Quản trị viên) |
| `google_id` | `VARCHAR(191)` | `NULL, UNIQUE` | Mã định danh duy nhất từ Google OAuth 2.0 (`sub`) |
| `auth_provider` | `ENUM` | `DEFAULT 'LOCAL'` | Phương thức đăng ký gốc: `LOCAL` (Email/Mật khẩu) hoặc `GOOGLE` |
| `avatar_url` | `VARCHAR(500)` | `NULL` | Đường dẫn ảnh đại diện (tự lấy từ Google nếu có) |
| `created_at` | `DATETIME(3)` | `NOT NULL` | Thời điểm tạo tài khoản |
| `updated_at` | `DATETIME(3)` | `NOT NULL` | Thời điểm cập nhật hồ sơ gần nhất |

---

### Bảng 2: `services` — Gói Dịch vụ Chụp ảnh
Lưu các gói chụp niêm yết của Bơ Studio kèm chính sách định mức retouch.

| Tên cột | Kiểu dữ liệu | Ràng buộc | Chú thích tiếng Việt & Nghiệp vụ |
| :--- | :--- | :--- | :--- |
| `id` | `VARCHAR(36)` | `PK` | Mã định danh gói dịch vụ (UUID) |
| `name` | `VARCHAR(150)` | `NOT NULL` | Tên gói chụp (VD: Gói Chân Dung Nàng Thơ, Gói Kỷ Niệm Cặp Đôi) |
| `description` | `TEXT` | `NOT NULL` | Mô tả chi tiết quyền lợi, bối cảnh và sản phẩm bàn giao |
| `duration` | `VARCHAR(50)` | `NOT NULL` | Thời lượng chụp dự kiến (VD: `2 giờ`) |
| `base_price` | `DECIMAL(12,2)` | `NOT NULL` | Giá gói cơ bản (VNĐ) |
| `included_retouch_count` | `INT` | `DEFAULT 10` | Số lượng ảnh retouch miễn phí đã bao gồm trong gói |
| `extra_retouch_price` | `DECIMAL(12,2)` | `DEFAULT 50000` | Đơn giá phụ thu cho mỗi bức ảnh khách chọn retouch vượt định mức (VNĐ/ảnh) |
| `image_url` | `VARCHAR(500)` | `NULL` | Đường dẫn ảnh bìa đại diện của gói dịch vụ |
| `created_at` | `DATETIME(3)` | `NOT NULL` | Thời điểm tạo gói dịch vụ |

---

### Bảng 3: `concepts` — Concept / Bối cảnh Chụp
Lưu các phong cách chụp cụ thể gắn với từng gói dịch vụ.

| Tên cột | Kiểu dữ liệu | Ràng buộc | Chú thích tiếng Việt & Nghiệp vụ |
| :--- | :--- | :--- | :--- |
| `id` | `VARCHAR(36)` | `PK` | Mã định danh concept (UUID) |
| `service_id` | `VARCHAR(36)` | `FK -> services.id` | Mã gói dịch vụ chứa concept này |
| `name` | `VARCHAR(150)` | `NOT NULL` | Tên concept (VD: Nàng Thơ Ánh Nắng, Phim Cổ Điển) |
| `description` | `TEXT` | `NOT NULL` | Mô tả tone màu, trang phục và ý tưởng chụp |
| `location` | `VARCHAR(150)` | `NOT NULL` | Địa điểm thực hiện (`Tại Studio` hoặc `Ngoại cảnh ...` — dùng cho thuật toán tính công suất phòng và đệm di chuyển) |
| `extra_price` | `DECIMAL(12,2)` | `DEFAULT 0` | Phụ thu thêm khi chọn concept này (VNĐ) |
| `image_url` | `VARCHAR(500)` | `NOT NULL` | Ảnh mẫu minh họa cho concept |
| `created_at` | `DATETIME(3)` | `NOT NULL` | Thời điểm tạo concept |

---

### Bảng 4: `photographers` — Đội ngũ Nhiếp ảnh gia
Lưu hồ sơ các nhiếp ảnh gia thuộc Studio.

| Tên cột | Kiểu dữ liệu | Ràng buộc | Chú thích tiếng Việt & Nghiệp vụ |
| :--- | :--- | :--- | :--- |
| `id` | `VARCHAR(36)` | `PK` | Mã định danh nhiếp ảnh gia (UUID) |
| `full_name` | `VARCHAR(100)` | `NOT NULL` | Họ và tên nhiếp ảnh gia |
| `specialty` | `VARCHAR(150)` | `NOT NULL` | Sở trường / phong cách chụp nổi bật |
| `experience_years` | `INT` | `NOT NULL` | Số năm kinh nghiệm làm nghề |
| `avatar_url` | `VARCHAR(500)` | `NOT NULL` | Đường dẫn ảnh chân dung đại diện |
| `bio` | `TEXT` | `NULL` | Đoạn giới thiệu ngắn về phong cách làm việc |
| `user_id` | `VARCHAR(36)` | `FK -> users.id, NULL, UNIQUE` | Mã tài khoản đăng nhập liên kết 1–1 cho cổng tác nghiệp Nhiếp ảnh gia |
| `created_at` | `DATETIME(3)` | `NOT NULL` | Thời điểm thêm hồ sơ |

---

### Bảng 5: `photographer_leaves` — Lịch Nghỉ phép Nhiếp ảnh gia
Quản lý ngày nghỉ của thợ chụp để tránh khách đặt nhầm ngày thợ bận.

| Tên cột | Kiểu dữ liệu | Ràng buộc | Chú thích tiếng Việt & Nghiệp vụ |
| :--- | :--- | :--- | :--- |
| `id` | `VARCHAR(36)` | `PK` | Mã định danh bản ghi nghỉ phép (UUID) |
| `photographer_id` | `VARCHAR(36)` | `FK -> photographers.id` | Mã nhiếp ảnh gia đăng ký nghỉ |
| `date` | `DATE` | `NOT NULL, UNIQUE(photographer_id, date)` | Ngày nghỉ phép (`YYYY-MM-DD`), mỗi thợ không trùng ngày nghỉ |
| `reason` | `VARCHAR(255)` | `NULL` | Lý do nghỉ phép (tùy chọn) |
| `created_at` | `DATETIME(3)` | `NOT NULL` | Thời điểm đăng ký lịch nghỉ |

---

### Bảng 6: `bookings` — Đơn Đặt Lịch Chụp
Bảng trung tâm điều phối lịch chụp, tài chính và vòng đời đơn hàng.

| Tên cột | Kiểu dữ liệu | Ràng buộc | Chú thích tiếng Việt & Nghiệp vụ |
| :--- | :--- | :--- | :--- |
| `id` | `VARCHAR(36)` | `PK` | Mã đơn đặt lịch (UUID) |
| `user_id` | `VARCHAR(36)` | `FK -> users.id` | Mã khách hàng đặt lịch |
| `service_id` | `VARCHAR(36)` | `FK -> services.id` | Mã gói dịch vụ đã chọn |
| `concept_id` | `VARCHAR(36)` | `FK -> concepts.id, NULL` | Mã concept đã chọn (`NULL` nếu khách chọn chụp tự do tại Studio) |
| `photographer_id` | `VARCHAR(36)` | `FK -> photographers.id` | Mã nhiếp ảnh gia phụ trách ca chụp |
| `booking_date` | `DATE` | `NOT NULL` | Ngày chụp (`YYYY-MM-DD`, bắt buộc từ ngày mai trở đi khi tạo mới) |
| `time_slot` | `VARCHAR(50)` | `NOT NULL` | Khung giờ chuẩn trong ngày (`08:30 - 10:30`, `10:30 - 12:30`, `13:30 - 15:30`, `15:30 - 17:30`, `18:00 - 20:00`) |
| `total_price` | `DECIMAL(12,2)` | `NOT NULL` | Tổng chi phí đơn chụp (giá gói + phụ thu concept + phụ phí retouch vượt gói nếu có) |
| `deposit_amount` | `DECIMAL(12,2)` | `NOT NULL` | Tiền cọc giữ chỗ bắt buộc (30% giá trị ban đầu) |
| `paid_amount` | `DECIMAL(12,2)` | `DEFAULT 0.00` | Tổng số tiền thực tế khách hàng đã thanh toán lũy kế (VNĐ) |
| `is_fully_paid` | `BOOLEAN` | `DEFAULT FALSE` | Cờ xác nhận khách đã quyết toán đủ 100% (`paid_amount >= total_price`) |
| `final_paid_at` | `DATETIME(3)` | `NULL` | Thời điểm Admin xác nhận khách đã thanh toán đủ 100% |
| `payment_method` | `VARCHAR(50)` | `DEFAULT 'VIETQR'` | Phương thức thanh toán (`VIETQR` chuẩn NAPAS 247) |
| `status` | `ENUM` | `DEFAULT 'CHO_XAC_NHAN'` | Trạng thái đơn theo State Machine (xem mục 4 bên dưới) |
| `client_note` | `TEXT` | `NULL` | Ghi chú của khách hoặc lịch sử đổi/hủy lịch |
| `expires_at` | `DATETIME(3)` | `NULL` | Thời điểm hết hạn tạm giữ chỗ 30 phút (quá hạn chưa cọc sẽ tự hủy sang `DA_HUY`) |
| `created_at` | `DATETIME(3)` | `NOT NULL` | Thời điểm tạo đơn |
| `updated_at` | `DATETIME(3)` | `NOT NULL` | Thời điểm cập nhật đơn gần nhất |

---

### Bảng 7: `albums` — Bộ ảnh (Cổng Duyệt Ảnh Trực Tuyến)
Khởi tạo tự động 1–1 cùng đơn đặt lịch trong cùng giao dịch (`Transaction`).

| Tên cột | Kiểu dữ liệu | Ràng buộc | Chú thích tiếng Việt & Nghiệp vụ |
| :--- | :--- | :--- | :--- |
| `id` | `VARCHAR(36)` | `PK` | Mã định danh album (UUID) |
| `booking_id` | `VARCHAR(36)` | `FK -> bookings.id, UNIQUE` | Mã đơn đặt lịch sở hữu album này (quan hệ 1–1) |
| `title` | `VARCHAR(200)` | `NOT NULL` | Tiêu đề bộ ảnh (VD: `Bộ ảnh Chân Dung Nàng Thơ — Nguyễn Lan Anh`) |
| `status` | `ENUM` | `DEFAULT 'CHO_KHACH_DUYET'` | Trạng thái duyệt ảnh: `CHO_KHACH_DUYET`, `DANG_RETOUCH`, `HOAN_THANH` |
| `customer_approved` | `BOOLEAN` | `DEFAULT FALSE` | Cờ nghiệm thu 2 chiều: bắt buộc `TRUE` (khách đã bấm hài lòng) thì Admin mới được bàn giao |
| `approved_at` | `DATETIME(3)` | `NULL` | Thời điểm khách hàng bấm xác nhận hài lòng |
| `revision_note` | `TEXT` | `NULL` | Thông báo tổng hợp khi khách đang yêu cầu chỉnh sửa thêm ảnh |
| `revision_count` | `INT` | `DEFAULT 0` | Tổng số vòng khách đã gửi yêu cầu chỉnh sửa lại |
| `created_at` | `DATETIME(3)` | `NOT NULL` | Thời điểm khởi tạo album |
| `updated_at` | `DATETIME(3)` | `NOT NULL` | Thời điểm cập nhật album gần nhất |

---

### Bảng 8: `photos` — Từng Bức Ảnh Trong Album
Quản lý tách biệt ảnh duyệt có watermark và ảnh gốc/retouch độ phân giải cao bảo mật.

| Tên cột | Kiểu dữ liệu | Ràng buộc | Chú thích tiếng Việt & Nghiệp vụ |
| :--- | :--- | :--- | :--- |
| `id` | `VARCHAR(36)` | `PK` | Mã định danh bức ảnh (UUID) |
| `album_id` | `VARCHAR(36)` | `FK -> albums.id` | Mã album chứa bức ảnh |
| `watermark_url` | `VARCHAR(500)` | `NOT NULL` | Đường dẫn bản xem trước có đóng dấu watermark (được cập nhật sang bản retouch watermark sau khi hậu kỳ) |
| `original_watermark_url` | `VARCHAR(500)` | `NULL` | Lưu giữ bản ảnh gốc có watermark ban đầu để phục vụ chế độ so sánh song song Trước / Sau |
| `clean_url` | `VARCHAR(500)` | `NULL` | Đường dẫn ảnh gốc sạch độ nét cao lưu trong kho riêng tư `private:<filename>` (chỉ mở khi `HOAN_THANH`) |
| `final_url` | `VARCHAR(500)` | `NULL` | Đường dẫn ảnh đã retouch hoàn thiện độ nét cao lưu trong kho riêng tư `private:<filename>` |
| `is_selected` | `BOOLEAN` | `DEFAULT FALSE` | Cờ đánh dấu khách hàng đã chọn tấm ảnh này để retouch ở vòng 1 |
| `client_note` | `TEXT` | `NULL` | Ghi chú yêu cầu chỉnh sửa vòng 1 của khách cho riêng tấm ảnh này |
| `needs_revision` | `BOOLEAN` | `DEFAULT FALSE` | Cờ đánh dấu tấm ảnh này đang bị khách yêu cầu chỉnh sửa thêm ở vòng nghiệm thu |
| `revision_note` | `TEXT` | `NULL` | Ghi chú chi tiết điểm cần sửa lại cho riêng tấm ảnh này |
| `created_at` | `DATETIME(3)` | `NOT NULL` | Thời điểm tải ảnh lên |

---

### Bảng 9: `reviews` — Đánh Giá 5 Sao Xác Thực (Verified Review)
Chỉ cho phép khách hàng thực sự đã hoàn tất đơn (`HOAN_THANH`) đánh giá 1 lần duy nhất.

| Tên cột | Kiểu dữ liệu | Ràng buộc | Chú thích tiếng Việt & Nghiệp vụ |
| :--- | :--- | :--- | :--- |
| `id` | `VARCHAR(36)` | `PK` | Mã định danh đánh giá (UUID) |
| `booking_id` | `VARCHAR(36)` | `FK -> bookings.id, UNIQUE` | Mã đơn đặt lịch được đánh giá (ràng buộc duy nhất chống spam) |
| `user_id` | `VARCHAR(36)` | `FK -> users.id` | Mã khách hàng gửi đánh giá |
| `service_id` | `VARCHAR(36)` | `FK -> services.id` | Mã gói dịch vụ được đánh giá (dùng tính điểm trung bình gói) |
| `photographer_id` | `VARCHAR(36)` | `FK -> photographers.id` | Mã nhiếp ảnh gia được đánh giá (dùng tính điểm trung bình thợ chụp) |
| `service_rating` | `TINYINT` | `CHECK (1..5)` | Số sao chấm cho chất lượng gói chụp & Studio |
| `photographer_rating` | `TINYINT` | `CHECK (1..5)` | Số sao chấm cho nhiếp ảnh gia phụ trách |
| `comment` | `TEXT` | `NULL` | Nội dung nhận xét chi tiết của khách hàng |
| `created_at` | `DATETIME(3)` | `NOT NULL` | Thời điểm gửi đánh giá |

---

### Bảng 10: `notifications` — Thông Báo Thời Gian Thực (Real-time SSE)
Lưu lịch sử thông báo và phục vụ đẩy tức thì qua Server-Sent Events tới Chuông thông báo.

| Tên cột | Kiểu dữ liệu | Ràng buộc | Chú thích tiếng Việt & Nghiệp vụ |
| :--- | :--- | :--- | :--- |
| `id` | `VARCHAR(36)` | `PK` | Mã định danh thông báo (UUID) |
| `recipient_role` | `ENUM` | `NOT NULL` | Nhóm người nhận: `ADMIN`, `PHOTOGRAPHER` hoặc `CUSTOMER` |
| `recipient_user_id` | `VARCHAR(36)` | `FK -> users.id, NULL` | Mã tài khoản nhận thông báo (`NULL` khi phát chung cho nhóm `ADMIN`) |
| `type` | `VARCHAR(60)` | `NOT NULL` | Mã loại sự kiện (`NEW_BOOKING`, `DEPOSIT_PAID`, `PHOTOS_UPLOADED`, `ALBUM_APPROVED`, `ALBUM_FINALIZED`, `NEW_REVIEW`...) |
| `title` | `VARCHAR(200)` | `NOT NULL` | Tiêu đề ngắn của thông báo |
| `message` | `TEXT` | `NOT NULL` | Nội dung chi tiết thông báo |
| `link` | `VARCHAR(255)` | `NULL` | Đường dẫn điều hướng nhanh khi người dùng bấm vào thông báo |
| `is_read` | `BOOLEAN` | `DEFAULT FALSE` | Trạng thái đã đọc (`TRUE`) hay chưa đọc (`FALSE`) |
| `created_at` | `DATETIME(3)` | `NOT NULL` | Thời điểm phát sinh thông báo |

---

### Bảng 11: `audit_logs` — Nhật Ký Hoạt Động Hệ Thống (Audit Log)
Truy vết toàn bộ các thay đổi quan trọng về tài chính và trạng thái đơn hàng.

| Tên cột | Kiểu dữ liệu | Ràng buộc | Chú thích tiếng Việt & Nghiệp vụ |
| :--- | :--- | :--- | :--- |
| `id` | `VARCHAR(36)` | `PK` | Mã định danh bản ghi nhật ký (UUID) |
| `actor_id` | `VARCHAR(36)` | `FK -> users.id, NULL` | Mã người thực hiện (`NULL` nếu do Webhook / Hệ thống tự động thực hiện) |
| `actor_name` | `VARCHAR(150)` | `NOT NULL` | Tên người thực hiện tại thời điểm phát sinh hành động |
| `actor_role` | `VARCHAR(30)` | `NOT NULL` | Vai trò người thực hiện: `ADMIN`, `PHOTOGRAPHER`, `CUSTOMER`, hoặc `SYSTEM` |
| `action` | `VARCHAR(80)` | `NOT NULL` | Mã hành động (`CONFIRM_DEPOSIT`, `WEBHOOK_DEPOSIT`, `CONFIRM_FULL_PAYMENT`, `RESCHEDULE_BOOKING`, `FINALIZE_ALBUM`...) |
| `entity_type` | `VARCHAR(50)` | `NOT NULL` | Loại đối tượng bị tác động: `BOOKING`, `ALBUM`, `REVIEW`, `PHOTOGRAPHER` |
| `entity_id` | `VARCHAR(36)` | `NOT NULL` | Mã định danh của đơn hàng / album / đánh giá bị tác động |
| `summary` | `TEXT` | `NOT NULL` | Mô tả chi tiết bằng tiếng Việt về thao tác vừa thực hiện |
| `created_at` | `DATETIME(3)` | `NOT NULL` | Thời điểm ghi nhận nhật ký |

---

## 4. BẢNG GIẢI THÍCH CÁC GIÁ TRỊ TRẠNG THÁI (ENUM)

### Trạng thái Đơn đặt lịch (`bookings.status`)
| Giá trị trong CSDL | Ý nghĩa tiếng Việt | Luồng chuyển hợp lệ tiếp theo |
| :--- | :--- | :--- |
| `CHO_XAC_NHAN` | Tạm giữ chỗ 30 phút — Chờ khách chuyển cọc 30% | `DA_COC`, `DA_HUY` |
| `DA_COC` | Đã nhận cọc 30% — Lịch chụp đã được chốt chính thức | `DANG_CHUP`, `CHO_DUYET_ANH`, `DA_HUY` |
| `DANG_CHUP` | Buổi chụp đang diễn ra | `CHO_DUYET_ANH`, `DA_HUY` |
| `CHO_DUYET_ANH` | Đã tải ảnh gốc có watermark — Chờ khách chọn ảnh retouch | `DANG_RETOUCH`, `DA_HUY` |
| `DANG_RETOUCH` | Studio đang hậu kỳ hoặc chờ khách nghiệm thu bản retouch | `HOAN_THANH`, `CHO_DUYET_ANH` |
| `HOAN_THANH` | Đã quyết toán đủ 100%, khách đã duyệt hài lòng và mở khóa tải ảnh HQ | *(Trạng thái kết thúc)* |
| `DA_HUY` | Đơn đã bị hủy (khách tự hủy, Admin hủy hoặc quá hạn 30 phút chưa cọc) | *(Trạng thái kết thúc)* |

### Trạng thái Album (`albums.status`)
| Giá trị trong CSDL | Ý nghĩa tiếng Việt |
| :--- | :--- |
| `CHO_KHACH_DUYET` | Khách đang xem ảnh gốc có watermark để chọn ảnh cần retouch (hoặc duyệt nhanh ảnh gốc) |
| `DANG_RETOUCH` | Studio đang chỉnh sửa hậu kỳ và tải bản retouch lên để khách so sánh & nghiệm thu |
| `HOAN_THANH` | Album đã bàn giao hoàn tất, mở khóa tải từng ảnh sạch HQ và tải trọn bộ file `.zip` |
