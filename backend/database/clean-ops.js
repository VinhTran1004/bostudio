/**
 * @file backend/database/clean-ops.js
 * @description Script dọn sạch toàn bộ dữ liệu vận hành phát sinh (đơn đặt lịch, album, ảnh, đánh giá,
 * thông báo, nhật ký hoạt động, lịch nghỉ phép) — GIỮ NGUYÊN 100% gói dịch vụ, concept, nhiếp ảnh gia và tài khoản.
 *
 * Cách dùng trên Local:
 *   node backend/database/clean-ops.js
 *
 * Cách dùng trên Host (PowerShell):
 *   $env:DATABASE_URL="mysql://..."
 *   $env:DB_SSL="true"
 *   node backend/database/clean-ops.js
 */

import "dotenv/config";
import { pool } from "../src/config/db.js";
import { pruneOrphanStorageFiles } from "../src/utils/fileStorage.js";

const OPS_TABLES = [
  "reviews",
  "notifications",
  "audit_logs",
  "photos",
  "albums",
  "bookings",
  "photographer_leaves",
];

async function main() {
  console.log("--- Đang dọn sạch 7 bảng dữ liệu vận hành (giữ nguyên Dịch vụ, Concept, Nhiếp ảnh gia & Tài khoản) ---");

  for (const table of OPS_TABLES) {
    const [result] = await pool.query(`DELETE FROM \`${table}\``);
    console.log(`  ✓ ${table}: đã xóa ${result.affectedRows ?? 0} bản ghi`);
  }

  const pruned = await pruneOrphanStorageFiles(pool);
  console.log(
    `--- Đã dọn tệp ảnh mồ côi: ${pruned.removedPublic} ảnh public, ${pruned.removedPrivate} ảnh private ---`
  );
  console.log("Dọn dẹp dữ liệu vận hành thành công! Gói chụp, Concept, Đội ngũ và Tài khoản vẫn được giữ nguyên.");
}

main()
  .catch((err) => {
    console.error("Lỗi khi dọn dẹp dữ liệu vận hành:", err);
    process.exit(1);
  })
  .finally(async () => {
    await pool.end();
  });
