/**
 * @file backend/database/seed.js
 * @description Script nạp dữ liệu mẫu phong phú vào 11 bảng tiếng Việt không dấu của MySQL bằng mysql2 (SQL thuần)
 * cho cả 3 vai trò: ADMIN, PHOTOGRAPHER, CUSTOMER — gồm 6 gói dịch vụ × 3 chủ đề (18 chủ đề), 3 nhiếp ảnh gia,
 * 6 đánh giá xác thực 5 sao cùng bộ ảnh thực tế phù hợp từng chủ đề.
 */

import bcrypt from "bcryptjs";
import { v4 as uuidv4 } from "uuid";
import { pool } from "../src/config/db.js";
import { ensureSchemaUpgrades } from "../src/config/migrate.js";
import { pruneOrphanStorageFiles } from "../src/utils/fileStorage.js";

async function main() {
  await ensureSchemaUpgrades();

  console.log("--- Đang làm sạch dữ liệu cũ trên cả 11 bảng tiếng Việt ---");
  await pool.query("DELETE FROM danh_gia");
  await pool.query("DELETE FROM thong_bao");
  await pool.query("DELETE FROM nhat_ky_hoat_dong");
  await pool.query("DELETE FROM anh_trong_bo");
  await pool.query("DELETE FROM bo_anh");
  await pool.query("DELETE FROM don_dat_lich");
  await pool.query("DELETE FROM lich_nghi_phep");
  await pool.query("DELETE FROM chu_de_chup");
  await pool.query("DELETE FROM goi_dich_vu");
  await pool.query("DELETE FROM nhiep_anh_gia");
  await pool.query("DELETE FROM nguoi_dung");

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
    `INSERT INTO nguoi_dung (ma_nguoi_dung, email, mat_khau_ma_hoa, ho_ten, vai_tro, so_dien_thoai) VALUES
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
    `INSERT INTO nhiep_anh_gia (ma_nhiep_anh_gia, ho_ten, so_truong, so_nam_kinh_nghiem, anh_dai_dien, gioi_thieu, ma_nguoi_dung) VALUES
     (?, ?, ?, ?, ?, ?, ?),
     (?, ?, ?, ?, ?, ?, ?),
     (?, ?, ?, ?, ?, ?, ?)`,
    [
      photog1Id,
      "Hoàng Nam",
      "Chân dung Nàng thơ, Áo dài & Ánh sáng tự nhiên",
      6,
      "/photographers/hoang-nam.jpg",
      "Hơn 6 năm chuyên sâu nhiếp ảnh ánh sáng tự nhiên, tận tâm hướng dẫn biểu cảm giúp khách hàng thả lỏng tự nhiên nhất trước ống kính.",
      photogUser1Id,
      photog2Id,
      "Minh Trang",
      "Couple, Lookbook & Concept Cổ điển",
      5,
      "/photographers/minh-trang.jpg",
      "Tỉ mỉ trong bố cục và sắc độ màu film, định hình phong cách cá nhân mang hơi thở tạp chí hiện đại và giàu cảm xúc.",
      null,
      photog3Id,
      "Đức Anh",
      "Profile Doanh nhân, Gia đình & Ngoại cảnh",
      4,
      "/photographers/duc-anh.jpg",
      "Thành thạo kỹ thuật kiểm soát đèn Studio và bắt trọn khoảnh khắc tự nhiên của gia đình, nhóm bạn trong không gian ấm áp.",
      null,
    ]
  );

  console.log("--- Đang tạo 6 Gói Dịch vụ & 18 Chủ đề (mỗi gói đúng 3 chủ đề) ---");
  const serviceMuseId = uuidv4();
  const serviceAoDaiId = uuidv4();
  const serviceCoupleId = uuidv4();
  const serviceProfileId = uuidv4();
  const serviceGroupId = uuidv4();
  const serviceFamilyId = uuidv4();

  await pool.query(
    `INSERT INTO goi_dich_vu (ma_goi_dich_vu, ten_goi, mo_ta, thoi_luong, gia_co_ban, so_anh_chinh_sua_mac_dinh, phi_chinh_sua_them, anh_bia) VALUES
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
      "/services/service-nang-tho.jpg",

      serviceAoDaiId,
      "Chụp Ảnh Áo Dài Truyền Thống & Cách Tân",
      "Tôn vinh nét duyên dáng thanh lịch của tà áo dài Việt trong ánh sáng mềm tại Studio hoặc bối cảnh di sản, phố cổ và mùa hoa Hà Nội.",
      "120 phút",
      1650000,
      12,
      50000,
      "/services/service-ao-dai.jpg",

      serviceCoupleId,
      "Chụp Couple / Kỷ Niệm",
      "Gói chụp dành riêng cho các cặp đôi và Pre-wedding tối giản, ghi dấu cảm xúc ngọt ngào tại Studio hoặc ngoại cảnh Hà Nội.",
      "120 - 150 phút",
      2100000,
      15,
      50000,
      "/services/service-couple.jpg",

      serviceProfileId,
      "Chụp Profile Cá Nhân & Lookbook",
      "Xây dựng hình ảnh chuyên nghiệp cho doanh nhân, nghệ sĩ hoặc bộ Lookbook thời trang với hệ thống đèn Studio chuẩn màu.",
      "90 phút",
      1500000,
      12,
      60000,
      "/services/service-profile.jpg",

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
      "/services/service-gia-dinh.jpg",
    ]
  );

  // 24 Chủ đề chụp (6 gói × 4 chủ đề)
  const conceptsData = [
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
    // +6 Chủ đề bổ sung (mỗi gói thêm 1 chủ đề, tổng 24 chủ đề)
    [
      uuidv4(), serviceMuseId, "Nàng Thơ Linen & Trà Chiều",
      "Không gian phòng nắng nhẹ bên bàn trà mộc, váy linen tông kem và bình hoa khô tạo nên những khung hình trong trẻo, dịu dàng.",
      "Tại Bơ Studio", 150000,
      "/services/service-nang-tho.jpg",
    ],
    [
      uuidv4(), serviceAoDaiId, "Áo Dài Lụa Sen Sớm",
      "Ánh nắng sớm dịu nhẹ tôn lên chất liệu lụa tơ tằm cùng đóa sen thanh khiết trong không gian tường vôi tối giản đầy chất thơ.",
      "Tại Bơ Studio", 200000,
      "/services/service-ao-dai.jpg",
    ],
    [
      uuidv4(), serviceCoupleId, "Hẹn Hò Vườn Nắng Chiều",
      "Ghi lại những cái nắm tay và nụ cười tự nhiên của hai bạn giữa khu vườn xanh ngập nắng vàng cuối chiều đầy lãng mạn.",
      "Ngoại cảnh Hà Nội", 300000,
      "/services/service-couple.jpg",
    ],
    [
      uuidv4(), serviceProfileId, "Editorial Nghệ Sĩ & Thương Hiệu Cá Nhân",
      "Phong cách tạp chí tối giản với blazer tông trầm – kem và ánh sáng định khối mềm, khẳng định dấu ấn chuyên nghiệp đầy cuốn hút.",
      "Tại Bơ Studio", 250000,
      "/services/service-profile.jpg",
    ],
    [
      uuidv4(), serviceGroupId, "Tiệc Trà Thanh Xuân Trong Phòng Nắng",
      "Không gian phòng chụp trần cao với sofa kem và ánh sáng tự nhiên ngập tràn, để cả nhóm bạn thân thỏa sức trò chuyện và lưu giữ khoảnh khắc ấm cúng.",
      "Tại Bơ Studio", 150000,
      "https://images.unsplash.com/photo-1524250502761-1ac6f2e30d43?auto=format&fit=crop&w=900&q=85",
    ],
    [
      uuidv4(), serviceFamilyId, "Tổ Ấm Cuối Tuần Bên Sofa Kem",
      "Khoảnh khắc sum vầy giản dị của bố mẹ và bé trên chiếc sofa kem mềm mại dưới ánh nắng cửa sổ, giữ trọn nụ cười hồn nhiên của tuổi thơ.",
      "Tại Bơ Studio", 150000,
      "/services/service-gia-dinh.jpg",
    ],
  ];

  const conceptPlaceholders = conceptsData.map(() => "(?, ?, ?, ?, ?, ?, ?)").join(",\n     ");
  await pool.query(
    `INSERT INTO chu_de_chup (ma_chu_de_chup, ma_goi_dich_vu, ten_chu_de, mo_ta, dia_diem, phu_thu, anh_minh_hoa) VALUES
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

  console.log("--- Đang tạo Đơn đặt lịch mẫu, Bộ ảnh Duyệt & 6 Đánh giá xác thực 5 sao ---");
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
    `INSERT INTO don_dat_lich (ma_don_dat_lich, ma_nguoi_dung, ma_goi_dich_vu, ma_chu_de_chup, ma_nhiep_anh_gia, ngay_chup, khung_gio, tong_tien, tien_coc, so_tien_da_tra, da_thanh_toan_du, phuong_thuc_thanh_toan, trang_thai, ghi_chu_khach)
     VALUES
     (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?),
     (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?),
     (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?),
     (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?),
     (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?),
     (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?),
     (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      activeBookingId, customer1Id, serviceMuseId, c1, photog1Id, todayStr, "08:30 - 10:30", 1200000, 360000, 360000, false, "VNPAY", "CHO_DUYET_ANH", "Ưu tiên chụp góc nghiêng bên trái giúp mình nhé.",
      doneB1, customer1Id, serviceAoDaiId, c4, photog1Id, pastDate1, "08:30 - 10:30", 1650000, 495000, 1650000, true, "VNPAY", "HOAN_THANH", "Mình mặc áo dài lụa màu kem, nhờ anh chỉnh màu dịu nhẹ.",
      doneB2, customer2Id, serviceCoupleId, c7, photog2Id, pastDate2, "10:30 - 12:30", 2100000, 630000, 2100000, true, "VNPAY", "HOAN_THANH", "Kỷ niệm 3 năm quen nhau.",
      doneB3, customer3Id, serviceProfileId, c10, photog3Id, pastDate3, "08:30 - 10:30", 1500000, 450000, 1500000, true, "VNPAY", "HOAN_THANH", "Cần ảnh profile dùng cho LinkedIn và hội thảo.",
      doneB4, customer4Id, serviceFamilyId, c16, photog3Id, pastDate4, "08:30 - 10:30", 2600000, 780000, 2600000, true, "VNPAY", "HOAN_THANH", "Gia đình 4 người có bé 3 tuổi.",
      doneB5, customer5Id, serviceGroupId, c13, photog2Id, pastDate5, "13:30 - 15:30", 2400000, 720000, 2400000, true, "VNPAY", "HOAN_THANH", "Nhóm 5 bạn chụp kỷ yếu cuối năm.",
      doneB6, customer6Id, serviceMuseId, c2, photog1Id, pastDate6, "10:30 - 12:30", 1450000, 435000, 1450000, true, "VNPAY", "HOAN_THANH", "Thích tone màu ấm cổ điển nhẹ nhàng.",
    ]
  );

  const albumId = uuidv4();
  await pool.query(
    `INSERT INTO bo_anh (ma_bo_anh, ma_don_dat_lich, tieu_de, trang_thai) VALUES (?, ?, ?, ?)`,
    [albumId, activeBookingId, "Bộ ảnh Nàng Thơ Nắng Sớm - Lan Anh", "CHO_KHACH_DUYET"]
  );

  await pool.query(
    `INSERT INTO anh_trong_bo (ma_anh, ma_bo_anh, anh_xem_truoc, anh_goc_bao_mat, da_duoc_chon, ghi_chu_khach) VALUES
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
    `INSERT INTO danh_gia (ma_danh_gia, ma_don_dat_lich, ma_nguoi_dung, ma_goi_dich_vu, ma_nhiep_anh_gia, diem_dich_vu, diem_nhiep_anh_gia, nhan_xet) VALUES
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

  // Tự động sinh đường dẫn thân thiện (duong_dan) cho goi_dich_vu, chu_de_chup, nhiep_anh_gia
  await ensureSchemaUpgrades();

  const pruned = await pruneOrphanStorageFiles(pool);
  console.log(`--- Đã dọn dẹp file mồ côi: ${pruned.removedPublic} ảnh public, ${pruned.removedPrivate} ảnh private ---`);
  console.log("Khởi tạo Seed dữ liệu mẫu vào 11 bảng tiếng Việt thành công!");
}

main()
  .catch((err) => {
    console.error("Lỗi seed dữ liệu:", err);
    process.exit(1);
  })
  .finally(async () => {
    await pool.end();
  });
