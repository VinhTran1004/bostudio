/**
 * @file backend/database/seed.js
 * @description Script nạp dữ liệu mẫu phong phú vào MySQL bằng mysql2 (SQL thuần) cho cả 3 vai trò:
 * ADMIN, PHOTOGRAPHER, CUSTOMER — gồm 6 gói dịch vụ × 3 concept (18 concept), 3 nhiếp ảnh gia,
 * 4 đánh giá xác thực cùng bộ ảnh thực tế phù hợp từng chủ đề.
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

  console.log("--- Đang tạo tài khoản cho 3 vai trò (ADMIN / PHOTOGRAPHER / CUSTOMER) ---");
  const salt = await bcrypt.genSalt(10);
  const passwordHash = await bcrypt.hash("123456789", salt);

  const adminId = uuidv4();
  const photogUser1Id = uuidv4();
  const customer1Id = uuidv4();
  const customer2Id = uuidv4();
  const customer3Id = uuidv4();
  const customer4Id = uuidv4();
  const customer5Id = uuidv4();
  const customer6Id = uuidv4();

  await pool.query(
    `INSERT INTO users (id, email, password_hash, full_name, role, phone) VALUES
     (?, ?, ?, ?, ?, ?),
     (?, ?, ?, ?, ?, ?),
     (?, ?, ?, ?, ?, ?),
     (?, ?, ?, ?, ?, ?),
     (?, ?, ?, ?, ?, ?),
     (?, ?, ?, ?, ?, ?),
     (?, ?, ?, ?, ?, ?),
     (?, ?, ?, ?, ?, ?)`,
    [
      adminId, "admin@gmail.com", passwordHash, "Quản trị viên Bơ Studio", "ADMIN", "0901234567",
      photogUser1Id, "thoanh@gmail.com", passwordHash, "Hoàng Nam", "PHOTOGRAPHER", "0912345678",
      customer1Id, "khachhang@gmail.com", passwordHash, "Nguyễn Lan Anh", "CUSTOMER", "0987654321",
      customer2Id, "minhquan.tran@gmail.com", passwordHash, "Trần Minh Quân", "CUSTOMER", "0978112233",
      customer3Id, "thaochi.le@gmail.com", passwordHash, "Lê Thảo Chi", "CUSTOMER", "0966554433",
      customer4Id, "giahan.pham@gmail.com", passwordHash, "Phạm Gia Hân", "CUSTOMER", "0945112244",
      customer5Id, "nhatminh.vu@gmail.com", passwordHash, "Vũ Nhật Minh", "CUSTOMER", "0934223355",
      customer6Id, "thuha.dang@gmail.com", passwordHash, "Đặng Thu Hà", "CUSTOMER", "0919334466",
    ]
  );

  console.log("--- Đang tạo 3 Nhiếp ảnh gia (liên kết tài khoản đăng nhập) ---");
  const photog1Id = uuidv4();
  const photog2Id = uuidv4();
  const photog3Id = uuidv4();

  await pool.query(
    `INSERT INTO photographers (id, full_name, specialty, experience_years, avatar_url, bio, user_id) VALUES
     (?, ?, ?, ?, ?, ?, ?),
     (?, ?, ?, ?, ?, ?, ?),
     (?, ?, ?, ?, ?, ?, ?)`,
    [
      photog1Id,
      "Hoàng Nam",
      "Chân dung Nàng thơ, Áo dài & Ánh sáng tự nhiên",
      6,
      "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=600&q=80",
      "Hơn 6 năm chuyên sâu nhiếp ảnh ánh sáng tự nhiên, tận tâm hướng dẫn biểu cảm giúp khách hàng thả lỏng tự nhiên nhất trước ống kính.",
      photogUser1Id,
      photog2Id,
      "Minh Trang",
      "Couple, Lookbook & Concept Cổ điển",
      5,
      "https://images.unsplash.com/photo-1580489944761-15a19d654956?auto=format&fit=crop&w=600&q=80",
      "Tỉ mỉ trong bố cục và sắc độ màu film, định hình phong cách cá nhân mang hơi thở tạp chí hiện đại và giàu cảm xúc.",
      null,
      photog3Id,
      "Đức Anh",
      "Profile Doanh nhân, Gia đình & Ngoại cảnh",
      4,
      "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=600&q=80",
      "Thành thạo kỹ thuật kiểm soát đèn Studio và bắt trọn khoảnh khắc tự nhiên của gia đình, nhóm bạn trong không gian ấm áp.",
      null,
    ]
  );

  console.log("--- Đang tạo 6 Gói Dịch vụ & 18 Concept (mỗi gói đúng 3 concept) ---");
  const serviceMuseId = uuidv4();
  const serviceAoDaiId = uuidv4();
  const serviceCoupleId = uuidv4();
  const serviceProfileId = uuidv4();
  const serviceGroupId = uuidv4();
  const serviceFamilyId = uuidv4();

  await pool.query(
    `INSERT INTO services (id, name, description, duration, base_price, included_retouch_count, extra_retouch_price, image_url) VALUES
     (?, ?, ?, ?, ?, ?, ?, ?),
     (?, ?, ?, ?, ?, ?, ?, ?),
     (?, ?, ?, ?, ?, ?, ?, ?),
     (?, ?, ?, ?, ?, ?, ?, ?),
     (?, ?, ?, ?, ?, ?, ?, ?),
     (?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      serviceMuseId,
      "Chụp Concept Nàng Thơ",
      "Gói chụp chân dung cá nhân lưu giữ thanh xuân trong phòng ánh sáng tự nhiên riêng tư, chỉnh màu trong trẻo theo từng gương mặt.",
      "90 - 120 phút",
      1200000,
      10,
      50000,
      "https://images.unsplash.com/photo-1502823403499-6ccfcf4fb453?auto=format&fit=crop&w=900&q=85",

      serviceAoDaiId,
      "Chụp Ảnh Áo Dài Truyền Thống & Cách Tân",
      "Tôn vinh nét duyên dáng thanh lịch của tà áo dài Việt trong ánh sáng mềm tại Studio hoặc bối cảnh di sản, phố cổ và mùa hoa Hà Nội.",
      "120 phút",
      1650000,
      12,
      50000,
      "https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=900&q=85",

      serviceCoupleId,
      "Chụp Couple / Kỷ Niệm",
      "Gói chụp dành riêng cho các cặp đôi và Pre-wedding tối giản, ghi dấu cảm xúc ngọt ngào tại Studio hoặc ngoại cảnh Hà Nội.",
      "120 - 150 phút",
      2100000,
      15,
      50000,
      "https://images.unsplash.com/photo-1516589178581-6cd7833ae3b2?auto=format&fit=crop&w=900&q=85",

      serviceProfileId,
      "Chụp Profile Cá Nhân & Lookbook",
      "Xây dựng hình ảnh chuyên nghiệp cho doanh nhân, nghệ sĩ hoặc bộ Lookbook thời trang với hệ thống đèn Studio chuẩn màu.",
      "90 phút",
      1500000,
      12,
      60000,
      "https://images.unsplash.com/photo-1531746020798-e6953c6e8e04?auto=format&fit=crop&w=900&q=85",

      serviceGroupId,
      "Chụp Nhóm Bạn / Kỷ Yếu",
      "Lưu giữ kỷ niệm thanh xuân cho nhóm 3 – 6 bạn thân với đủ ảnh tập thể, ảnh nhóm nhỏ và chân dung cá nhân từng thành viên.",
      "120 phút",
      2400000,
      20,
      45000,
      "https://images.unsplash.com/photo-1529156069898-49953e39b3ac?auto=format&fit=crop&w=900&q=85",

      serviceFamilyId,
      "Chụp Gia Đình Ấm Áp",
      "Không gian chụp riêng tư, thoáng đãng và thân thiện với trẻ nhỏ — ghi lại khoảnh khắc sum vầy ấm áp qua từng thế hệ.",
      "120 phút",
      2600000,
      18,
      50000,
      "https://images.unsplash.com/photo-1511895426328-dc8714191300?auto=format&fit=crop&w=900&q=85",
    ]
  );

  // 18 Concept (6 gói × 3 concept)
  const conceptsData = [
    // 1. Chụp Concept Nàng Thơ (3 concept)
    [
      uuidv4(), serviceMuseId, "Nắng Sớm Bên Cửa Sổ",
      "Ánh nắng mềm xuyên qua rèm voan trắng tại Studio, tôn lên đường nét thanh thoát và làn da tự nhiên không gắt sáng.",
      "Tại Bơ Studio", 0,
      "https://images.unsplash.com/photo-1502823403499-6ccfcf4fb453?auto=format&fit=crop&w=900&q=85",
    ],
    [
      uuidv4(), serviceMuseId, "Cổ Điển Thập Niên 90",
      "Chất màu film hoài niệm với ánh đèn vàng ấm, trang phục tối giản đậm chất điện ảnh Hồng Kông cổ điển.",
      "Tại Bơ Studio", 250000,
      "https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=900&q=85",
    ],
    [
      uuidv4(), serviceMuseId, "Nàng Thơ Vườn Hoa Thu",
      "Bối cảnh vườn cây xanh mát ngập nắng chiều Hà Nội, kết hợp phụ kiện hoa tươi và váy linen bay nhẹ tự nhiên.",
      "Ngoại cảnh Hà Nội", 300000,
      "https://images.unsplash.com/photo-1488426862026-3ee34a7d66df?auto=format&fit=crop&w=900&q=85",
    ],

    // 2. Chụp Ảnh Áo Dài Truyền Thống & Cách Tân (3 concept)
    [
      uuidv4(), serviceAoDaiId, "Áo Dài Nắng Sớm Studio",
      "Bối cảnh phông lụa kem tối giản kết hợp bình hoa sen, quạt giấy và ánh sáng cửa sổ dịu nhẹ tôn lên phom dáng thướt tha của tà áo dài.",
      "Tại Bơ Studio", 0,
      "https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=900&q=85",
    ],
    [
      uuidv4(), serviceAoDaiId, "Áo Dài Phố Cổ & Hoàng Thành",
      "Dạo bước bên bức tường vàng rêu phong, khung cửa gỗ cổ kính của Hà Nội với sắc màu film hoài niệm đậm nét thanh lịch.",
      "Ngoại cảnh Phố Cổ, Hà Nội", 300000,
      "https://images.unsplash.com/photo-1492633423870-43d1cd2775eb?auto=format&fit=crop&w=900&q=85",
    ],
    [
      uuidv4(), serviceAoDaiId, "Áo Dài Mùa Hoa & Hồ Tây",
      "Ghi lại vẻ dịu dàng giữa khung cảnh hồ nước lộng gió và sắc hoa theo mùa (sen hạ, cúc họa mi thu, đào xuân) trong ánh nắng dịu.",
      "Ngoại cảnh Hồ Tây, Hà Nội", 350000,
      "https://images.unsplash.com/photo-1469334031218-e382a71b716b?auto=format&fit=crop&w=900&q=85",
    ],

    // 3. Chụp Couple / Kỷ Niệm (3 concept)
    [
      uuidv4(), serviceCoupleId, "Tối Giản Chuẩn Hàn Quốc",
      "Phông nền kem trơn thanh lịch, tập trung trọn vẹn vào ánh mắt và cử chỉ tình cảm tinh tế của hai người.",
      "Tại Bơ Studio", 0,
      "https://images.unsplash.com/photo-1520854221256-17451cc331bf?auto=format&fit=crop&w=900&q=85",
    ],
    [
      uuidv4(), serviceCoupleId, "Chuyện Tình Hoàng Hôn",
      "Bắt trọn khoảnh khắc dạo bước dưới nắng chiều vàng dịu bên hồ, tự nhiên và giàu chất điện ảnh.",
      "Ngoại cảnh Hồ Tây, Hà Nội", 350000,
      "https://images.unsplash.com/photo-1522673607200-164d1b6ce486?auto=format&fit=crop&w=900&q=85",
    ],
    [
      uuidv4(), serviceCoupleId, "Phố Cổ Tình Tự",
      "Lang thang góc quán cà phê xưa và những con phố rợp bóng cây Hà Nội, lưu giữ cảm xúc mộc mạc như thước phim tình cảm.",
      "Ngoại cảnh Phố Cổ, Hà Nội", 300000,
      "https://images.unsplash.com/photo-1519741497674-611481863552?auto=format&fit=crop&w=900&q=85",
    ],

    // 4. Chụp Profile Cá Nhân & Lookbook (3 concept)
    [
      uuidv4(), serviceProfileId, "Chân Dung Doanh Nhân Tối Giản",
      "Hệ đèn định khối sắc nét trên phông xám khói và kem nhạt, tạo phong thái tự tin, đáng tin cậy cho hồ sơ cá nhân.",
      "Tại Bơ Studio", 0,
      "https://images.unsplash.com/photo-1560250097-0b93528c311a?auto=format&fit=crop&w=900&q=85",
    ],
    [
      uuidv4(), serviceProfileId, "Lookbook Editorial Thời Trang",
      "Khai thác ánh sáng tương phản nghệ thuật cùng bố cục tạp chí, làm nổi bật chất liệu và phom dáng trang phục.",
      "Tại Bơ Studio", 300000,
      "https://images.unsplash.com/photo-1509631179647-0177331693ae?auto=format&fit=crop&w=900&q=85",
    ],
    [
      uuidv4(), serviceProfileId, "Chân Dung Đen Trắng Monochrome",
      "Phong cách nghệ thuật đen trắng tối giản, tập trung tối đa vào ánh mắt, biểu cảm và cá tính riêng biệt không lỗi thời.",
      "Tại Bơ Studio", 150000,
      "https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?auto=format&fit=crop&w=900&q=85&sat=-100&con=15",
    ],

    // 5. Chụp Nhóm Bạn / Kỷ Yếu (3 concept)
    [
      uuidv4(), serviceGroupId, "Thanh Xuân Sân Trường",
      "Ghi lại năng lượng rực rỡ của hội bạn thân dưới tán cây nắng sớm, vừa tự nhiên vừa giàu cảm xúc kỷ niệm.",
      "Ngoại cảnh Hà Nội", 250000,
      "https://images.unsplash.com/photo-1511632765486-a01980e01a18?auto=format&fit=crop&w=900&q=85",
    ],
    [
      uuidv4(), serviceGroupId, "Hội Bạn Thân Picnic Cuối Tuần",
      "Bối cảnh bãi cỏ xanh và thảm picnic vintage nhẹ nhàng, thoải mái vui đùa để bắt trọn tiếng cười thật nhất.",
      "Ngoại cảnh Công viên Yên Sở", 300000,
      "https://images.unsplash.com/photo-1543269865-cbf427effbad?auto=format&fit=crop&w=900&q=85",
    ],
    [
      uuidv4(), serviceGroupId, "Nhóm Bạn Studio Tối Giản",
      "Phông nền sáng hiện đại kết hợp ghế khối và phụ kiện vui nhộn — tạo bộ ảnh nhóm trẻ trung chuẩn Hàn Quốc mà không lo nắng mưa.",
      "Tại Bơ Studio", 0,
      "https://images.unsplash.com/photo-1529156069898-49953e39b3ac?auto=format&fit=crop&w=900&q=85",
    ],

    // 6. Chụp Gia Đình Ấm Áp (3 concept)
    [
      uuidv4(), serviceFamilyId, "Gia Đình Ấm Áp Ánh Sáng Tự Nhiên",
      "Không gian Studio ngập nắng dịu với ghế sofa kem và thảm mộc, giúp cả nhà và em bé thoải mái như ở nhà.",
      "Tại Bơ Studio", 0,
      "https://images.unsplash.com/photo-1609220136736-443140cffec6?auto=format&fit=crop&w=900&q=85",
    ],
    [
      uuidv4(), serviceFamilyId, "Gia Đình Dã Ngoại Nắng Chiều",
      "Khoảnh khắc bố mẹ và các bé vui đùa tự nhiên giữa công viên xanh mát, ngập tràn tiếng cười và ánh nắng vàng dịu.",
      "Ngoại cảnh Công viên Hà Nội", 300000,
      "https://images.unsplash.com/photo-1542037104857-ffbb0b9155fb?auto=format&fit=crop&w=900&q=85",
    ],
    [
      uuidv4(), serviceFamilyId, "Kỷ Niệm Đại Gia Đình Cổ Điển",
      "Bố cục trang trọng, ánh sáng đèn Studio đồng đều trên phông nền trầm ấm — lý tưởng để in khung treo phòng khách bền đẹp nhiều năm.",
      "Tại Bơ Studio", 200000,
      "https://images.unsplash.com/photo-1511895426328-dc8714191300?auto=format&fit=crop&w=900&q=85",
    ],
  ];

  const conceptPlaceholders = conceptsData.map(() => "(?, ?, ?, ?, ?, ?, ?)").join(",\n     ");
  await pool.query(
    `INSERT INTO concepts (id, service_id, name, description, location, extra_price, image_url) VALUES
     ${conceptPlaceholders}`,
    conceptsData.flat()
  );

  const c1 = conceptsData[0][0];
  const c2 = conceptsData[1][0];
  const c4 = conceptsData[3][0];
  const c7 = conceptsData[6][0];
  const c10 = conceptsData[9][0];
  const c13 = conceptsData[12][0];
  const c16 = conceptsData[15][0];

  console.log("--- Đang tạo Đơn đặt lịch mẫu, Album Duyệt ảnh & 6 Đánh giá xác thực 5 sao ---");
  const nowVN = new Date(Date.now() + 7 * 60 * 60 * 1000);
  const todayStr = nowVN.toISOString().slice(0, 10);
  const pastDate1 = new Date(nowVN.getTime() - 18 * 86400000).toISOString().slice(0, 10);
  const pastDate2 = new Date(nowVN.getTime() - 14 * 86400000).toISOString().slice(0, 10);
  const pastDate3 = new Date(nowVN.getTime() - 10 * 86400000).toISOString().slice(0, 10);
  const pastDate4 = new Date(nowVN.getTime() - 7 * 86400000).toISOString().slice(0, 10);
  const pastDate5 = new Date(nowVN.getTime() - 4 * 86400000).toISOString().slice(0, 10);
  const pastDate6 = new Date(nowVN.getTime() - 2 * 86400000).toISOString().slice(0, 10);

  const activeBookingId = uuidv4();
  const doneB1 = uuidv4();
  const doneB2 = uuidv4();
  const doneB3 = uuidv4();
  const doneB4 = uuidv4();
  const doneB5 = uuidv4();
  const doneB6 = uuidv4();

  await pool.query(
    `INSERT INTO bookings (id, user_id, service_id, concept_id, photographer_id, booking_date, time_slot, total_price, deposit_amount, paid_amount, is_fully_paid, payment_method, status, client_note)
     VALUES
     (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?),
     (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?),
     (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?),
     (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?),
     (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?),
     (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?),
     (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      activeBookingId, customer1Id, serviceMuseId, c1, photog1Id, todayStr, "08:30 - 10:30", 1200000, 360000, 360000, false, "VIETQR", "CHO_DUYET_ANH", "Ưu tiên chụp góc nghiêng bên trái giúp mình nhé.",
      doneB1, customer1Id, serviceAoDaiId, c4, photog1Id, pastDate1, "08:30 - 10:30", 1650000, 495000, 1650000, true, "VIETQR", "HOAN_THANH", "Mình mặc áo dài lụa màu kem, nhờ anh chỉnh màu dịu nhẹ.",
      doneB2, customer2Id, serviceCoupleId, c7, photog2Id, pastDate2, "10:30 - 12:30", 2100000, 630000, 2100000, true, "VIETQR", "HOAN_THANH", "Kỷ niệm 3 năm quen nhau.",
      doneB3, customer3Id, serviceProfileId, c10, photog3Id, pastDate3, "08:30 - 10:30", 1500000, 450000, 1500000, true, "VIETQR", "HOAN_THANH", "Cần ảnh profile dùng cho LinkedIn và hội thảo.",
      doneB4, customer4Id, serviceFamilyId, c16, photog3Id, pastDate4, "08:30 - 10:30", 2600000, 780000, 2600000, true, "VIETQR", "HOAN_THANH", "Gia đình 4 người có bé 3 tuổi.",
      doneB5, customer5Id, serviceGroupId, c13, photog2Id, pastDate5, "13:30 - 15:30", 2400000, 720000, 2400000, true, "VIETQR", "HOAN_THANH", "Nhóm 5 bạn chụp kỷ yếu cuối năm.",
      doneB6, customer6Id, serviceMuseId, c2, photog1Id, pastDate6, "10:30 - 12:30", 1450000, 435000, 1450000, true, "VIETQR", "HOAN_THANH", "Thích tone màu ấm cổ điển nhẹ nhàng.",
    ]
  );

  const albumId = uuidv4();
  await pool.query(
    `INSERT INTO albums (id, booking_id, title, status) VALUES (?, ?, ?, ?)`,
    [albumId, activeBookingId, "Bộ ảnh Nàng Thơ Nắng Sớm - Lan Anh", "CHO_KHACH_DUYET"]
  );

  await pool.query(
    `INSERT INTO photos (id, album_id, watermark_url, clean_url, is_selected, client_note) VALUES
      (?, ?, ?, ?, ?, ?),
      (?, ?, ?, ?, ?, ?),
      (?, ?, ?, ?, ?, ?),
      (?, ?, ?, ?, ?, ?)`,
    [
      uuidv4(), albumId,
      "https://images.unsplash.com/photo-1502823403499-6ccfcf4fb453?auto=format&fit=crop&w=800&q=80",
      "https://images.unsplash.com/photo-1502823403499-6ccfcf4fb453?auto=format&fit=crop&w=800&q=80",
      false, null,
      uuidv4(), albumId,
      "https://images.unsplash.com/photo-1529626455594-4ff0802cfb7e?auto=format&fit=crop&w=800&q=80",
      "https://images.unsplash.com/photo-1529626455594-4ff0802cfb7e?auto=format&fit=crop&w=800&q=80",
      true, "Tấm này nhờ studio làm da tự nhiên và giữ ánh nắng dịu trên tóc nhé.",
      uuidv4(), albumId,
      "https://images.unsplash.com/photo-1488426862026-3ee34a7d66df?auto=format&fit=crop&w=800&q=80",
      "https://images.unsplash.com/photo-1488426862026-3ee34a7d66df?auto=format&fit=crop&w=800&q=80",
      true, "Bức này mình ưng nhất, chỉnh kỹ giúp mình nha.",
      uuidv4(), albumId,
      "https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=800&q=80",
      "https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=800&q=80",
      false, null,
    ]
  );

  await pool.query(
    `INSERT INTO reviews (id, booking_id, user_id, service_id, photographer_id, service_rating, photographer_rating, comment) VALUES
      (?, ?, ?, ?, ?, ?, ?, ?),
      (?, ?, ?, ?, ?, ?, ?, ?),
      (?, ?, ?, ?, ?, ?, ?, ?),
      (?, ?, ?, ?, ?, ?, ?, ?),
      (?, ?, ?, ?, ?, ?, ?, ?),
      (?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      uuidv4(), doneB1, customer1Id, serviceAoDaiId, photog1Id, 5, 5,
      "Chụp áo dài tại Bơ Studio cực kỳ ưng ý, ánh sáng mềm làm tà áo lụa lên màu thanh thoát. Anh Hoàng Nam hướng dẫn dáng tay rất duyên, cổng duyệt ảnh online cũng rất tiện chọn hình.",
      uuidv4(), doneB2, customer2Id, serviceCoupleId, photog2Id, 5, 5,
      "Hai đứa mình vốn ngại ống kính nhưng chị Minh Trang bắt khoảnh khắc tự nhiên quá. Điểm cộng lớn nhất là cổng duyệt ảnh online rất tiện, chọn ảnh và ghi chú ngay tại nhà không cần gửi qua lại rối mắt.",
      uuidv4(), doneB3, customer3Id, serviceProfileId, photog3Id, 5, 5,
      "Đèn studio đánh khối đẹp, xem ảnh trực tiếp trên màn hình chuẩn màu ngay lúc chụp nên yên tâm hoàn toàn. Nhận ảnh chỉnh sửa đúng hẹn sau 3 ngày, sắc nét và tự nhiên.",
      uuidv4(), doneB4, customer4Id, serviceFamilyId, photog3Id, 5, 5,
      "Nhà mình có bé 3 tuổi khá hiếu động nhưng nhân viên rất kiên nhẫn, phòng sạch sẽ ấm cúng. Cả nhà rất ưng bộ ảnh kỷ niệm, chắc chắn sẽ quay lại vào sinh nhật năm sau của bé.",
      uuidv4(), doneB5, customer5Id, serviceGroupId, photog2Id, 5, 5,
      "Nhóm mình 5 đứa chụp kỷ yếu ai cũng ngại tạo dáng mà vào phòng riêng thoải mái cười suốt buổi. Ảnh tập thể lẫn ảnh lẻ từng đứa đều rất tự nhiên, cả nhóm cùng chọn ảnh trên web cực nhanh.",
      uuidv4(), doneB6, customer6Id, serviceMuseId, photog1Id, 5, 5,
      "Phòng chụp riêng tư không ghép khách nên mình thả lỏng hoàn toàn. Ảnh chỉnh sửa giữ nguyên nét da thật chứ không bị bệt màu, đúng gu trong trẻo mình tìm bấy lâu nay.",
    ]
  );

  // Tự động sinh Friendly Slug cho toàn bộ services, concepts, photographers vừa nạp
  await ensureSchemaUpgrades();

  const pruned = await pruneOrphanStorageFiles(pool);
  console.log(`--- Đã dọn dẹp file mồ côi: ${pruned.removedPublic} ảnh public, ${pruned.removedPrivate} ảnh private ---`);
  console.log("Khởi tạo Seed dữ liệu mẫu (6 gói × 3 concept = 18 concept, 3 thợ ảnh, 6 đánh giá) thành công!");
}

main()
  .catch((err) => {
    console.error("Lỗi seed dữ liệu:", err);
    process.exit(1);
  })
  .finally(async () => {
    await pool.end();
  });
