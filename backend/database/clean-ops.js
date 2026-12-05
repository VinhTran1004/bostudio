/**
 * @file backend/database/clean-ops.js
 * @description Script dọn sạch toàn bộ dữ liệu vận hành phát sinh (đơn đặt lịch, bộ ảnh, ảnh, đánh giá,
 * thông báo, nhật ký hoạt động, lịch nghỉ phép) — GIỮ NGUYÊN 100% gói dịch vụ, chủ đề chụp, nhiếp ảnh gia và tài khoản.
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
  "danh_gia",
  "thong_bao",
  "nhat_ky_hoat_dong",
  "giao_dich_thanh_toan",
  "anh_trong_bo",
  "bo_anh",
  "don_dat_lich",
  "lich_nghi_phep",
];

async function main() {
  console.log("--- Đang dọn sạch 7 bảng dữ liệu vận hành (giữ nguyên Gói dịch vụ, Chủ đề chụp, Nhiếp ảnh gia & Người dùng) ---");

  for (const table of OPS_TABLES) {
    const [result] = await pool.query(`DELETE FROM \`${table}\``);
    console.log(`  ✓ ${table}: đã xóa ${result.affectedRows ?? 0} bản ghi`);
  }

  const pruned = await pruneOrphanStorageFiles(pool);
  console.log(
    `--- Đã dọn tệp ảnh mồ côi: ${pruned.removedPublic} ảnh public, ${pruned.removedPrivate} ảnh private ---`
  );
  console.log("Dọn dẹp dữ liệu vận hành thành công! Gói chụp, Chủ đề, Đội ngũ và Tài khoản vẫn được giữ nguyên.");
}

main()
  .catch((err) => {
    console.error("Lỗi khi dọn dẹp dữ liệu vận hành:", err);
    process.exit(1);
  })
  .finally(async () => {
    await pool.end();
  });
