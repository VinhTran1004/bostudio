/**
 * @file backend/database/cleanBookings.js
 * @description Xóa sạch toàn bộ dữ liệu giao dịch phát sinh (reviews, notifications, audit_logs, photos, albums, bookings, photographer_leaves)
 * và dọn dẹp các file ảnh mồ côi trên đĩa, nhưng GIỮ NGUYÊN tài khoản (users), gói dịch vụ (services), concept (concepts) và thợ ảnh (photographers).
 */

import { pool } from "../src/config/db.js";
import { pruneOrphanStorageFiles } from "../src/utils/fileStorage.js";

async function cleanBookings() {
  console.log("Đang dọn sạch toàn bộ đơn đặt lịch, album, ảnh duyệt, đánh giá, thông báo và nhật ký...");

  const [reviewRes] = await pool.query("DELETE FROM reviews");
  const [notifRes] = await pool.query("DELETE FROM notifications");
  const [auditRes] = await pool.query("DELETE FROM audit_logs");
  const [photoRes] = await pool.query("DELETE FROM photos");
  const [albumRes] = await pool.query("DELETE FROM albums");
  const [bookingRes] = await pool.query("DELETE FROM bookings");
  const [leaveRes] = await pool.query("DELETE FROM photographer_leaves");

  const pruned = await pruneOrphanStorageFiles(pool);

  console.log("Đã xóa:");
  console.log(` - ${reviewRes.affectedRows} đánh giá (reviews)`);
  console.log(` - ${notifRes.affectedRows} thông báo (notifications)`);
  console.log(` - ${auditRes.affectedRows} nhật ký hoạt động (audit_logs)`);
  console.log(` - ${photoRes.affectedRows} ảnh trong album (photos)`);
  console.log(` - ${albumRes.affectedRows} bộ ảnh (albums)`);
  console.log(` - ${bookingRes.affectedRows} đơn đặt lịch (bookings)`);
  console.log(` - ${leaveRes.affectedRows} lịch nghỉ phép (photographer_leaves)`);
  console.log(` - ${pruned.removedPublic + pruned.removedPrivate} tệp ảnh mồ côi trên ổ đĩa`);
  console.log("Đã giữ nguyên: users, services, concepts, photographers. Sẵn sàng kiểm thử mới!");
}

cleanBookings()
  .catch((err) => {
    console.error("Lỗi khi xóa dữ liệu:", err?.code || err?.message);
    process.exit(1);
  })
  .finally(async () => {
    await pool.end();
  });
