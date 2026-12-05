-- =========================================================================
-- CƠ SỞ DỮ LIỆU HỆ THỐNG BƠ STUDIO (MySQL — 11 bảng tiếng Việt không dấu)
-- Toàn bộ tên bảng, khóa chính (ma_*), khóa ngoại và cột đều chuẩn tiếng Việt không dấu
-- =========================================================================

CREATE DATABASE IF NOT EXISTS `bo_studio_db` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE `bo_studio_db`;

-- 1. Bảng nguoi_dung (Tài khoản người dùng)
CREATE TABLE IF NOT EXISTS `nguoi_dung` (
  `ma_nguoi_dung` VARCHAR(36) NOT NULL COMMENT 'Mã định danh người dùng (UUID)',
  `email` VARCHAR(191) NOT NULL COMMENT 'Email đăng nhập (duy nhất)',
  `mat_khau_ma_hoa` VARCHAR(255) NULL COMMENT 'Mật khẩu đã mã hóa bcrypt (NULL nếu đăng ký bằng Google)',
  `ho_ten` VARCHAR(100) NOT NULL COMMENT 'Họ và tên hiển thị',
  `so_dien_thoai` VARCHAR(20) NULL COMMENT 'Số điện thoại liên hệ',
  `vai_tro` ENUM('CUSTOMER', 'PHOTOGRAPHER', 'ADMIN') NOT NULL DEFAULT 'CUSTOMER' COMMENT 'Vai trò: CUSTOMER (Khách hàng), PHOTOGRAPHER (Nhiếp ảnh gia), ADMIN (Quản trị viên)',
  `ma_google` VARCHAR(191) NULL COMMENT 'Mã định danh tài khoản Google OAuth 2.0 (sub)',
  `nguon_dang_nhap` ENUM('LOCAL', 'GOOGLE') NOT NULL DEFAULT 'LOCAL' COMMENT 'Nguồn đăng ký: LOCAL hoặc GOOGLE',
  `anh_dai_dien` VARCHAR(500) NULL COMMENT 'Đường dẫn ảnh đại diện',
  `thoi_diem_doi_mat_khau` DATETIME(3) NULL COMMENT 'Thời điểm đổi mật khẩu gần nhất để thu hồi JWT cũ',
  `ma_otp_khoi_phuc` VARCHAR(64) NULL COMMENT 'Mã băm SHA-256 của OTP 6 số khôi phục mật khẩu',
  `han_otp_khoi_phuc` DATETIME(3) NULL COMMENT 'Thời điểm hết hạn mã OTP khôi phục mật khẩu',
  `ngay_tao` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) COMMENT 'Thời điểm tạo tài khoản',
  `ngay_cap_nhat` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3) COMMENT 'Thời điểm cập nhật gần nhất',
  PRIMARY KEY (`ma_nguoi_dung`),
  UNIQUE KEY `nguoi_dung_email_uq` (`email`),
  UNIQUE KEY `nguoi_dung_ma_google_uq` (`ma_google`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='Bảng tài khoản người dùng (Khách hàng, Nhiếp ảnh gia & Quản trị viên)';

-- 2. Bảng goi_dich_vu (Gói dịch vụ chụp ảnh)
CREATE TABLE IF NOT EXISTS `goi_dich_vu` (
  `ma_goi_dich_vu` VARCHAR(36) NOT NULL COMMENT 'Mã gói dịch vụ (UUID)',
  `duong_dan` VARCHAR(191) NULL COMMENT 'Đường dẫn thân thiện SEO (slug)',
  `ten_goi` VARCHAR(150) NOT NULL COMMENT 'Tên gói dịch vụ chụp ảnh',
  `mo_ta` TEXT NOT NULL COMMENT 'Mô tả chi tiết quyền lợi gói chụp',
  `thoi_luong` VARCHAR(50) NOT NULL COMMENT 'Thời lượng chụp dự kiến (VD: 2 giờ)',
  `gia_co_ban` DECIMAL(12, 2) NOT NULL COMMENT 'Giá gói cơ bản (VNĐ)',
  `so_anh_chinh_sua_mac_dinh` INT NOT NULL DEFAULT 10 COMMENT 'Số ảnh chỉnh sửa miễn phí bao gồm trong gói',
  `phi_chinh_sua_them` DECIMAL(12, 2) NOT NULL DEFAULT 50000.00 COMMENT 'Phụ phí mỗi ảnh chỉnh sửa vượt định mức (VNĐ)',
  `anh_bia` VARCHAR(500) NULL COMMENT 'Ảnh bìa đại diện gói dịch vụ',
  `ngay_tao` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) COMMENT 'Thời điểm tạo gói',
  PRIMARY KEY (`ma_goi_dich_vu`),
  UNIQUE KEY `goi_dich_vu_duong_dan_uq` (`duong_dan`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='Bảng danh mục gói dịch vụ chụp ảnh và định mức chỉnh sửa';

-- 3. Bảng chu_de_chup (Concept / Chủ đề chụp)
CREATE TABLE IF NOT EXISTS `chu_de_chup` (
  `ma_chu_de_chup` VARCHAR(36) NOT NULL COMMENT 'Mã chủ đề chụp (UUID)',
  `ma_goi_dich_vu` VARCHAR(36) NOT NULL COMMENT 'Mã gói dịch vụ chứa chủ đề này',
  `duong_dan` VARCHAR(191) NULL COMMENT 'Đường dẫn thân thiện SEO (slug)',
  `ten_chu_de` VARCHAR(150) NOT NULL COMMENT 'Tên chủ đề / phong cách chụp',
  `mo_ta` TEXT NOT NULL COMMENT 'Mô tả tone màu, trang phục và ý tưởng',
  `dia_diem` VARCHAR(150) NOT NULL DEFAULT 'Bơ Studio & Ngoại cảnh' COMMENT 'Địa điểm chụp (Tại Studio hoặc Ngoại cảnh)',
  `phu_thu` DECIMAL(12, 2) NOT NULL DEFAULT 0.00 COMMENT 'Phụ thu thêm khi chọn chủ đề này (VNĐ)',
  `anh_minh_hoa` VARCHAR(500) NOT NULL COMMENT 'Ảnh mẫu minh họa chủ đề',
  `ngay_tao` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) COMMENT 'Thời điểm tạo chủ đề',
  PRIMARY KEY (`ma_chu_de_chup`),
  UNIQUE KEY `chu_de_chup_duong_dan_uq` (`duong_dan`),
  KEY `chu_de_chup_ma_goi_dich_vu_idx` (`ma_goi_dich_vu`),
  CONSTRAINT `chu_de_chup_ma_goi_dich_vu_fk` FOREIGN KEY (`ma_goi_dich_vu`) REFERENCES `goi_dich_vu` (`ma_goi_dich_vu`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='Bảng danh sách chủ đề chụp ảnh theo từng gói dịch vụ';

-- 4. Bảng nhiep_anh_gia (Nhiếp ảnh gia)
CREATE TABLE IF NOT EXISTS `nhiep_anh_gia` (
  `ma_nhiep_anh_gia` VARCHAR(36) NOT NULL COMMENT 'Mã nhiếp ảnh gia (UUID)',
  `duong_dan` VARCHAR(191) NULL COMMENT 'Đường dẫn thân thiện SEO (slug)',
  `ho_ten` VARCHAR(100) NOT NULL COMMENT 'Họ và tên nhiếp ảnh gia',
  `so_truong` VARCHAR(150) NOT NULL COMMENT 'Sở trường / phong cách chụp chính',
  `so_nam_kinh_nghiem` INT NOT NULL COMMENT 'Số năm kinh nghiệm',
  `anh_dai_dien` VARCHAR(500) NOT NULL COMMENT 'Ảnh chân dung đại diện',
  `gioi_thieu` TEXT NULL COMMENT 'Giới thiệu ngắn về nhiếp ảnh gia',
  `ma_nguoi_dung` VARCHAR(36) NULL COMMENT 'Mã tài khoản đăng nhập liên kết 1-1 với bảng nguoi_dung',
  `ngay_tao` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) COMMENT 'Thời điểm thêm hồ sơ',
  PRIMARY KEY (`ma_nhiep_anh_gia`),
  UNIQUE KEY `nhiep_anh_gia_duong_dan_uq` (`duong_dan`),
  UNIQUE KEY `nhiep_anh_gia_ma_nguoi_dung_uq` (`ma_nguoi_dung`),
  CONSTRAINT `nhiep_anh_gia_ma_nguoi_dung_fk` FOREIGN KEY (`ma_nguoi_dung`) REFERENCES `nguoi_dung` (`ma_nguoi_dung`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='Bảng hồ sơ đội ngũ nhiếp ảnh gia của Studio';

-- 5. Bảng lich_nghi_phep (Lịch nghỉ phép của nhiếp ảnh gia)
CREATE TABLE IF NOT EXISTS `lich_nghi_phep` (
  `ma_lich_nghi_phep` VARCHAR(36) NOT NULL COMMENT 'Mã lịch nghỉ phép (UUID)',
  `ma_nhiep_anh_gia` VARCHAR(36) NOT NULL COMMENT 'Mã nhiếp ảnh gia nghỉ phép',
  `ngay_nghi` DATE NOT NULL COMMENT 'Ngày nghỉ phép (YYYY-MM-DD)',
  `ly_do` VARCHAR(255) NULL COMMENT 'Lý do nghỉ phép',
  `ngay_tao` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) COMMENT 'Thời điểm đăng ký nghỉ',
  PRIMARY KEY (`ma_lich_nghi_phep`),
  UNIQUE KEY `lich_nghi_phep_nag_ngay_uq` (`ma_nhiep_anh_gia`, `ngay_nghi`),
  CONSTRAINT `lich_nghi_phep_ma_nhiep_anh_gia_fk` FOREIGN KEY (`ma_nhiep_anh_gia`) REFERENCES `nhiep_anh_gia` (`ma_nhiep_anh_gia`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='Bảng quản lý ngày nghỉ phép của từng nhiếp ảnh gia';

-- 6. Bảng don_dat_lich (Đơn đặt lịch chụp)
CREATE TABLE IF NOT EXISTS `don_dat_lich` (
  `ma_don_dat_lich` VARCHAR(36) NOT NULL COMMENT 'Mã đơn đặt lịch (UUID)',
  `ma_nguoi_dung` VARCHAR(36) NOT NULL COMMENT 'Mã khách hàng đặt lịch',
  `ma_goi_dich_vu` VARCHAR(36) NOT NULL COMMENT 'Mã gói dịch vụ đã chọn',
  `ma_chu_de_chup` VARCHAR(36) NULL COMMENT 'Mã chủ đề chụp đã chọn (NULL nếu chụp tự do)',
  `ma_nhiep_anh_gia` VARCHAR(36) NOT NULL COMMENT 'Mã nhiếp ảnh gia phụ trách',
  `ngay_chup` DATE NOT NULL COMMENT 'Ngày chụp (YYYY-MM-DD)',
  `khung_gio` VARCHAR(50) NOT NULL COMMENT 'Khung giờ chụp chuẩn của Studio',
  `tong_tien` DECIMAL(12, 2) NOT NULL COMMENT 'Tổng chi phí đơn chụp bao gồm phụ phí (VNĐ)',
  `tien_coc` DECIMAL(12, 2) NOT NULL COMMENT 'Tiền cọc giữ chỗ 30% (VNĐ)',
  `so_tien_da_tra` DECIMAL(12, 2) NOT NULL DEFAULT 0.00 COMMENT 'Tổng số tiền thực tế khách đã thanh toán (VNĐ)',
  `da_thanh_toan_du` BOOLEAN NOT NULL DEFAULT FALSE COMMENT 'Cờ đã thanh toán quyết toán đủ 100%',
  `thoi_diem_quyet_toan` DATETIME(3) NULL COMMENT 'Thời điểm xác nhận thanh toán đủ 100%',
  `phuong_thuc_thanh_toan` VARCHAR(50) NOT NULL DEFAULT 'VNPAY' COMMENT 'Phương thức thanh toán (VNPAY)',
  `trang_thai` ENUM('CHO_XAC_NHAN', 'DA_COC', 'DANG_CHUP', 'CHO_DUYET_ANH', 'DANG_RETOUCH', 'HOAN_THANH', 'DA_HUY') NOT NULL DEFAULT 'CHO_XAC_NHAN' COMMENT 'Trạng thái vận hành của đơn đặt lịch',
  `trang_thai_coc` ENUM('CHUA_COC', 'DA_COC', 'CHO_HOAN_TIEN', 'DA_HOAN_TIEN', 'BAO_LUU', 'DA_SU_DUNG_BAO_LUU', 'HET_HAN_BAO_LUU', 'MAT_COC', 'DA_QUYET_TOAN') NOT NULL DEFAULT 'CHUA_COC' COMMENT 'Trạng thái dòng tiền / khoản cọc tách biệt khỏi trạng thái lịch chụp',
  `ma_don_bao_luu_nguon` VARCHAR(36) NULL COMMENT 'Mã đơn cũ đã chuyển tiền cọc bảo lưu sang đơn này',
  `nguyen_nhan_huy` ENUM('KHACH_HUY', 'LOI_STUDIO', 'BAT_KHA_KHANG', 'QUA_HAN_COC', 'NO_SHOW') NULL COMMENT 'Nguyên nhân hủy đơn đặt lịch',
  `so_tien_hoan` DECIMAL(12, 2) NOT NULL DEFAULT 0.00 COMMENT 'Số tiền cọc hoàn lại cho khách khi hủy (VNĐ)',
  `han_bao_luu` DATE NULL COMMENT 'Hạn sử dụng số dư cọc bảo lưu (thường +30 ngày)',
  `trang_thai_duyet_huy` ENUM('KHONG_CAN', 'CHO_DUYET_NGOAI_LE', 'DA_DUYET', 'TU_CHOI') NOT NULL DEFAULT 'KHONG_CAN' COMMENT 'Trạng thái phê duyệt ngoại lệ bất khả kháng khi hủy sát giờ',
  `da_dong_y_chinh_sach` BOOLEAN NOT NULL DEFAULT TRUE COMMENT 'Khách hàng đã xác nhận đồng ý chính sách đặt cọc và hủy/đổi lịch',
  `ghi_chu_khach` TEXT NULL COMMENT 'Ghi chú của khách hoặc lịch sử đổi/hủy lịch',
  `han_giu_cho` DATETIME(3) NULL COMMENT 'Hạn giữ chỗ 15 phút chờ thanh toán cọc',
  `ngay_tao` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) COMMENT 'Thời điểm tạo đơn',
  `ngay_cap_nhat` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3) COMMENT 'Thời điểm cập nhật đơn gần nhất',
  PRIMARY KEY (`ma_don_dat_lich`),
  KEY `don_dat_lich_lich_trinh_idx` (`ma_nhiep_anh_gia`, `ngay_chup`, `khung_gio`),
  CONSTRAINT `don_dat_lich_ma_nguoi_dung_fk` FOREIGN KEY (`ma_nguoi_dung`) REFERENCES `nguoi_dung` (`ma_nguoi_dung`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `don_dat_lich_ma_goi_dich_vu_fk` FOREIGN KEY (`ma_goi_dich_vu`) REFERENCES `goi_dich_vu` (`ma_goi_dich_vu`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `don_dat_lich_ma_chu_de_chup_fk` FOREIGN KEY (`ma_chu_de_chup`) REFERENCES `chu_de_chup` (`ma_chu_de_chup`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `don_dat_lich_ma_nhiep_anh_gia_fk` FOREIGN KEY (`ma_nhiep_anh_gia`) REFERENCES `nhiep_anh_gia` (`ma_nhiep_anh_gia`) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='Bảng đơn đặt lịch chụp, tài chính và tiến độ buổi chụp';

-- 7. Bảng bo_anh (Bộ ảnh — Cổng duyệt ảnh trực tuyến)
CREATE TABLE IF NOT EXISTS `bo_anh` (
  `ma_bo_anh` VARCHAR(36) NOT NULL COMMENT 'Mã bộ ảnh (UUID)',
  `ma_don_dat_lich` VARCHAR(36) NOT NULL COMMENT 'Mã đơn đặt lịch sở hữu bộ ảnh (1-1)',
  `tieu_de` VARCHAR(200) NOT NULL COMMENT 'Tiêu đề bộ ảnh',
  `trang_thai` ENUM('CHO_KHACH_DUYET', 'DANG_RETOUCH', 'HOAN_THANH') NOT NULL DEFAULT 'CHO_KHACH_DUYET' COMMENT 'Trạng thái duyệt ảnh và bàn giao',
  `khach_da_nghiem_thu` BOOLEAN NOT NULL DEFAULT FALSE COMMENT 'Cờ khách đã bấm xác nhận hài lòng (nghiệm thu 2 chiều)',
  `thoi_diem_nghiem_thu` DATETIME(3) NULL COMMENT 'Thời điểm khách xác nhận hài lòng',
  `ghi_chu_sua_lai` TEXT NULL COMMENT 'Thông báo tổng hợp yêu cầu chỉnh sửa thêm',
  `so_lan_sua_lai` INT NOT NULL DEFAULT 0 COMMENT 'Số vòng khách đã yêu cầu chỉnh sửa lại',
  `ngay_tao` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) COMMENT 'Thời điểm khởi tạo bộ ảnh',
  `ngay_cap_nhat` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3) COMMENT 'Thời điểm cập nhật gần nhất',
  PRIMARY KEY (`ma_bo_anh`),
  UNIQUE KEY `bo_anh_ma_don_dat_lich_uq` (`ma_don_dat_lich`),
  CONSTRAINT `bo_anh_ma_don_dat_lich_fk` FOREIGN KEY (`ma_don_dat_lich`) REFERENCES `don_dat_lich` (`ma_don_dat_lich`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='Bảng bộ ảnh duyệt trực tuyến gắn 1-1 với đơn đặt lịch';

-- 8. Bảng anh_trong_bo (Từng bức ảnh trong bộ ảnh)
CREATE TABLE IF NOT EXISTS `anh_trong_bo` (
  `ma_anh` VARCHAR(36) NOT NULL COMMENT 'Mã bức ảnh (UUID)',
  `ma_bo_anh` VARCHAR(36) NOT NULL COMMENT 'Mã bộ ảnh chứa bức ảnh',
  `anh_xem_truoc` VARCHAR(500) NOT NULL COMMENT 'Đường dẫn ảnh xem trước có watermark hiện tại',
  `anh_goc_xem_truoc` VARCHAR(500) NULL COMMENT 'Đường dẫn ảnh gốc có watermark (giữ nguyên để so sánh Trước/Sau)',
  `anh_goc_bao_mat` VARCHAR(500) NULL COMMENT 'Đường dẫn ảnh gốc sạch HQ bảo mật (private:...)',
  `anh_hau_ky_bao_mat` VARCHAR(500) NULL COMMENT 'Đường dẫn ảnh đã chỉnh sửa HQ bảo mật (private:...)',
  `da_duoc_chon` BOOLEAN NOT NULL DEFAULT FALSE COMMENT 'Cờ khách hàng đã chọn ảnh để chỉnh sửa vòng 1',
  `ghi_chu_khach` TEXT NULL COMMENT 'Ghi chú chỉnh sửa vòng 1 của khách cho tấm ảnh này',
  `can_chinh_sua_lai` BOOLEAN NOT NULL DEFAULT FALSE COMMENT 'Cờ ảnh đang bị khách yêu cầu chỉnh sửa lại',
  `ghi_chu_sua_lai` TEXT NULL COMMENT 'Ghi chú chi tiết cần chỉnh sửa lại cho tấm ảnh này',
  `ngay_tao` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) COMMENT 'Thời điểm tải ảnh lên',
  PRIMARY KEY (`ma_anh`),
  KEY `anh_trong_bo_ma_bo_anh_idx` (`ma_bo_anh`),
  CONSTRAINT `anh_trong_bo_ma_bo_anh_fk` FOREIGN KEY (`ma_bo_anh`) REFERENCES `bo_anh` (`ma_bo_anh`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='Bảng lưu trữ từng bức ảnh gốc, bản watermark và bản hậu kỳ trong bộ ảnh';

-- 9. Bảng danh_gia (Đánh giá 5 sao xác thực)
CREATE TABLE IF NOT EXISTS `danh_gia` (
  `ma_danh_gia` VARCHAR(36) NOT NULL COMMENT 'Mã đánh giá (UUID)',
  `ma_don_dat_lich` VARCHAR(36) NOT NULL COMMENT 'Mã đơn đặt lịch đã hoàn thành (duy nhất 1 đánh giá/đơn)',
  `ma_nguoi_dung` VARCHAR(36) NOT NULL COMMENT 'Mã khách hàng gửi đánh giá',
  `ma_goi_dich_vu` VARCHAR(36) NOT NULL COMMENT 'Mã gói dịch vụ được chấm điểm',
  `ma_nhiep_anh_gia` VARCHAR(36) NOT NULL COMMENT 'Mã nhiếp ảnh gia được chấm điểm',
  `diem_dich_vu` TINYINT NOT NULL COMMENT 'Điểm sao gói chụp & Studio (1 đến 5)',
  `diem_nhiep_anh_gia` TINYINT NOT NULL COMMENT 'Điểm sao nhiếp ảnh gia (1 đến 5)',
  `nhan_xet` TEXT NULL COMMENT 'Nội dung nhận xét của khách hàng',
  `ngay_tao` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) COMMENT 'Thời điểm gửi đánh giá',
  PRIMARY KEY (`ma_danh_gia`),
  UNIQUE KEY `danh_gia_ma_don_dat_lich_uq` (`ma_don_dat_lich`),
  INDEX `idx_danh_gia_nguoi_dung` (`ma_nguoi_dung`),
  INDEX `idx_danh_gia_goi_dich_vu` (`ma_goi_dich_vu`),
  INDEX `idx_danh_gia_nhiep_anh_gia` (`ma_nhiep_anh_gia`),
  CONSTRAINT `danh_gia_ma_don_dat_lich_fk` FOREIGN KEY (`ma_don_dat_lich`) REFERENCES `don_dat_lich` (`ma_don_dat_lich`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `danh_gia_ma_nguoi_dung_fk` FOREIGN KEY (`ma_nguoi_dung`) REFERENCES `nguoi_dung` (`ma_nguoi_dung`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `danh_gia_ma_goi_dich_vu_fk` FOREIGN KEY (`ma_goi_dich_vu`) REFERENCES `goi_dich_vu` (`ma_goi_dich_vu`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `danh_gia_ma_nhiep_anh_gia_fk` FOREIGN KEY (`ma_nhiep_anh_gia`) REFERENCES `nhiep_anh_gia` (`ma_nhiep_anh_gia`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `danh_gia_diem_dich_vu_chk` CHECK (`diem_dich_vu` BETWEEN 1 AND 5),
  CONSTRAINT `danh_gia_diem_nhiep_anh_gia_chk` CHECK (`diem_nhiep_anh_gia` BETWEEN 1 AND 5)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='Bảng đánh giá 5 sao xác thực cho các đơn đã hoàn thành';

-- 10. Bảng thong_bao (Thông báo thời gian thực SSE)
CREATE TABLE IF NOT EXISTS `thong_bao` (
  `ma_thong_bao` VARCHAR(36) NOT NULL COMMENT 'Mã thông báo (UUID)',
  `vai_tro_nhan` ENUM('ADMIN', 'PHOTOGRAPHER', 'CUSTOMER') NOT NULL COMMENT 'Nhóm người nhận: ADMIN, PHOTOGRAPHER hoặc CUSTOMER',
  `ma_nguoi_nhan` VARCHAR(36) NULL COMMENT 'Mã tài khoản nhận (NULL nếu gửi chung cho toàn bộ ADMIN)',
  `loai_thong_bao` VARCHAR(60) NOT NULL COMMENT 'Mã loại sự kiện thông báo',
  `tieu_de` VARCHAR(200) NOT NULL COMMENT 'Tiêu đề ngắn gọn của thông báo',
  `noi_dung` TEXT NOT NULL COMMENT 'Nội dung chi tiết thông báo',
  `duong_dan_dich` VARCHAR(255) NULL COMMENT 'Đường dẫn trang đích khi bấm vào thông báo',
  `da_doc` BOOLEAN NOT NULL DEFAULT FALSE COMMENT 'Cờ đã đọc thông báo',
  `ngay_tao` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) COMMENT 'Thời điểm phát sinh thông báo',
  PRIMARY KEY (`ma_thong_bao`),
  INDEX `idx_thong_bao_vai_tro_ngay` (`vai_tro_nhan`, `ngay_tao`),
  INDEX `idx_thong_bao_nguoi_nhan_ngay` (`ma_nguoi_nhan`, `ngay_tao`),
  CONSTRAINT `thong_bao_ma_nguoi_nhan_fk` FOREIGN KEY (`ma_nguoi_nhan`) REFERENCES `nguoi_dung` (`ma_nguoi_dung`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='Bảng lưu lịch sử và đẩy thông báo thời gian thực qua SSE';

-- 11. Bảng nhat_ky_hoat_dong (Nhật ký hoạt động hệ thống)
CREATE TABLE IF NOT EXISTS `nhat_ky_hoat_dong` (
  `ma_nhat_ky` VARCHAR(36) NOT NULL COMMENT 'Mã bản ghi nhật ký (UUID)',
  `ma_nguoi_thuc_hien` VARCHAR(36) NULL COMMENT 'Mã người thực hiện (NULL nếu là hệ thống tự động hoặc tài khoản đã xóa)',
  `ten_nguoi_thuc_hien` VARCHAR(150) NOT NULL COMMENT 'Tên người thực hiện hành động',
  `vai_tro_thuc_hien` VARCHAR(30) NOT NULL COMMENT 'Vai trò người thực hiện (ADMIN, PHOTOGRAPHER, CUSTOMER, SYSTEM)',
  `hanh_dong` VARCHAR(80) NOT NULL COMMENT 'Mã hành động nghiệp vụ',
  `loai_doi_tuong` VARCHAR(50) NOT NULL COMMENT 'Loại đối tượng tác động (BOOKING, ALBUM, REVIEW, PHOTOGRAPHER)',
  `ma_doi_tuong` VARCHAR(36) NOT NULL COMMENT 'Mã đối tượng bị tác động',
  `mo_ta_chi_tiet` TEXT NOT NULL COMMENT 'Mô tả chi tiết bằng tiếng Việt về thao tác đã thực hiện',
  `ngay_tao` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) COMMENT 'Thời điểm ghi nhận nhật ký',
  PRIMARY KEY (`ma_nhat_ky`),
  INDEX `idx_nhat_ky_ngay_tao` (`ngay_tao`),
  INDEX `idx_nhat_ky_doi_tuong` (`loai_doi_tuong`, `ma_doi_tuong`),
  CONSTRAINT `nhat_ky_hoat_dong_ma_nguoi_thuc_hien_fk` FOREIGN KEY (`ma_nguoi_thuc_hien`) REFERENCES `nguoi_dung` (`ma_nguoi_dung`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='Bảng nhật ký truy vết toàn bộ thao tác tài chính và vận hành';

-- 12. Bảng giao_dich_thanh_toan (Sổ cái giao dịch thanh toán VNPay chống Replay Attack)
CREATE TABLE IF NOT EXISTS `giao_dich_thanh_toan` (
  `ma_giao_dich` VARCHAR(36) NOT NULL COMMENT 'Mã bản ghi giao dịch nội bộ (UUID)',
  `ma_don_dat_lich` VARCHAR(36) NOT NULL COMMENT 'Mã đơn đặt lịch liên kết',
  `cong_thanh_toan` VARCHAR(30) NOT NULL DEFAULT 'VNPAY' COMMENT 'Cổng thanh toán (VNPAY, STUDIO_MANUAL)',
  `loai_thanh_toan` ENUM('DEPOSIT', 'REMAINING') NOT NULL COMMENT 'Loại thanh toán (DEPOSIT cọc 30% / REMAINING quyết toán phần còn lại)',
  `ma_tham_chieu` VARCHAR(100) NOT NULL COMMENT 'Mã tham chiếu duy nhất vnp_TxnRef (chống replay)',
  `ma_giao_dich_cong` VARCHAR(100) NULL COMMENT 'Mã giao dịch phía cổng thanh toán vnp_TransactionNo (chống replay)',
  `so_tien` DECIMAL(12, 2) NOT NULL COMMENT 'Số tiền giao dịch thực thu (VNĐ)',
  `ma_ngan_hang` VARCHAR(50) NULL COMMENT 'Mã ngân hàng thanh toán (VD: NCB)',
  `ngay_tao` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) COMMENT 'Thời điểm ghi nhận giao dịch thành công',
  PRIMARY KEY (`ma_giao_dich`),
  UNIQUE KEY `giao_dich_thanh_toan_ma_tham_chieu_uq` (`ma_tham_chieu`),
  UNIQUE KEY `giao_dich_thanh_toan_ma_gd_cong_uq` (`cong_thanh_toan`, `ma_giao_dich_cong`),
  INDEX `idx_gdtt_don_dat_lich` (`ma_don_dat_lich`),
  CONSTRAINT `giao_dich_thanh_toan_ma_don_fk` FOREIGN KEY (`ma_don_dat_lich`) REFERENCES `don_dat_lich` (`ma_don_dat_lich`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='Bảng sổ cái giao dịch thanh toán VNPay đảm bảo idempotency và chống phát lại (Replay Attack)';
