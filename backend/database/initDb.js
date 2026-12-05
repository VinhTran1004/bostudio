/**
 * @file backend/database/initDb.js
 * @description Khởi tạo 11 bảng tiếng Việt không dấu từ schema.sql vào MySQL (Local / Aiven / Render).
 * Tự động dọn các bảng tiếng Anh cũ (nếu còn tồn tại) khi chạy với cờ `--drop-old` hoặc mặc định sạch sẽ.
 */

import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { pool } from "../src/config/db.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const LEGACY_ENGLISH_TABLES = [
  "reviews",
  "notifications",
  "audit_logs",
  "photos",
  "albums",
  "bookings",
  "photographer_leaves",
  "concepts",
  "services",
  "photographers",
  "users",
];

async function initSchema() {
  const schemaPath = path.join(__dirname, "schema.sql");
  const rawSql = fs.readFileSync(schemaPath, "utf8");

  // Loại bỏ dòng comment (-- ...) và lệnh CREATE DATABASE / USE để tương thích defaultdb trên Aiven
  const cleanedSql = rawSql
    .split(/\r?\n/)
    .filter((line) => {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("--")) return false;
      if (/^CREATE\s+DATABASE\b/i.test(trimmed)) return false;
      if (/^USE\s+/i.test(trimmed)) return false;
      return true;
    })
    .join("\n");

  const statements = cleanedSql
    .split(/;\s*(?:\r?\n|$)/)
    .map((s) => s.trim())
    .filter(Boolean);

  console.log("--- Đang kiểm tra & dọn dẹp 11 bảng tiếng Anh cũ (nếu có) ---");
  await pool.query("SET FOREIGN_KEY_CHECKS = 0");
  try {
    for (const oldTbl of LEGACY_ENGLISH_TABLES) {
      await pool.query(`DROP TABLE IF EXISTS \`${oldTbl}\``);
    }
  } finally {
    await pool.query("SET FOREIGN_KEY_CHECKS = 1");
  }

  console.log(`--- Đang khởi tạo ${statements.length} bảng tiếng Việt từ schema.sql ---`);
  for (const stmt of statements) {
    await pool.query(stmt);
  }

  // Đảm bảo các cột tách lớp tài chính & hủy lịch tồn tại trên don_dat_lich (idempotent migration)
  const requiredColumns = [
    {
      name: "trang_thai_coc",
      ddl: "ADD COLUMN `trang_thai_coc` ENUM('CHUA_COC', 'DA_COC', 'CHO_HOAN_TIEN', 'DA_HOAN_TIEN', 'BAO_LUU', 'DA_SU_DUNG_BAO_LUU', 'HET_HAN_BAO_LUU', 'MAT_COC', 'DA_QUYET_TOAN') NOT NULL DEFAULT 'CHUA_COC' COMMENT 'Trạng thái dòng tiền / khoản cọc tách biệt khỏi trạng thái lịch chụp' AFTER `trang_thai`",
    },
    {
      name: "ma_don_bao_luu_nguon",
      ddl: "ADD COLUMN `ma_don_bao_luu_nguon` VARCHAR(36) NULL COMMENT 'Mã đơn cũ đã chuyển tiền cọc bảo lưu sang đơn này' AFTER `trang_thai_coc`",
    },
    {
      name: "nguyen_nhan_huy",
      ddl: "ADD COLUMN `nguyen_nhan_huy` ENUM('KHACH_HUY', 'LOI_STUDIO', 'BAT_KHA_KHANG', 'QUA_HAN_COC', 'NO_SHOW') NULL COMMENT 'Nguyên nhân hủy đơn đặt lịch' AFTER `trang_thai_coc`",
    },
    {
      name: "so_tien_hoan",
      ddl: "ADD COLUMN `so_tien_hoan` DECIMAL(12, 2) NOT NULL DEFAULT 0.00 COMMENT 'Số tiền cọc hoàn lại cho khách khi hủy (VNĐ)' AFTER `nguyen_nhan_huy`",
    },
    {
      name: "han_bao_luu",
      ddl: "ADD COLUMN `han_bao_luu` DATE NULL COMMENT 'Hạn sử dụng số dư cọc bảo lưu' AFTER `so_tien_hoan`",
    },
    {
      name: "trang_thai_duyet_huy",
      ddl: "ADD COLUMN `trang_thai_duyet_huy` ENUM('KHONG_CAN', 'CHO_DUYET_NGOAI_LE', 'DA_DUYET', 'TU_CHOI') NOT NULL DEFAULT 'KHONG_CAN' COMMENT 'Trạng thái phê duyệt ngoại lệ bất khả kháng' AFTER `han_bao_luu`",
    },
    {
      name: "da_dong_y_chinh_sach",
      ddl: "ADD COLUMN `da_dong_y_chinh_sach` BOOLEAN NOT NULL DEFAULT TRUE COMMENT 'Khách hàng đã xác nhận đồng ý chính sách đặt cọc' AFTER `trang_thai_duyet_huy`",
    },
  ];

  const [existingCols] = await pool.query(`SHOW COLUMNS FROM \`don_dat_lich\``);
  const existingColNames = new Set(existingCols.map((c) => c.Field));
  let addedAny = false;
  for (const col of requiredColumns) {
    if (!existingColNames.has(col.name)) {
      await pool.query(`ALTER TABLE \`don_dat_lich\` ${col.ddl}`);
      addedAny = true;
      console.log(`+ Đã bổ sung cột ${col.name} vào bảng don_dat_lich`);
    }
  }
  // Đảm bảo ENUM trang_thai_coc luôn có đủ giá trị mới nhất (DA_SU_DUNG_BAO_LUU, HET_HAN_BAO_LUU)
  await pool.query(
    `ALTER TABLE \`don_dat_lich\`
     MODIFY COLUMN \`trang_thai_coc\` ENUM('CHUA_COC', 'DA_COC', 'CHO_HOAN_TIEN', 'DA_HOAN_TIEN', 'BAO_LUU', 'DA_SU_DUNG_BAO_LUU', 'HET_HAN_BAO_LUU', 'MAT_COC', 'DA_QUYET_TOAN') NOT NULL DEFAULT 'CHUA_COC' COMMENT 'Trạng thái dòng tiền / khoản cọc tách biệt khỏi trạng thái lịch chụp'`
  );
  if (addedAny) {
    await pool.query(
      `UPDATE \`don_dat_lich\`
       SET trang_thai_coc = CASE
         WHEN da_thanh_toan_du = 1 OR trang_thai = 'HOAN_THANH' THEN 'DA_QUYET_TOAN'
         WHEN trang_thai IN ('DA_COC', 'DANG_CHUP', 'CHO_DUYET_ANH', 'DANG_RETOUCH') THEN 'DA_COC'
         ELSE 'CHUA_COC'
       END
       WHERE trang_thai_coc = 'CHUA_COC'`
    );
  }
  console.log("--- Khởi tạo & đồng bộ 11 bảng tiếng Việt không dấu thành công! ---");
}

initSchema()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error("Lỗi khởi tạo schema MySQL:", err);
    process.exit(1);
  });
