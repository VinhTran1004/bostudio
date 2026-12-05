/**
 * @file backend/src/config/migrate.js
 * @description Tự động kiểm tra và bổ sung các cột nghiệp vụ mới vào 11 bảng tiếng Việt không dấu (không làm mất dữ liệu cũ).
 */

import { pool } from "./db.js";
import { generateUniqueSlug } from "../utils/slug.js";

async function addColumnIfMissing(tableName, columnName, columnDef) {
  const [rows] = await pool.query(
    `SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND COLUMN_NAME = ?`,
    [tableName, columnName]
  );
  if (rows.length === 0) {
    await pool.query(`ALTER TABLE \`${tableName}\` ADD COLUMN \`${columnName}\` ${columnDef}`);
    console.log(`[DB Migrate] Đã bổ sung cột ${tableName}.${columnName}`);
  }
}

async function ensureInnoDBEngine(tableName) {
  const [rows] = await pool.query(
    `SELECT ENGINE FROM INFORMATION_SCHEMA.TABLES
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ?`,
    [tableName]
  );
  if (rows.length > 0 && String(rows[0].ENGINE).toUpperCase() !== "INNODB") {
    await pool.query(`ALTER TABLE \`${tableName}\` ROW_FORMAT=DYNAMIC ENGINE=InnoDB`);
    console.log(`[DB Migrate] Đã chuyển bảng ${tableName} sang ENGINE=InnoDB`);
  }
}

async function addForeignKeyIfMissing(tableName, constraintName, fkSql) {
  const [rows] = await pool.query(
    `SELECT CONSTRAINT_NAME FROM INFORMATION_SCHEMA.TABLE_CONSTRAINTS
     WHERE TABLE_SCHEMA = DATABASE()
       AND TABLE_NAME = ?
       AND CONSTRAINT_NAME = ?
       AND CONSTRAINT_TYPE = 'FOREIGN KEY'`,
    [tableName, constraintName]
  );
  if (rows.length === 0) {
    await pool.query(`ALTER TABLE \`${tableName}\` ADD CONSTRAINT \`${constraintName}\` ${fkSql}`);
    console.log(`[DB Migrate] Đã bổ sung khóa ngoại ${tableName}.${constraintName}`);
  }
}

async function addCheckConstraintIfSupported(tableName, constraintName, checkExpr) {
  try {
    const [rows] = await pool.query(
      `SELECT CONSTRAINT_NAME FROM INFORMATION_SCHEMA.TABLE_CONSTRAINTS
       WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND CONSTRAINT_NAME = ?`,
      [tableName, constraintName]
    );
    if (rows.length === 0) {
      await pool.query(`ALTER TABLE \`${tableName}\` ADD CONSTRAINT \`${constraintName}\` CHECK (${checkExpr})`);
      console.log(`[DB Migrate] Đã bổ sung ràng buộc CHECK ${tableName}.${constraintName}`);
    }
  } catch {
    // Tương thích ngược với các bản MySQL 5.7 cũ chưa hỗ trợ CHECK constraint
  }
}

export async function ensureSchemaUpgrades() {
  try {
    // 1. Theo dõi số tiền thực thu & quyết toán 100% của don_dat_lich
    await addColumnIfMissing("don_dat_lich", "so_tien_da_tra", "DECIMAL(12, 2) NOT NULL DEFAULT 0.00");
    await addColumnIfMissing("don_dat_lich", "da_thanh_toan_du", "BOOLEAN NOT NULL DEFAULT FALSE");
    await addColumnIfMissing("don_dat_lich", "thoi_diem_quyet_toan", "DATETIME(3) NULL");

    await pool.query(`
      UPDATE \`don_dat_lich\`
      SET \`so_tien_da_tra\` = CASE
        WHEN \`da_thanh_toan_du\` = 1 OR \`trang_thai\` = 'HOAN_THANH' THEN \`tong_tien\`
        ELSE \`tien_coc\`
      END
      WHERE \`so_tien_da_tra\` = 0
        AND \`trang_thai\` IN ('DA_COC', 'DANG_CHUP', 'CHO_DUYET_ANH', 'DANG_RETOUCH', 'HOAN_THANH')
    `);

    // 2. Định mức số ảnh chỉnh sửa trong gói & phụ phí vượt định mức
    await addColumnIfMissing("goi_dich_vu", "so_anh_chinh_sua_mac_dinh", "INT NOT NULL DEFAULT 10");
    await addColumnIfMissing("goi_dich_vu", "phi_chinh_sua_them", "DECIMAL(12, 2) NOT NULL DEFAULT 50000.00");

    // 3. Ghi chú yêu cầu chỉnh sửa lại ở cấp bo_anh & anh_trong_bo
    await addColumnIfMissing("bo_anh", "ghi_chu_sua_lai", "TEXT NULL");
    await addColumnIfMissing("bo_anh", "so_lan_sua_lai", "INT NOT NULL DEFAULT 0");
    await addColumnIfMissing("anh_trong_bo", "can_chinh_sua_lai", "BOOLEAN NOT NULL DEFAULT FALSE");
    await addColumnIfMissing("anh_trong_bo", "ghi_chu_sua_lai", "TEXT NULL");
    await addColumnIfMissing("anh_trong_bo", "anh_goc_xem_truoc", "VARCHAR(500) NULL");

    // 4. Google OAuth 2.0 + Thu hồi JWT khi đổi mật khẩu + Quên mật khẩu OTP
    await addColumnIfMissing("nguoi_dung", "ma_google", "VARCHAR(191) NULL UNIQUE");
    await addColumnIfMissing("nguoi_dung", "nguon_dang_nhap", "ENUM('LOCAL', 'GOOGLE') NOT NULL DEFAULT 'LOCAL'");
    await addColumnIfMissing("nguoi_dung", "anh_dai_dien", "VARCHAR(500) NULL");
    await addColumnIfMissing("nguoi_dung", "thoi_diem_doi_mat_khau", "DATETIME(3) NULL");
    await addColumnIfMissing("nguoi_dung", "ma_otp_khoi_phuc", "VARCHAR(64) NULL");
    await addColumnIfMissing("nguoi_dung", "han_otp_khoi_phuc", "DATETIME(3) NULL");
    await pool.query("ALTER TABLE `nguoi_dung` MODIFY COLUMN `mat_khau_ma_hoa` VARCHAR(255) NULL");

    // 4b. Đường dẫn thân thiện (slug) cho 3 thực thể công khai
    await addColumnIfMissing("goi_dich_vu", "duong_dan", "VARCHAR(191) NULL UNIQUE");
    await addColumnIfMissing("chu_de_chup", "duong_dan", "VARCHAR(191) NULL UNIQUE");
    await addColumnIfMissing("nhiep_anh_gia", "duong_dan", "VARCHAR(191) NULL UNIQUE");

    const backfillConfigs = [
      { table: "goi_dich_vu", pkCol: "ma_goi_dich_vu", nameCol: "ten_goi" },
      { table: "chu_de_chup", pkCol: "ma_chu_de_chup", nameCol: "ten_chu_de" },
      { table: "nhiep_anh_gia", pkCol: "ma_nhiep_anh_gia", nameCol: "ho_ten" },
    ];
    for (const cfg of backfillConfigs) {
      const [missingRows] = await pool.query(
        `SELECT \`${cfg.pkCol}\` AS id, \`${cfg.nameCol}\` AS label FROM \`${cfg.table}\` WHERE duong_dan IS NULL OR duong_dan = ''`
      );
      for (const row of missingRows) {
        const slug = await generateUniqueSlug(pool, cfg.table, row.label, row.id, cfg.pkCol);
        await pool.query(`UPDATE \`${cfg.table}\` SET duong_dan = ? WHERE \`${cfg.pkCol}\` = ?`, [slug, row.id]);
      }
    }

    // 5. Chuẩn hóa ENGINE=InnoDB cho cả 11 bảng tiếng Việt
    const allTables = [
      "nguoi_dung",
      "goi_dich_vu",
      "chu_de_chup",
      "nhiep_anh_gia",
      "lich_nghi_phep",
      "don_dat_lich",
      "bo_anh",
      "anh_trong_bo",
      "danh_gia",
      "thong_bao",
      "nhat_ky_hoat_dong",
    ];
    for (const tbl of allTables) {
      await ensureInnoDBEngine(tbl);
    }

    // 6. Đảm bảo toàn vẹn khóa ngoại và CHECK constraint
    await addForeignKeyIfMissing(
      "chu_de_chup",
      "chu_de_chup_ma_goi_dich_vu_fk",
      "FOREIGN KEY (`ma_goi_dich_vu`) REFERENCES `goi_dich_vu` (`ma_goi_dich_vu`) ON DELETE CASCADE ON UPDATE CASCADE"
    );
    await addForeignKeyIfMissing(
      "nhiep_anh_gia",
      "nhiep_anh_gia_ma_nguoi_dung_fk",
      "FOREIGN KEY (`ma_nguoi_dung`) REFERENCES `nguoi_dung` (`ma_nguoi_dung`) ON DELETE SET NULL ON UPDATE CASCADE"
    );
    await addForeignKeyIfMissing(
      "lich_nghi_phep",
      "lich_nghi_phep_ma_nhiep_anh_gia_fk",
      "FOREIGN KEY (`ma_nhiep_anh_gia`) REFERENCES `nhiep_anh_gia` (`ma_nhiep_anh_gia`) ON DELETE CASCADE ON UPDATE CASCADE"
    );
    await addForeignKeyIfMissing(
      "don_dat_lich",
      "don_dat_lich_ma_nguoi_dung_fk",
      "FOREIGN KEY (`ma_nguoi_dung`) REFERENCES `nguoi_dung` (`ma_nguoi_dung`) ON DELETE RESTRICT ON UPDATE CASCADE"
    );
    await addForeignKeyIfMissing(
      "don_dat_lich",
      "don_dat_lich_ma_goi_dich_vu_fk",
      "FOREIGN KEY (`ma_goi_dich_vu`) REFERENCES `goi_dich_vu` (`ma_goi_dich_vu`) ON DELETE RESTRICT ON UPDATE CASCADE"
    );
    await addForeignKeyIfMissing(
      "don_dat_lich",
      "don_dat_lich_ma_chu_de_chup_fk",
      "FOREIGN KEY (`ma_chu_de_chup`) REFERENCES `chu_de_chup` (`ma_chu_de_chup`) ON DELETE SET NULL ON UPDATE CASCADE"
    );
    await addForeignKeyIfMissing(
      "don_dat_lich",
      "don_dat_lich_ma_nhiep_anh_gia_fk",
      "FOREIGN KEY (`ma_nhiep_anh_gia`) REFERENCES `nhiep_anh_gia` (`ma_nhiep_anh_gia`) ON DELETE RESTRICT ON UPDATE CASCADE"
    );
    await addForeignKeyIfMissing(
      "bo_anh",
      "bo_anh_ma_don_dat_lich_fk",
      "FOREIGN KEY (`ma_don_dat_lich`) REFERENCES `don_dat_lich` (`ma_don_dat_lich`) ON DELETE CASCADE ON UPDATE CASCADE"
    );
    await addForeignKeyIfMissing(
      "anh_trong_bo",
      "anh_trong_bo_ma_bo_anh_fk",
      "FOREIGN KEY (`ma_bo_anh`) REFERENCES `bo_anh` (`ma_bo_anh`) ON DELETE CASCADE ON UPDATE CASCADE"
    );
    await addForeignKeyIfMissing(
      "danh_gia",
      "danh_gia_ma_don_dat_lich_fk",
      "FOREIGN KEY (`ma_don_dat_lich`) REFERENCES `don_dat_lich` (`ma_don_dat_lich`) ON DELETE CASCADE ON UPDATE CASCADE"
    );
    await addForeignKeyIfMissing(
      "danh_gia",
      "danh_gia_ma_nguoi_dung_fk",
      "FOREIGN KEY (`ma_nguoi_dung`) REFERENCES `nguoi_dung` (`ma_nguoi_dung`) ON DELETE CASCADE ON UPDATE CASCADE"
    );
    await addForeignKeyIfMissing(
      "danh_gia",
      "danh_gia_ma_goi_dich_vu_fk",
      "FOREIGN KEY (`ma_goi_dich_vu`) REFERENCES `goi_dich_vu` (`ma_goi_dich_vu`) ON DELETE CASCADE ON UPDATE CASCADE"
    );
    await addForeignKeyIfMissing(
      "danh_gia",
      "danh_gia_ma_nhiep_anh_gia_fk",
      "FOREIGN KEY (`ma_nhiep_anh_gia`) REFERENCES `nhiep_anh_gia` (`ma_nhiep_anh_gia`) ON DELETE CASCADE ON UPDATE CASCADE"
    );
    await addForeignKeyIfMissing(
      "thong_bao",
      "thong_bao_ma_nguoi_nhan_fk",
      "FOREIGN KEY (`ma_nguoi_nhan`) REFERENCES `nguoi_dung` (`ma_nguoi_dung`) ON DELETE CASCADE ON UPDATE CASCADE"
    );
    await addForeignKeyIfMissing(
      "nhat_ky_hoat_dong",
      "nhat_ky_hoat_dong_ma_nguoi_thuc_hien_fk",
      "FOREIGN KEY (`ma_nguoi_thuc_hien`) REFERENCES `nguoi_dung` (`ma_nguoi_dung`) ON DELETE SET NULL ON UPDATE CASCADE"
    );

    await addCheckConstraintIfSupported("danh_gia", "danh_gia_diem_dich_vu_chk", "`diem_dich_vu` BETWEEN 1 AND 5");
    await addCheckConstraintIfSupported(
      "danh_gia",
      "danh_gia_diem_nhiep_anh_gia_chk",
      "`diem_nhiep_anh_gia` BETWEEN 1 AND 5"
    );
  } catch (err) {
    console.warn("[DB Migrate Notice] Bỏ qua nâng cấp schema (MySQL có thể chưa bật):", err?.code || err?.message);
  }
}
