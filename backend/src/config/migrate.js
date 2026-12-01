/**
 * @file backend/src/config/migrate.js
 * @description Tự động kiểm tra và bổ sung các cột nghiệp vụ mới vào MySQL (không làm mất dữ liệu cũ).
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
    // Tương thích ngược với các bản MySQL 5.7 cũ trên WampServer chưa hỗ trợ CHECK constraint
  }
}

export async function ensureSchemaUpgrades() {
  try {
    // 1. Theo dõi số tiền thực thu (paid_amount) & quyết toán 100% của Booking
    await addColumnIfMissing("bookings", "paid_amount", "DECIMAL(12, 2) NOT NULL DEFAULT 0.00");
    await addColumnIfMissing("bookings", "is_fully_paid", "BOOLEAN NOT NULL DEFAULT FALSE");
    await addColumnIfMissing("bookings", "final_paid_at", "DATETIME(3) NULL");

    // Quy đổi an toàn dữ liệu cũ chưa ghi nhận paid_amount (idempotent, không làm mất dữ liệu)
    await pool.query(`
      UPDATE \`bookings\`
      SET \`paid_amount\` = CASE
        WHEN \`is_fully_paid\` = 1 OR \`status\` = 'HOAN_THANH' THEN \`total_price\`
        ELSE \`deposit_amount\`
      END
      WHERE \`paid_amount\` = 0
        AND \`status\` IN ('DA_COC', 'DANG_CHUP', 'CHO_DUYET_ANH', 'DANG_RETOUCH', 'HOAN_THANH')
    `);

    // 2. Định mức số ảnh retouch trong gói & phụ phí vượt định mức của Service
    await addColumnIfMissing("services", "included_retouch_count", "INT NOT NULL DEFAULT 10");
    await addColumnIfMissing("services", "extra_retouch_price", "DECIMAL(12, 2) NOT NULL DEFAULT 50000.00");

    // 3. Ghi chú yêu cầu chỉnh sửa lại (Revision) ở cấp Album & từng Ảnh + giữ ảnh gốc watermark để so sánh Before/After
    await addColumnIfMissing("albums", "revision_note", "TEXT NULL");
    await addColumnIfMissing("albums", "revision_count", "INT NOT NULL DEFAULT 0");
    await addColumnIfMissing("photos", "needs_revision", "BOOLEAN NOT NULL DEFAULT FALSE");
    await addColumnIfMissing("photos", "revision_note", "TEXT NULL");
    await addColumnIfMissing("photos", "original_watermark_url", "VARCHAR(500) NULL");

    // 4. Hỗ trợ đăng nhập & đăng ký bằng tài khoản Google (OAuth 2.0) + Thu hồi JWT khi đổi mật khẩu + Quên mật khẩu OTP
    await addColumnIfMissing("users", "google_id", "VARCHAR(191) NULL UNIQUE");
    await addColumnIfMissing("users", "auth_provider", "ENUM('LOCAL', 'GOOGLE') NOT NULL DEFAULT 'LOCAL'");
    await addColumnIfMissing("users", "avatar_url", "VARCHAR(500) NULL");
    await addColumnIfMissing("users", "password_changed_at", "DATETIME(3) NULL");
    await addColumnIfMissing("users", "reset_token_hash", "VARCHAR(64) NULL");
    await addColumnIfMissing("users", "reset_token_expires", "DATETIME(3) NULL");
    await pool.query("ALTER TABLE `users` MODIFY COLUMN `password_hash` VARCHAR(255) NULL");

    // 4b. Friendly Slug URL cho 3 thực thể công khai (che khóa chính UUID trên URL công khai & chuẩn SEO)
    await addColumnIfMissing("services", "slug", "VARCHAR(191) NULL UNIQUE");
    await addColumnIfMissing("concepts", "slug", "VARCHAR(191) NULL UNIQUE");
    await addColumnIfMissing("photographers", "slug", "VARCHAR(191) NULL UNIQUE");

    const backfillConfigs = [
      { table: "services", nameCol: "name" },
      { table: "concepts", nameCol: "name" },
      { table: "photographers", nameCol: "full_name" },
    ];
    for (const cfg of backfillConfigs) {
      const [missingRows] = await pool.query(
        `SELECT id, \`${cfg.nameCol}\` AS label FROM \`${cfg.table}\` WHERE slug IS NULL OR slug = ''`
      );
      for (const row of missingRows) {
        const slug = await generateUniqueSlug(pool, cfg.table, row.label, row.id);
        await pool.query(`UPDATE \`${cfg.table}\` SET slug = ? WHERE id = ?`, [slug, row.id]);
      }
    }

    // 5. Bảng Đánh giá & Chấm điểm 5 sao xác thực (Verified Review — chỉ cho đơn HOAN_THANH, mỗi đơn 1 lần)
    await pool.query(`
      CREATE TABLE IF NOT EXISTS \`reviews\` (
        \`id\` VARCHAR(36) NOT NULL PRIMARY KEY,
        \`booking_id\` VARCHAR(36) NOT NULL UNIQUE,
        \`user_id\` VARCHAR(36) NOT NULL,
        \`service_id\` VARCHAR(36) NOT NULL,
        \`photographer_id\` VARCHAR(36) NOT NULL,
        \`service_rating\` TINYINT NOT NULL,
        \`photographer_rating\` TINYINT NOT NULL,
        \`comment\` TEXT NULL,
        \`created_at\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
        INDEX \`idx_reviews_user\` (\`user_id\`),
        INDEX \`idx_reviews_service\` (\`service_id\`),
        INDEX \`idx_reviews_photographer\` (\`photographer_id\`)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    // 6. Bảng Thông báo Thời gian thực (Real-time Notifications qua SSE)
    await pool.query(`
      CREATE TABLE IF NOT EXISTS \`notifications\` (
        \`id\` VARCHAR(36) NOT NULL PRIMARY KEY,
        \`recipient_role\` ENUM('ADMIN', 'PHOTOGRAPHER', 'CUSTOMER') NOT NULL,
        \`recipient_user_id\` VARCHAR(36) NULL,
        \`type\` VARCHAR(60) NOT NULL,
        \`title\` VARCHAR(200) NOT NULL,
        \`message\` TEXT NOT NULL,
        \`link\` VARCHAR(255) NULL,
        \`is_read\` BOOLEAN NOT NULL DEFAULT FALSE,
        \`created_at\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
        INDEX \`idx_notif_role_created\` (\`recipient_role\`, \`created_at\`),
        INDEX \`idx_notif_user_created\` (\`recipient_user_id\`, \`created_at\`)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    // 7. Bảng Nhật ký Hoạt động (Audit Log truy vết tài chính & vận hành)
    await pool.query(`
      CREATE TABLE IF NOT EXISTS \`audit_logs\` (
        \`id\` VARCHAR(36) NOT NULL PRIMARY KEY,
        \`actor_id\` VARCHAR(36) NULL,
        \`actor_name\` VARCHAR(150) NOT NULL,
        \`actor_role\` VARCHAR(30) NOT NULL,
        \`action\` VARCHAR(80) NOT NULL,
        \`entity_type\` VARCHAR(50) NOT NULL,
        \`entity_id\` VARCHAR(36) NOT NULL,
        \`summary\` TEXT NOT NULL,
        \`created_at\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
        INDEX \`idx_audit_created\` (\`created_at\`),
        INDEX \`idx_audit_entity\` (\`entity_type\`, \`entity_id\`)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    // 8. Nâng cấp phân quyền 3 cấp: thêm vai trò PHOTOGRAPHER & liên kết 1-1 photographers.user_id
    await pool.query(
      "ALTER TABLE `users` MODIFY COLUMN `role` ENUM('CUSTOMER', 'PHOTOGRAPHER', 'ADMIN') NOT NULL DEFAULT 'CUSTOMER'"
    );
    await pool.query(
      "ALTER TABLE `notifications` MODIFY COLUMN `recipient_role` ENUM('ADMIN', 'PHOTOGRAPHER', 'CUSTOMER') NOT NULL"
    );
    await addColumnIfMissing("photographers", "user_id", "VARCHAR(36) NULL UNIQUE");

    // 9. Chuẩn hóa ENGINE=InnoDB (hỗ trợ Transaction ACID & Khóa dòng FOR UPDATE), độ rộng UUID VARCHAR(36) & toàn vẹn khóa ngoại (Mục 4.1)
    await pool.query(
      "ALTER TABLE `users` MODIFY COLUMN `email` VARCHAR(191) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL"
    );
    await pool.query(
      "ALTER TABLE `bookings` MODIFY COLUMN `time_slot` VARCHAR(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL"
    );

    const allTables = [
      "users",
      "services",
      "concepts",
      "photographers",
      "photographer_leaves",
      "bookings",
      "albums",
      "photos",
      "reviews",
      "notifications",
      "audit_logs",
    ];
    for (const tbl of allTables) {
      await ensureInnoDBEngine(tbl);
    }

    await pool.query(
      "ALTER TABLE `photographers` MODIFY COLUMN `user_id` VARCHAR(36) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NULL"
    );
    await pool.query(`
      ALTER TABLE \`reviews\`
        MODIFY COLUMN \`id\` VARCHAR(36) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
        MODIFY COLUMN \`booking_id\` VARCHAR(36) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
        MODIFY COLUMN \`user_id\` VARCHAR(36) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
        MODIFY COLUMN \`service_id\` VARCHAR(36) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
        MODIFY COLUMN \`photographer_id\` VARCHAR(36) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL
    `);
    await pool.query(`
      ALTER TABLE \`notifications\`
        MODIFY COLUMN \`id\` VARCHAR(36) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
        MODIFY COLUMN \`recipient_user_id\` VARCHAR(36) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NULL
    `);
    await pool.query(`
      ALTER TABLE \`audit_logs\`
        MODIFY COLUMN \`id\` VARCHAR(36) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
        MODIFY COLUMN \`actor_id\` VARCHAR(36) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NULL,
        MODIFY COLUMN \`entity_id\` VARCHAR(36) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL
    `);

    // Làm sạch tham chiếu mồ côi (nếu có từ lúc bảng còn ở MyISAM) trước khi gắn khóa ngoại
    await pool.query(`DELETE FROM photos WHERE album_id NOT IN (SELECT id FROM albums)`);
    await pool.query(`DELETE FROM albums WHERE booking_id NOT IN (SELECT id FROM bookings)`);
    await pool.query(
      `UPDATE bookings SET concept_id = NULL WHERE concept_id IS NOT NULL AND concept_id NOT IN (SELECT id FROM concepts)`
    );
    await pool.query(
      `DELETE FROM bookings WHERE user_id NOT IN (SELECT id FROM users) OR service_id NOT IN (SELECT id FROM services) OR photographer_id NOT IN (SELECT id FROM photographers)`
    );
    await pool.query(
      `DELETE FROM photographer_leaves WHERE photographer_id NOT IN (SELECT id FROM photographers)`
    );
    await pool.query(
      `DELETE FROM concepts WHERE service_id NOT IN (SELECT id FROM services)`
    );
    await pool.query(
      `UPDATE photographers SET user_id = NULL WHERE user_id IS NOT NULL AND user_id NOT IN (SELECT id FROM users)`
    );
    await pool.query(
      `DELETE FROM reviews WHERE booking_id NOT IN (SELECT id FROM bookings) OR user_id NOT IN (SELECT id FROM users) OR service_id NOT IN (SELECT id FROM services) OR photographer_id NOT IN (SELECT id FROM photographers)`
    );
    await pool.query(
      `DELETE FROM notifications WHERE recipient_user_id IS NOT NULL AND recipient_user_id NOT IN (SELECT id FROM users)`
    );
    await pool.query(
      `UPDATE audit_logs SET actor_id = NULL WHERE actor_id IS NOT NULL AND actor_id NOT IN (SELECT id FROM users)`
    );

    await addForeignKeyIfMissing(
      "concepts",
      "concepts_service_id_fkey",
      "FOREIGN KEY (`service_id`) REFERENCES `services` (`id`) ON DELETE CASCADE ON UPDATE CASCADE"
    );
    await addForeignKeyIfMissing(
      "photographers",
      "photographers_user_id_fkey",
      "FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE SET NULL ON UPDATE CASCADE"
    );
    await addForeignKeyIfMissing(
      "photographer_leaves",
      "photographer_leaves_photographer_id_fkey",
      "FOREIGN KEY (`photographer_id`) REFERENCES `photographers` (`id`) ON DELETE CASCADE ON UPDATE CASCADE"
    );
    await addForeignKeyIfMissing(
      "bookings",
      "bookings_user_id_fkey",
      "FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE"
    );
    await addForeignKeyIfMissing(
      "bookings",
      "bookings_service_id_fkey",
      "FOREIGN KEY (`service_id`) REFERENCES `services` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE"
    );
    await addForeignKeyIfMissing(
      "bookings",
      "bookings_concept_id_fkey",
      "FOREIGN KEY (`concept_id`) REFERENCES `concepts` (`id`) ON DELETE SET NULL ON UPDATE CASCADE"
    );
    await addForeignKeyIfMissing(
      "bookings",
      "bookings_photographer_id_fkey",
      "FOREIGN KEY (`photographer_id`) REFERENCES `photographers` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE"
    );
    await addForeignKeyIfMissing(
      "albums",
      "albums_booking_id_fkey",
      "FOREIGN KEY (`booking_id`) REFERENCES `bookings` (`id`) ON DELETE CASCADE ON UPDATE CASCADE"
    );
    await addForeignKeyIfMissing(
      "photos",
      "photos_album_id_fkey",
      "FOREIGN KEY (`album_id`) REFERENCES `albums` (`id`) ON DELETE CASCADE ON UPDATE CASCADE"
    );
    await addForeignKeyIfMissing(
      "reviews",
      "reviews_booking_id_fkey",
      "FOREIGN KEY (`booking_id`) REFERENCES `bookings` (`id`) ON DELETE CASCADE ON UPDATE CASCADE"
    );
    await addForeignKeyIfMissing(
      "reviews",
      "reviews_user_id_fkey",
      "FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE ON UPDATE CASCADE"
    );
    await addForeignKeyIfMissing(
      "reviews",
      "reviews_service_id_fkey",
      "FOREIGN KEY (`service_id`) REFERENCES `services` (`id`) ON DELETE CASCADE ON UPDATE CASCADE"
    );
    await addForeignKeyIfMissing(
      "reviews",
      "reviews_photographer_id_fkey",
      "FOREIGN KEY (`photographer_id`) REFERENCES `photographers` (`id`) ON DELETE CASCADE ON UPDATE CASCADE"
    );
    await addForeignKeyIfMissing(
      "notifications",
      "notifications_recipient_user_id_fkey",
      "FOREIGN KEY (`recipient_user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE ON UPDATE CASCADE"
    );
    await addForeignKeyIfMissing(
      "audit_logs",
      "audit_logs_actor_id_fkey",
      "FOREIGN KEY (`actor_id`) REFERENCES `users` (`id`) ON DELETE SET NULL ON UPDATE CASCADE"
    );

    await addCheckConstraintIfSupported("reviews", "reviews_service_rating_chk", "`service_rating` BETWEEN 1 AND 5");
    await addCheckConstraintIfSupported(
      "reviews",
      "reviews_photographer_rating_chk",
      "`photographer_rating` BETWEEN 1 AND 5"
    );
  } catch (err) {
    console.warn("[DB Migrate Notice] Bỏ qua nâng cấp schema (MySQL có thể chưa bật):", err?.code || err?.message);
  }
}
