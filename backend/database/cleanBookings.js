/**
 * @file backend/database/cleanBookings.js
 * @description Xóa sạch toàn bộ dữ liệu giao dịch phát sinh (danh_gia, thong_bao, nhat_ky_hoat_dong, anh_trong_bo, bo_anh, don_dat_lich, lich_nghi_phep)
 * và dọn dẹp các file ảnh mồ côi trên đĩa, nhưng GIỮ NGUYÊN nguoi_dung, goi_dich_vu, chu_de_chup và nhiep_anh_gia.
 */

import { pool } from "../src/config/db.js";
import { pruneOrphanStorageFiles } from "../src/utils/fileStorage.js";

async function cleanBookings() {
  console.log("Đang dọn sạch toàn bộ đơn đặt lịch, bộ ảnh, ảnh duyệt, đánh giá, thông báo và nhật ký...");

  const [reviewRes] = await pool.query("DELETE FROM danh_gia");
  const [notifRes] = await pool.query("DELETE FROM thong_bao");
  const [auditRes] = await pool.query("DELETE FROM nhat_ky_hoat_dong");
  const [photoRes] = await pool.query("DELETE FROM anh_trong_bo");
  const [albumRes] = await pool.query("DELETE FROM bo_anh");
  const [bookingRes] = await pool.query("DELETE FROM don_dat_lich");
  const [leaveRes] = await pool.query("DELETE FROM lich_nghi_phep");

  const pruned = await pruneOrphanStorageFiles(pool);

  console.log("Đã xóa:");
  console.log(` - ${reviewRes.affectedRows} đánh giá (danh_gia)`);
  console.log(` - ${notifRes.affectedRows} thông báo (thong_bao)`);
  console.log(` - ${auditRes.affectedRows} nhật ký hoạt động (nhat_ky_hoat_dong)`);
  console.log(` - ${photoRes.affectedRows} ảnh trong bộ ảnh (anh_trong_bo)`);
  console.log(` - ${albumRes.affectedRows} bộ ảnh (bo_anh)`);
  console.log(` - ${bookingRes.affectedRows} đơn đặt lịch (don_dat_lich)`);
  console.log(` - ${leaveRes.affectedRows} lịch nghỉ phép (lich_nghi_phep)`);
  console.log(` - ${pruned.removedPublic + pruned.removedPrivate} tệp ảnh mồ côi trên ổ đĩa`);
  console.log("Đã giữ nguyên: nguoi_dung, goi_dich_vu, chu_de_chup, nhiep_anh_gia. Sẵn sàng kiểm thử mới!");
}

cleanBookings()
  .catch((err) => {
    console.error("Lỗi khi xóa dữ liệu:", err?.code || err?.message);
    process.exit(1);
  })
  .finally(async () => {
    await pool.end();
  });
