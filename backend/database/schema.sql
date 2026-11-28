-- =========================================================================
-- CƠ SỞ DỮ LIỆU HỆ THỐNG BƠ STUDIO (MySQL — 11 bảng chuẩn đầy đủ)
-- Có kèm chú thích tiếng Việt (COMMENT) trực tiếp trên từng bảng và cột
-- =========================================================================

CREATE DATABASE IF NOT EXISTS `bo_studio_db` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE `bo_studio_db`;

-- 1. Bảng users (Người dùng / Tài khoản)
CREATE TABLE IF NOT EXISTS `users` (
  `id` VARCHAR(36) NOT NULL COMMENT 'Mã định danh người dùng (UUID)',
  `email` VARCHAR(191) NOT NULL COMMENT 'Email đăng nhập (duy nhất)',
  `password_hash` VARCHAR(255) NULL COMMENT 'Mật khẩu đã mã hóa bcrypt (NULL nếu đăng ký bằng Google)',
  `full_name` VARCHAR(100) NOT NULL COMMENT 'Họ và tên hiển thị',
  `phone` VARCHAR(20) NULL COMMENT 'Số điện thoại liên hệ',
  `role` ENUM('CUSTOMER', 'PHOTOGRAPHER', 'ADMIN') NOT NULL DEFAULT 'CUSTOMER' COMMENT 'Vai trò: CUSTOMER (Khách hàng), PHOTOGRAPHER (Nhiếp ảnh gia), ADMIN (Quản trị viên)',
  `google_id` VARCHAR(191) NULL COMMENT 'Mã định danh tài khoản Google OAuth 2.0 (sub)',
  `auth_provider` ENUM('LOCAL', 'GOOGLE') NOT NULL DEFAULT 'LOCAL' COMMENT 'Nguồn đăng ký: LOCAL hoặc GOOGLE',
  `avatar_url` VARCHAR(500) NULL COMMENT 'Đường dẫn ảnh đại diện',
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) COMMENT 'Thời điểm tạo tài khoản',
  `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3) COMMENT 'Thời điểm cập nhật gần nhất',
  PRIMARY KEY (`id`),
  UNIQUE KEY `users_email_key` (`email`),
  UNIQUE KEY `users_google_id_key` (`google_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='Bảng tài khoản người dùng (Khách hàng, Nhiếp ảnh gia & Quản trị viên)';

-- 2. Bảng services (Gói dịch vụ chụp ảnh)
CREATE TABLE IF NOT EXISTS `services` (
  `id` VARCHAR(36) NOT NULL COMMENT 'Mã gói dịch vụ (UUID)',
  `name` VARCHAR(150) NOT NULL COMMENT 'Tên gói dịch vụ chụp ảnh',
  `description` TEXT NOT NULL COMMENT 'Mô tả chi tiết quyền lợi gói chụp',
  `duration` VARCHAR(50) NOT NULL COMMENT 'Thời lượng chụp dự kiến (VD: 2 giờ)',
  `base_price` DECIMAL(12, 2) NOT NULL COMMENT 'Giá gói cơ bản (VNĐ)',
  `included_retouch_count` INT NOT NULL DEFAULT 10 COMMENT 'Số ảnh retouch miễn phí bao gồm trong gói',
  `extra_retouch_price` DECIMAL(12, 2) NOT NULL DEFAULT 50000.00 COMMENT 'Phụ phí mỗi ảnh retouch vượt định mức (VNĐ)',
  `image_url` VARCHAR(500) NULL COMMENT 'Ảnh bìa đại diện gói dịch vụ',
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) COMMENT 'Thời điểm tạo gói',
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='Bảng danh mục gói dịch vụ chụp ảnh và định mức retouch';

-- 3. Bảng concepts (Concept / Bối cảnh chụp)
CREATE TABLE IF NOT EXISTS `concepts` (
  `id` VARCHAR(36) NOT NULL COMMENT 'Mã concept (UUID)',
  `service_id` VARCHAR(36) NOT NULL COMMENT 'Mã gói dịch vụ chứa concept này',
  `name` VARCHAR(150) NOT NULL COMMENT 'Tên concept / phong cách chụp',
  `description` TEXT NOT NULL COMMENT 'Mô tả tone màu, trang phục và ý tưởng',
  `location` VARCHAR(150) NOT NULL DEFAULT 'Bơ Studio & Ngoại cảnh' COMMENT 'Địa điểm chụp (Tại Studio hoặc Ngoại cảnh)',
  `extra_price` DECIMAL(12, 2) NOT NULL DEFAULT 0.00 COMMENT 'Phụ thu thêm khi chọn concept này (VNĐ)',
  `image_url` VARCHAR(500) NOT NULL COMMENT 'Ảnh mẫu minh họa concept',
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) COMMENT 'Thời điểm tạo concept',
  PRIMARY KEY (`id`),
  KEY `concepts_service_id_fkey` (`service_id`),
  CONSTRAINT `concepts_service_id_fkey` FOREIGN KEY (`service_id`) REFERENCES `services` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='Bảng danh sách concept chụp ảnh theo từng gói dịch vụ';

-- 4. Bảng photographers (Nhiếp ảnh gia)
CREATE TABLE IF NOT EXISTS `photographers` (
  `id` VARCHAR(36) NOT NULL COMMENT 'Mã nhiếp ảnh gia (UUID)',
  `full_name` VARCHAR(100) NOT NULL COMMENT 'Họ và tên nhiếp ảnh gia',
  `specialty` VARCHAR(150) NOT NULL COMMENT 'Sở trường / phong cách chụp chính',
  `experience_years` INT NOT NULL COMMENT 'Số năm kinh nghiệm',
  `avatar_url` VARCHAR(500) NOT NULL COMMENT 'Ảnh chân dung đại diện',
  `bio` TEXT NULL COMMENT 'Giới thiệu ngắn về nhiếp ảnh gia',
  `user_id` VARCHAR(36) NULL COMMENT 'Mã tài khoản đăng nhập liên kết 1-1 với bảng users (vai trò PHOTOGRAPHER)',
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) COMMENT 'Thời điểm thêm hồ sơ',
  PRIMARY KEY (`id`),
  UNIQUE KEY `photographers_user_id_key` (`user_id`),
  CONSTRAINT `photographers_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='Bảng hồ sơ đội ngũ nhiếp ảnh gia của Studio';

-- 5. Bảng photographer_leaves (Lịch nghỉ phép của nhiếp ảnh gia)
CREATE TABLE IF NOT EXISTS `photographer_leaves` (
  `id` VARCHAR(36) NOT NULL COMMENT 'Mã lịch nghỉ phép (UUID)',
  `photographer_id` VARCHAR(36) NOT NULL COMMENT 'Mã nhiếp ảnh gia nghỉ phép',
  `date` DATE NOT NULL COMMENT 'Ngày nghỉ phép (YYYY-MM-DD)',
  `reason` VARCHAR(255) NULL COMMENT 'Lý do nghỉ phép',
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) COMMENT 'Thời điểm đăng ký nghỉ',
  PRIMARY KEY (`id`),
  UNIQUE KEY `photographer_leaves_photographer_id_date_key` (`photographer_id`, `date`),
  CONSTRAINT `photographer_leaves_photographer_id_fkey` FOREIGN KEY (`photographer_id`) REFERENCES `photographers` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='Bảng quản lý ngày nghỉ phép của từng nhiếp ảnh gia';

-- 6. Bảng bookings (Đơn đặt lịch chụp)
CREATE TABLE IF NOT EXISTS `bookings` (
  `id` VARCHAR(36) NOT NULL COMMENT 'Mã đơn đặt lịch (UUID)',
  `user_id` VARCHAR(36) NOT NULL COMMENT 'Mã khách hàng đặt lịch',
  `service_id` VARCHAR(36) NOT NULL COMMENT 'Mã gói dịch vụ đã chọn',
  `concept_id` VARCHAR(36) NULL COMMENT 'Mã concept đã chọn (NULL nếu chụp tự do)',
  `photographer_id` VARCHAR(36) NOT NULL COMMENT 'Mã nhiếp ảnh gia phụ trách',
  `booking_date` DATE NOT NULL COMMENT 'Ngày chụp (YYYY-MM-DD)',
  `time_slot` VARCHAR(50) NOT NULL COMMENT 'Khung giờ chụp chuẩn của Studio',
  `total_price` DECIMAL(12, 2) NOT NULL COMMENT 'Tổng chi phí đơn chụp bao gồm phụ phí (VNĐ)',
  `deposit_amount` DECIMAL(12, 2) NOT NULL COMMENT 'Tiền cọc giữ chỗ 30% (VNĐ)',
  `paid_amount` DECIMAL(12, 2) NOT NULL DEFAULT 0.00 COMMENT 'Tổng số tiền thực tế khách đã thanh toán (VNĐ)',
  `is_fully_paid` BOOLEAN NOT NULL DEFAULT FALSE COMMENT 'Cờ đã thanh toán quyết toán đủ 100%',
  `final_paid_at` DATETIME(3) NULL COMMENT 'Thời điểm xác nhận thanh toán đủ 100%',
  `payment_method` VARCHAR(50) NOT NULL DEFAULT 'VIETQR' COMMENT 'Phương thức thanh toán (VIETQR chuẩn NAPAS 247)',
  `status` ENUM('CHO_XAC_NHAN', 'DA_COC', 'DANG_CHUP', 'CHO_DUYET_ANH', 'DANG_RETOUCH', 'HOAN_THANH', 'DA_HUY') NOT NULL DEFAULT 'CHO_XAC_NHAN' COMMENT 'Trạng thái vận hành của đơn đặt lịch',
  `client_note` TEXT NULL COMMENT 'Ghi chú của khách hoặc lịch sử đổi/hủy lịch',
  `expires_at` DATETIME(3) NULL COMMENT 'Hạn giữ chỗ 30 phút chờ chuyển khoản cọc',
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) COMMENT 'Thời điểm tạo đơn',
  `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3) COMMENT 'Thời điểm cập nhật đơn gần nhất',
  PRIMARY KEY (`id`),
  KEY `bookings_photographer_id_booking_date_time_slot_idx` (`photographer_id`, `booking_date`, `time_slot`),
  CONSTRAINT `bookings_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `bookings_service_id_fkey` FOREIGN KEY (`service_id`) REFERENCES `services` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `bookings_concept_id_fkey` FOREIGN KEY (`concept_id`) REFERENCES `concepts` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `bookings_photographer_id_fkey` FOREIGN KEY (`photographer_id`) REFERENCES `photographers` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='Bảng đơn đặt lịch chụp, tài chính và tiến độ buổi chụp';

-- 7. Bảng albums (Bộ ảnh — Cổng duyệt ảnh trực tuyến)
CREATE TABLE IF NOT EXISTS `albums` (
  `id` VARCHAR(36) NOT NULL COMMENT 'Mã album (UUID)',
  `booking_id` VARCHAR(36) NOT NULL COMMENT 'Mã đơn đặt lịch sở hữu album (1-1)',
  `title` VARCHAR(200) NOT NULL COMMENT 'Tiêu đề bộ ảnh',
  `status` ENUM('CHO_KHACH_DUYET', 'DANG_RETOUCH', 'HOAN_THANH') NOT NULL DEFAULT 'CHO_KHACH_DUYET' COMMENT 'Trạng thái duyệt ảnh và bàn giao',
  `customer_approved` BOOLEAN NOT NULL DEFAULT FALSE COMMENT 'Cờ khách đã bấm xác nhận hài lòng (nghiệm thu 2 chiều)',
  `approved_at` DATETIME(3) NULL COMMENT 'Thời điểm khách xác nhận hài lòng',
  `revision_note` TEXT NULL COMMENT 'Thông báo tổng hợp yêu cầu chỉnh sửa thêm',
  `revision_count` INT NOT NULL DEFAULT 0 COMMENT 'Số vòng khách đã yêu cầu chỉnh sửa lại',
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) COMMENT 'Thời điểm khởi tạo album',
  `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3) COMMENT 'Thời điểm cập nhật gần nhất',
  PRIMARY KEY (`id`),
  UNIQUE KEY `albums_booking_id_key` (`booking_id`),
  CONSTRAINT `albums_booking_id_fkey` FOREIGN KEY (`booking_id`) REFERENCES `bookings` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='Bảng bộ ảnh duyệt trực tuyến gắn 1-1 với đơn đặt lịch';

-- 8. Bảng photos (Từng bức ảnh trong album)
CREATE TABLE IF NOT EXISTS `photos` (
  `id` VARCHAR(36) NOT NULL COMMENT 'Mã bức ảnh (UUID)',
  `album_id` VARCHAR(36) NOT NULL COMMENT 'Mã album chứa bức ảnh',
  `watermark_url` VARCHAR(500) NOT NULL COMMENT 'Đường dẫn ảnh xem trước có watermark hiện tại',
  `original_watermark_url` VARCHAR(500) NULL COMMENT 'Đường dẫn ảnh gốc có watermark (giữ nguyên để so sánh Trước/Sau)',
  `clean_url` VARCHAR(500) NULL COMMENT 'Đường dẫn ảnh gốc sạch HQ bảo mật (private:...)',
  `final_url` VARCHAR(500) NULL COMMENT 'Đường dẫn ảnh đã retouch HQ bảo mật (private:...)',
  `is_selected` BOOLEAN NOT NULL DEFAULT FALSE COMMENT 'Cờ khách hàng đã chọn ảnh để retouch vòng 1',
  `client_note` TEXT NULL COMMENT 'Ghi chú chỉnh sửa vòng 1 của khách cho tấm ảnh này',
  `needs_revision` BOOLEAN NOT NULL DEFAULT FALSE COMMENT 'Cờ ảnh đang bị khách yêu cầu chỉnh sửa lại',
  `revision_note` TEXT NULL COMMENT 'Ghi chú chi tiết cần chỉnh sửa lại cho tấm ảnh này',
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) COMMENT 'Thời điểm tải ảnh lên',
  PRIMARY KEY (`id`),
  KEY `photos_album_id_fkey` (`album_id`),
  CONSTRAINT `photos_album_id_fkey` FOREIGN KEY (`album_id`) REFERENCES `albums` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='Bảng lưu trữ từng bức ảnh gốc, bản watermark và bản retouch trong album';

-- 9. Bảng reviews (Đánh giá 5 sao xác thực)
CREATE TABLE IF NOT EXISTS `reviews` (
  `id` VARCHAR(36) NOT NULL COMMENT 'Mã đánh giá (UUID)',
  `booking_id` VARCHAR(36) NOT NULL COMMENT 'Mã đơn đặt lịch đã hoàn thành (duy nhất 1 đánh giá/đơn)',
  `user_id` VARCHAR(36) NOT NULL COMMENT 'Mã khách hàng gửi đánh giá',
  `service_id` VARCHAR(36) NOT NULL COMMENT 'Mã gói dịch vụ được chấm điểm',
  `photographer_id` VARCHAR(36) NOT NULL COMMENT 'Mã nhiếp ảnh gia được chấm điểm',
  `service_rating` TINYINT NOT NULL COMMENT 'Điểm sao gói chụp & Studio (1 đến 5)',
  `photographer_rating` TINYINT NOT NULL COMMENT 'Điểm sao nhiếp ảnh gia (1 đến 5)',
  `comment` TEXT NULL COMMENT 'Nội dung nhận xét của khách hàng',
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) COMMENT 'Thời điểm gửi đánh giá',
  PRIMARY KEY (`id`),
  UNIQUE KEY `reviews_booking_id_key` (`booking_id`),
  INDEX `idx_reviews_user` (`user_id`),
  INDEX `idx_reviews_service` (`service_id`),
  INDEX `idx_reviews_photographer` (`photographer_id`),
  CONSTRAINT `reviews_booking_id_fkey` FOREIGN KEY (`booking_id`) REFERENCES `bookings` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `reviews_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `reviews_service_id_fkey` FOREIGN KEY (`service_id`) REFERENCES `services` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `reviews_photographer_id_fkey` FOREIGN KEY (`photographer_id`) REFERENCES `photographers` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `reviews_service_rating_chk` CHECK (`service_rating` BETWEEN 1 AND 5),
  CONSTRAINT `reviews_photographer_rating_chk` CHECK (`photographer_rating` BETWEEN 1 AND 5)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='Bảng đánh giá 5 sao xác thực cho các đơn đã hoàn thành';

-- 10. Bảng notifications (Thông báo thời gian thực SSE)
CREATE TABLE IF NOT EXISTS `notifications` (
  `id` VARCHAR(36) NOT NULL COMMENT 'Mã thông báo (UUID)',
  `recipient_role` ENUM('ADMIN', 'PHOTOGRAPHER', 'CUSTOMER') NOT NULL COMMENT 'Nhóm người nhận: ADMIN, PHOTOGRAPHER hoặc CUSTOMER',
  `recipient_user_id` VARCHAR(36) NULL COMMENT 'Mã tài khoản nhận (NULL nếu gửi chung cho toàn bộ ADMIN)',
  `type` VARCHAR(60) NOT NULL COMMENT 'Mã loại sự kiện thông báo',
  `title` VARCHAR(200) NOT NULL COMMENT 'Tiêu đề ngắn gọn của thông báo',
  `message` TEXT NOT NULL COMMENT 'Nội dung chi tiết thông báo',
  `link` VARCHAR(255) NULL COMMENT 'Đường dẫn trang đích khi bấm vào thông báo',
  `is_read` BOOLEAN NOT NULL DEFAULT FALSE COMMENT 'Cờ đã đọc thông báo',
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) COMMENT 'Thời điểm phát sinh thông báo',
  PRIMARY KEY (`id`),
  INDEX `idx_notif_role_created` (`recipient_role`, `created_at`),
  INDEX `idx_notif_user_created` (`recipient_user_id`, `created_at`),
  CONSTRAINT `notifications_recipient_user_id_fkey` FOREIGN KEY (`recipient_user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='Bảng lưu lịch sử và đẩy thông báo thời gian thực qua SSE';

-- 11. Bảng audit_logs (Nhật ký hoạt động hệ thống)
CREATE TABLE IF NOT EXISTS `audit_logs` (
  `id` VARCHAR(36) NOT NULL COMMENT 'Mã bản ghi nhật ký (UUID)',
  `actor_id` VARCHAR(36) NULL COMMENT 'Mã người thực hiện (NULL nếu là hệ thống tự động hoặc tài khoản đã xóa)',
  `actor_name` VARCHAR(150) NOT NULL COMMENT 'Tên người thực hiện hành động',
  `actor_role` VARCHAR(30) NOT NULL COMMENT 'Vai trò người thực hiện (ADMIN, PHOTOGRAPHER, CUSTOMER, SYSTEM)',
  `action` VARCHAR(80) NOT NULL COMMENT 'Mã hành động nghiệp vụ',
  `entity_type` VARCHAR(50) NOT NULL COMMENT 'Loại đối tượng tác động (BOOKING, ALBUM, REVIEW, PHOTOGRAPHER)',
  `entity_id` VARCHAR(36) NOT NULL COMMENT 'Mã đối tượng bị tác động',
  `summary` TEXT NOT NULL COMMENT 'Mô tả chi tiết bằng tiếng Việt về thao tác đã thực hiện',
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) COMMENT 'Thời điểm ghi nhận nhật ký',
  PRIMARY KEY (`id`),
  INDEX `idx_audit_created` (`created_at`),
  INDEX `idx_audit_entity` (`entity_type`, `entity_id`),
  CONSTRAINT `audit_logs_actor_id_fkey` FOREIGN KEY (`actor_id`) REFERENCES `users` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='Bảng nhật ký truy vết toàn bộ thao tác tài chính và vận hành';
