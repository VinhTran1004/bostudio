/**
 * @file backend/database/seed.js
 * @description Script nạp dữ liệu mẫu chuẩn vào MySQL bằng mysql2 (SQL thuần) cho cả 3 vai trò:
 * ADMIN, PHOTOGRAPHER, CUSTOMER và tự động dọn tệp ảnh mồ côi.
 */

import bcrypt from "bcryptjs";
import { v4 as uuidv4 } from "uuid";
import { pool } from "../src/config/db.js";
import { ensureSchemaUpgrades } from "../src/config/migrate.js";
import { pruneOrphanStorageFiles } from "../src/utils/fileStorage.js";

async function main() {
  await ensureSchemaUpgrades();

  console.log("--- Đang làm sạch dữ liệu cũ trên cả 11 bảng ---");
  await pool.query("DELETE FROM reviews");
  await pool.query("DELETE FROM notifications");
  await pool.query("DELETE FROM audit_logs");
  await pool.query("DELETE FROM photos");
  await pool.query("DELETE FROM albums");
  await pool.query("DELETE FROM bookings");
  await pool.query("DELETE FROM photographer_leaves");
  await pool.query("DELETE FROM concepts");
  await pool.query("DELETE FROM services");
  await pool.query("DELETE FROM photographers");
  await pool.query("DELETE FROM users");

  console.log("--- Đang tạo tài khoản demo cho cả 3 vai trò (ADMIN / PHOTOGRAPHER / CUSTOMER) ---");
  const salt = await bcrypt.genSalt(10);
  const passwordHash = await bcrypt.hash("123456789", salt);

  const adminId = uuidv4();
  const photogUser1Id = uuidv4();
  const customerId = uuidv4();

  await pool.query(
    `INSERT INTO users (id, email, password_hash, full_name, role, phone) VALUES
     (?, ?, ?, ?, ?, ?),
     (?, ?, ?, ?, ?, ?),
     (?, ?, ?, ?, ?, ?)`,
    [
      adminId, "admin@gmail.com", passwordHash, "Quản trị viên Bơ Studio", "ADMIN", "0901234567",
      photogUser1Id, "thoanh@gmail.com", passwordHash, "Hoàng Nam", "PHOTOGRAPHER", "0912345678",
      customerId, "khachhang@gmail.com", passwordHash, "Nguyễn Lan Anh", "CUSTOMER", "0987654321",
    ]
  );

  console.log("--- Đang tạo thông tin Nhiếp ảnh gia (liên kết 1-1 tài khoản đăng nhập) ---");
  const photog1Id = uuidv4();
  const photog2Id = uuidv4();

  await pool.query(
    `INSERT INTO photographers (id, full_name, specialty, experience_years, avatar_url, bio, user_id) VALUES
     (?, ?, ?, ?, ?, ?, ?),
     (?, ?, ?, ?, ?, ?, ?)`,
    [
      photog1Id,
      "Hoàng Nam",
      "Chân dung Nàng thơ & Ánh sáng nghệ thuật",
      5,
      "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=600&q=80",
      "Yêu thích phong cách chụp tự nhiên, bắt trọn từng khoảnh khắc thanh xuân mộc mạc nhất.",
      photogUser1Id,
      photog2Id,
      "Minh Trang",
      "Lookbook & Concept Cổ điển",
      4,
      "https://images.unsplash.com/photo-1517841905240-472988babdf9?auto=format&fit=crop&w=600&q=80",
      "Tỉ mỉ trong từng khuôn hình, định hình phong cách cá nhân đậm chất điện ảnh.",
      null,
    ]
  );

  console.log("--- Đang tạo Gói Dịch vụ & Concept ---");
  const serviceMuseId = uuidv4();
  const serviceCoupleId = uuidv4();

  await pool.query(
    `INSERT INTO services (id, name, description, duration, base_price, included_retouch_count, extra_retouch_price, image_url) VALUES
     (?, ?, ?, ?, ?, ?, ?, ?),
     (?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      serviceMuseId,
      "Chụp Concept Nàng Thơ",
      "Gói chụp chân dung cá nhân lưu giữ thanh xuân với ánh sáng tự nhiên và phong cách trong trẻo.",
      "90 - 120 phút",
      1200000,
      10,
      50000,
      "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=800&q=80",
      serviceCoupleId,
      "Chụp Couple / Kỷ Niệm",
      "Gói chụp dành riêng cho các cặp đôi, ghi dấu tình yêu qua từng khoảnh khắc ngọt ngào.",
      "120 - 150 phút",
      2100000,
      15,
      50000,
      "https://images.unsplash.com/photo-1516589178581-6cd7833ae3b2?auto=format&fit=crop&w=800&q=80",
    ]
  );

  const concept1Id = uuidv4();
  const concept2Id = uuidv4();
  const concept3Id = uuidv4();

  await pool.query(
    `INSERT INTO concepts (id, service_id, name, description, location, extra_price, image_url) VALUES
     (?, ?, ?, ?, ?, ?, ?),
     (?, ?, ?, ?, ?, ?, ?),
     (?, ?, ?, ?, ?, ?, ?)`,
    [
      concept1Id,
      serviceMuseId,
      "Nắng Mùa Thu Trong Trẻo",
      "Tone màu ấm áp, set up hoa cỏ nhẹ nhàng và trang phục vintage thanh lịch.",
      "Bơ Studio & Ngoại cảnh",
      200000,
      "https://images.unsplash.com/photo-1524504388940-b1c1722653e1?auto=format&fit=crop&w=800&q=80",
      concept2Id,
      serviceMuseId,
      "Cổ Điển Thập Niên 90",
      "Chất màu film hoài niệm, trang phục tối giản đậm chất điện ảnh Hồng Kông.",
      "Tại Bơ Studio",
      300000,
      "https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=800&q=80",
      concept3Id,
      serviceCoupleId,
      "Chuyện Tình Mùa Hè",
      "Ánh hoàng hôn lãng mạn, tương tác tự nhiên không gượng gạo.",
      "Ngoại cảnh Hà Nội",
      150000,
      "https://images.unsplash.com/photo-1529156069898-49953e39b3ac?auto=format&fit=crop&w=800&q=80",
    ]
  );

  console.log("--- Đang tạo Đơn đặt lịch & Album Duyệt ảnh mẫu ---");
  const bookingId = uuidv4();
  const nowVN = new Date(Date.now() + 7 * 60 * 60 * 1000);
  const todayStr = nowVN.toISOString().slice(0, 10);

  await pool.query(
    `INSERT INTO bookings (id, user_id, service_id, concept_id, photographer_id, booking_date, time_slot, total_price, deposit_amount, paid_amount, payment_method, status, client_note)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      bookingId,
      customerId,
      serviceMuseId,
      concept1Id,
      photog1Id,
      todayStr,
      "08:30 - 10:30",
      1400000,
      420000,
      420000,
      "VIETQR",
      "CHO_DUYET_ANH",
      "Ưu tiên chụp góc nghiêng bên trái giúp mình nhé.",
    ]
  );

  const albumId = uuidv4();
  await pool.query(
    `INSERT INTO albums (id, booking_id, title, status) VALUES (?, ?, ?, ?)`,
    [albumId, bookingId, "Bộ ảnh Nàng Thơ Nắng Mùa Thu - Lan Anh", "CHO_KHACH_DUYET"]
  );

  await pool.query(
    `INSERT INTO photos (id, album_id, watermark_url, clean_url, is_selected, client_note) VALUES
      (?, ?, ?, ?, ?, ?),
      (?, ?, ?, ?, ?, ?),
      (?, ?, ?, ?, ?, ?),
      (?, ?, ?, ?, ?, ?)`,
    [
      uuidv4(), albumId,
      "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=800&q=80",
      "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=800&q=80",
      false, null,
      uuidv4(), albumId,
      "https://images.unsplash.com/photo-1524504388940-b1c1722653e1?auto=format&fit=crop&w=800&q=80",
      "https://images.unsplash.com/photo-1524504388940-b1c1722653e1?auto=format&fit=crop&w=800&q=80",
      true, "Tấm này nhờ studio làm da tự nhiên và làm ấm màu tóc lên xíu nhé.",
      uuidv4(), albumId,
      "https://images.unsplash.com/photo-1517841905240-472988babdf9?auto=format&fit=crop&w=800&q=80",
      "https://images.unsplash.com/photo-1517841905240-472988babdf9?auto=format&fit=crop&w=800&q=80",
      true, "Bức này mình thích nhất, chỉnh kỹ giúp mình nha.",
      uuidv4(), albumId,
      "https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=800&q=80",
      "https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=800&q=80",
      false, null,
    ]
  );

  const pruned = await pruneOrphanStorageFiles(pool);
  console.log(`--- Đã dọn dẹp file mồ côi: ${pruned.removedPublic} ảnh public, ${pruned.removedPrivate} ảnh private ---`);
  console.log("Khởi tạo Seed dữ liệu mẫu vào MySQL thành công!");
}

main()
  .catch((err) => {
    console.error("Lỗi seed dữ liệu:", err);
    process.exit(1);
  })
  .finally(async () => {
    await pool.end();
  });
