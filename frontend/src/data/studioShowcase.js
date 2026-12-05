/**
 * @file frontend/src/data/studioShowcase.js
 * @description Bộ ảnh nhiếp ảnh thực tế và dữ liệu biên tập chuyên sâu (Không gian phòng chụp,
 * Quy trình 5 bước, FAQ, Quyền lợi gói chụp, Moodboard & Gợi ý trang phục theo Concept).
 */

export const STUDIO_IMAGES = {
  heroMain: "https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=900&q=85",
  heroSideTop: "https://images.unsplash.com/photo-1519741497674-611481863552?auto=format&fit=crop&w=700&q=80",
  heroSideBottom: "https://images.unsplash.com/photo-1488426862026-3ee34a7d66df?auto=format&fit=crop&w=700&q=80",
  loginEditorial: "https://images.unsplash.com/photo-1554048612-b6a482bc67e5?auto=format&fit=crop&w=900&q=85",
  roomNatural: "/rooms/studio-room-01.jpg",
  roomStudioLight: "/rooms/studio-room-02.jpg",
  roomLounge: "/rooms/studio-room-03.jpg",
  gearCamera: "https://images.unsplash.com/photo-1516035069371-29a1b244cc32?auto=format&fit=crop&w=900&q=85",
};

export const HERO_BANNERS = [
  {
    id: "hero-banner-1",
    image: "/banners/hero-banner-1.jpg",
    label: "Chân dung ánh sáng tự nhiên",
    alt: "Chân dung ánh sáng tự nhiên tại không gian cửa kính Bơ Studio Hà Nội",
  },
  {
    id: "hero-banner-2",
    image: "/banners/hero-banner-2.jpg",
    label: "Áo dài nghệ thuật Hà Nội",
    alt: "Ảnh nghệ thuật áo dài truyền thống Hà Nội tại Bơ Studio",
  },
  {
    id: "hero-banner-3",
    image: "/banners/hero-banner-3.jpg",
    label: "Cặp đôi giờ vàng hoàng hôn",
    alt: "Bộ ảnh cặp đôi trong ánh nắng giờ vàng hoàng hôn do Bơ Studio thực hiện",
  },
  {
    id: "hero-banner-4",
    image: "/banners/hero-banner-4.jpg",
    label: "Không gian phòng chụp tối giản",
    alt: "Không gian phòng chụp riêng tư tối giản đón nắng tự nhiên tại Bơ Studio",
  },
  {
    id: "hero-banner-5",
    image: "/banners/hero-banner-5.jpg",
    label: "Chân dung Editorial & Lookbook",
    alt: "Chân dung phong cách Editorial và Lookbook ánh sáng studio tại Bơ Studio",
  },
];

export const WORKFLOW_STEPS = [
  {
    step: "01",
    title: "Chọn gói & đặt cọc VNPay",
    desc: "Chọn gói chụp, concept và nhiếp ảnh gia còn trống theo thời gian thực. Đặt cọc 30% qua cổng thanh toán trực tuyến VNPay để khóa phòng chụp riêng tư.",
    meta: "Giữ chỗ tức thì",
  },
  {
    step: "02",
    title: "Chụp tại phòng riêng biệt",
    desc: "Tối đa 3 phòng chụp độc lập mỗi khung giờ, tuyệt đối không ghép khách. Nhiếp ảnh gia hướng dẫn tạo dáng tự nhiên suốt buổi.",
    meta: "90 – 150 phút",
  },
  {
    step: "03",
    title: "Xem ảnh gốc có watermark",
    desc: "Toàn bộ ảnh gốc sau buổi chụp được tải lên Cổng duyệt ảnh trực tuyến trong vòng 24 giờ để bạn thoải mái lựa chọn tại nhà.",
    meta: "Trong 24 giờ",
  },
  {
    step: "04",
    title: "Chọn ảnh & góp ý chỉnh sửa",
    desc: "Đánh dấu ảnh cần chỉnh sửa theo định mức gói, để lại ghi chú chi tiết trên từng bức ảnh (làm da, màu sắc, ánh sáng) cho thợ hậu kỳ.",
    meta: "3 – 5 ngày hậu kỳ",
  },
  {
    step: "05",
    title: "Nghiệm thu & tải ảnh gốc HQ",
    desc: "So sánh ảnh Trước / Sau trực tiếp trên web. Quyết toán 70% phần còn lại khi hài lòng để mở khóa tải từng ảnh HQ hoặc file ZIP.",
    meta: "Độ phân giải gốc",
  },
];

export const STUDIO_ROOMS = [
  {
    id: "room-01",
    code: "Phòng Studio 01",
    name: "Không Gian Mở · Set Up Đa Concept",
    area: "45 m² · Đón nắng & Đèn di động",
    image: STUDIO_IMAGES.roomNatural,
    description:
      "Không gian rộng rãi trang bị đồng thời cửa kính đón nắng tự nhiên, rèm cản sáng và hệ phông nền di động — linh hoạt biến hóa cho mọi concept từ chân dung, couple đến nhóm bạn và gia đình.",
    highlights: [
      "Tường vôi nghệ thuật tone kem & hệ phông giấy di động 6 màu",
      "Chuyển đổi nhanh giữa ánh sáng tự nhiên và đèn Studio theo concept",
      "Phòng thay đồ riêng biệt kèm bàn trang điểm gương đèn",
    ],
  },
  {
    id: "room-02",
    code: "Phòng Studio 02",
    name: "Không Gian Riêng Tư · Ánh Sáng Linh Hoạt",
    area: "40 m² · Đa bối cảnh & Hệ đèn Profoto",
    image: STUDIO_IMAGES.roomStudioLight,
    description:
      "Phòng chụp độc lập hoàn toàn với hệ ray phông trần, đèn Profoto/Softbox và góc nội thất tối giản có thể tháo lắp nhanh — đáp ứng trọn vẹn mọi concept mà không giới hạn cố định.",
    highlights: [
      "Ray phông Seamless đa sắc & đạo cụ ghế khối, hoa khô thay đổi theo ca",
      "Hệ đèn Flash & Continuous CRI 97+ tái tạo sắc da chuẩn xác",
      "Hệ thống tự động phân bổ 1 trong 3 phòng trống theo khung giờ bạn đặt",
    ],
  },
  {
    id: "room-03",
    code: "Phòng Studio 03",
    name: "Không Gian Ấm Cúng · Linh Hoạt Nhóm & Gia Đình",
    area: "48 m² · Trần cao & Đạo cụ đa dạng",
    image: STUDIO_IMAGES.roomLounge,
    description:
      "Phòng chụp trần cao thoáng đãng với nội thất tối giản, khu vực sofa rộng và hệ đèn/phông di động — dễ dàng set up cho mọi concept từ gia đình, nhóm bạn đến lookbook cá nhân.",
    highlights: [
      "Không gian rộng rãi phù hợp cả cá nhân, cặp đôi lẫn nhóm 3 – 6 người",
      "Trang bị sẵn gương toàn thân, bàn trang điểm và đạo cụ cơ bản",
      "Tách biệt hoàn toàn âm thanh & lối ra vào để đảm bảo sự riêng tư",
    ],
  },
];

export const STUDIO_GEAR = [
  { label: "Thân máy Full-frame", value: "Sony A7R V & Canon R5" },
  { label: "Ống kính chân dung", value: "50mm f/1.2 · 85mm f/1.4 GM" },
  { label: "Hệ thống ánh sáng", value: "Profoto D2 · Aputure 600d" },
  { label: "Màn hình chuẩn màu", value: "BenQ SW271C 99% AdobeRGB" },
];

export const STUDIO_FAQS = [
  {
    q: "Đặt lịch tại Bơ Studio cần đặt cọc bao nhiêu và thanh toán thế nào?",
    a: "Bạn chỉ cần đặt cọc 30% giá trị đơn (gói chụp + phụ thu concept nếu có) qua cổng thanh toán trực tuyến VNPay trên hệ thống. 70% còn lại chỉ quyết toán sau khi bạn xem ảnh chỉnh sửa trên Cổng duyệt ảnh và bấm xác nhận hài lòng.",
  },
  {
    q: "Nếu bận đột xuất tôi có được đổi lịch hoặc hủy lịch không?",
    a: "Bạn có thể chủ động đổi ngày/khung giờ trực tuyến trước giờ chụp ít nhất 24 giờ hoàn toàn miễn phí. Với trường hợp hủy sau khi đã cọc: hủy trước >72 giờ được hoàn 100% hoặc bảo lưu 100% cọc trong 30 ngày; hủy từ 24–72 giờ được bảo lưu 100% cọc hoặc hoàn 50%; hủy dưới 24 giờ sẽ không hoàn cọc (trừ trường hợp bất khả kháng có minh chứng được Studio phê duyệt hoặc lỗi xuất phát từ phía Studio).",
  },
  {
    q: "Gói chụp đã bao gồm trang phục và trang điểm (make-up) chưa?",
    a: "Giá gói niêm yết bao gồm toàn bộ thời lượng phòng chụp riêng tư, nhiếp ảnh gia, đạo cụ cơ bản tại studio và định mức ảnh chỉnh sửa. Bơ Studio có sẵn một số phụ kiện tối giản miễn phí; nếu cần gói make-up & thuê trang phục nâng cao, bạn có thể ghi chú khi đặt lịch để studio chuẩn bị đối tác stylist phù hợp.",
  },
  {
    q: "Bao lâu sau buổi chụp tôi sẽ nhận được ảnh gốc và ảnh chỉnh sửa?",
    a: "Toàn bộ ảnh gốc (có watermark bảo mật) được đăng lên Cổng duyệt ảnh trực tuyến trong vòng 24 giờ sau buổi chụp. Sau khi bạn chọn đủ số ảnh cần chỉnh sửa, đội ngũ hậu kỳ sẽ hoàn thiện và bàn giao bản chỉnh sửa trong 3 – 5 ngày làm việc.",
  },
  {
    q: "Tôi có được nhận toàn bộ file ảnh gốc sau khi hoàn thành không?",
    a: "Có. Ngay khi bạn nghiệm thu bộ ảnh và hoàn tất quyết toán, toàn bộ ảnh đã chỉnh sửa và ảnh gốc chất lượng cao (không watermark) sẽ được mở khóa để tải lẻ từng tấm hoặc tải gọn thành 1 file ZIP.",
  },
  {
    q: "Chụp ngoại cảnh có phát sinh chi phí gì ngoài bảng giá không?",
    a: "Phụ thu concept ngoại cảnh đã được niêm yết rõ trên từng concept. Chỉ những địa điểm có thu vé vào cổng (quán cà phê, phim trường, bảo tàng) sẽ do khách hàng thanh toán trực tiếp theo giá vé thực tế tại điểm chụp.",
  },
];

const SERVICE_PROFILES = [
  {
    keywords: ["áo dài", "truyền thống", "cách tân"],
    audience: "Cá nhân / Đôi · Áo dài Truyền thống & Cách tân",
    maxPeople: "1 – 2 người",
    outfits: "2 bộ áo dài",
    deliveryTime: "Ảnh gốc 24h · Chỉnh sửa 3 – 4 ngày",
    gallery: [
      "https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=900&q=85",
      "https://images.unsplash.com/photo-1492633423870-43d1cd2775eb?auto=format&fit=crop&w=900&q=85",
      "https://images.unsplash.com/photo-1469334031218-e382a71b716b?auto=format&fit=crop&w=900&q=85",
    ],
    included: [
      "Phòng chụp riêng tư hoặc đi ngoại cảnh phố cổ, di sản, hồ Tây theo concept chọn",
      "Nhiếp ảnh gia hướng dẫn dáng tay, dáng nghiêng thanh thoát đặc trưng của áo dài",
      "Sử dụng miễn phí phụ kiện truyền thống có sẵn tại Studio: quạt giấy, nón lá, bình hoa sen/hoa khô",
      "Giao toàn bộ ảnh gốc duyệt online trong 24 giờ qua Cổng duyệt ảnh trực tuyến",
      "Hỗ trợ chỉnh sửa giữ nét tự nhiên, tôn phom tà áo và sắc lụa chuẩn màu",
    ],
    excluded: [
      "Thuê áo dài thiết kế cao cấp hoặc gói trang điểm, bới tóc cổ truyền (có thể đặt kèm qua ghi chú)",
      "Vé vào cổng nếu chụp tại di tích lịch sử, Hoàng Thành hoặc vườn hoa có thu vé",
    ],
    prepTips: [
      "Ủi phẳng tà áo dài trước buổi chụp; mang theo giày cao gót màu kem/nude để dáng đứng thanh thoát hơn.",
      "Chọn nội y màu nude trơn không viền để tà áo dài lụa hoặc voan lên hình tinh tế nhất.",
      "Nếu chụp ngoại cảnh Phố Cổ hoặc Hồ Tây, nên chọn ca sáng 08:30 – 10:30 để tránh đông người và có nắng dịu.",
    ],
    faqs: [
      {
        q: "Studio có sẵn phụ kiện chụp áo dài như nón lá, quạt giấy hay hoa cầm tay không?",
        a: "Có. Studio chuẩn bị sẵn miễn phí nón lá, quạt giấy lụa, bình hoa sen lụa và ghế gỗ mộc; nếu bạn muốn hoa sen tươi hoặc hoa đào theo mùa, có thể ghi chú để nhân viên chuẩn bị giúp.",
      },
      {
        q: "Gói Áo Dài có thể chụp cùng bạn thân hoặc mẹ và con gái không?",
        a: "Có thể chụp 1 – 2 người trong cùng gói tiêu chuẩn. Nếu đi nhóm từ 3 người trở lên, chỉ cần phụ thu nhẹ thêm thành viên hoặc chọn gói Nhóm Bạn / Gia Đình.",
      },
      {
        q: "Nên chọn chụp Áo Dài trong Studio hay ngoại cảnh Phố Cổ đẹp hơn?",
        a: "Chụp trong Studio cho cảm giác tối giản, sang trọng và chủ động hoàn toàn ánh sáng không lo thời tiết; còn ngoại cảnh Phố Cổ / Hồ Tây mang nét hoài niệm đậm chất Hà Nội. Bạn có thể xem ảnh mẫu ở cả 3 concept để chọn đúng gu.",
      },
      {
        q: "Studio có hỗ trợ bàn là hơi nước để là lại áo dài trước khi chụp không?",
        a: "Có sẵn bàn là hơi nước và phòng thay đồ riêng tư để bạn chỉnh trang tà áo phẳng phiu ngay trước khi vào ca chụp.",
      },
    ],
  },
  {
    keywords: ["nàng thơ", "chân dung"],
    audience: "Cá nhân · Lưu giữ thanh xuân",
    maxPeople: "1 người",
    outfits: "2 – 3 bộ trang phục",
    deliveryTime: "Ảnh gốc 24h · Chỉnh sửa 3 – 4 ngày",
    gallery: [
      "https://images.unsplash.com/photo-1529626455594-4ff0802cfb7e?auto=format&fit=crop&w=900&q=85",
      "https://images.unsplash.com/photo-1524504388940-b1c1722653e1?auto=format&fit=crop&w=900&q=85",
      "https://images.unsplash.com/photo-1488426862026-3ee34a7d66df?auto=format&fit=crop&w=900&q=85",
      "https://images.unsplash.com/photo-1502823403499-6ccfcf4fb453?auto=format&fit=crop&w=900&q=85",
    ],
    included: [
      "Phòng chụp ánh sáng tự nhiên riêng tư, không ghép khách",
      "Nhiếp ảnh gia 1-1 hướng dẫn tạo dáng tự nhiên suốt buổi",
      "Thay tối đa 2 – 3 bộ trang phục & sử dụng đạo cụ hoa/ghế có sẵn",
      "Giao toàn bộ ảnh gốc duyệt online trong 24 giờ qua Cổng duyệt ảnh",
      "Hỗ trợ chỉnh sửa lại tối đa 2 lượt nếu bạn muốn tinh chỉnh thêm",
    ],
    excluded: [
      "Gói trang điểm & làm tóc chuyên nghiệp (có thể đặt thêm qua ghi chú)",
      "Vé vào cổng nếu chọn concept chụp tại phim trường hoặc quán cà phê",
      "In ấn khung ảnh hoặc photobook bản cứng (báo giá riêng theo kích thước)",
    ],
    prepTips: [
      "Ưu tiên trang phục màu trung tính: trắng kem, be, xanh sage, nâu nhạt hoặc pastel để tôn ánh sáng tự nhiên.",
      "Đến sớm trước ca chụp 15 phút để làm quen không gian, chỉnh trang và trao đổi góc mặt yêu thích với nhiếp ảnh gia.",
      "Dưỡng ẩm nhẹ và ngủ đủ giấc tối hôm trước để làn da ăn sáng tự nhiên nhất.",
    ],
    faqs: [
      {
        q: "Lần đầu đi chụp, không biết tạo dáng có bị đơ không?",
        a: "Hoàn toàn yên tâm. Phòng chụp riêng tư 100% không ghép khách nên bạn rất thoải mái; nhiếp ảnh gia sẽ hướng dẫn chi tiết từng dáng tay, góc nghiêng và bắt khoảnh khắc tự nhiên nhất.",
      },
      {
        q: "Gói Nàng Thơ có chỉnh sửa da tự nhiên hay bị bệt màu?",
        a: "Bơ Studio giữ nguyên kết cấu làn da thật, chỉ xử lý khuyết điểm nhỏ và cân chỉnh ánh sáng trong trẻo theo đúng ghi chú bạn để lại trên từng bức ảnh tại Cổng duyệt ảnh.",
      },
      {
        q: "Tôi có thể mang tối đa bao nhiêu bộ trang phục trong 1 ca chụp?",
        a: "Gói hỗ trợ thay linh hoạt 2 – 3 bộ trang phục trong thời lượng 90 – 120 phút để bạn có nhiều sắc thái ảnh mà vẫn đủ thời gian chụp kỹ từng góc.",
      },
      {
        q: "Nếu muốn chọn thêm ảnh chỉnh sửa ngoài định mức thì tính phí thế nào?",
        a: "Bạn có thể đánh dấu thêm bất kỳ tấm nào trên Cổng duyệt ảnh, hệ thống tự động tính rõ phụ phí 50.000 VNĐ/ảnh phát sinh thêm trước khi bạn xác nhận.",
      },
    ],
  },
  {
    keywords: ["couple", "cặp đôi", "kỷ niệm", "pre-wedding"],
    audience: "Cặp đôi · Kỷ niệm / Pre-wedding",
    maxPeople: "2 người",
    outfits: "2 – 3 set đồ đôi",
    deliveryTime: "Ảnh gốc 24h · Chỉnh sửa 4 – 5 ngày",
    gallery: [
      "https://images.unsplash.com/photo-1516589178581-6cd7833ae3b2?auto=format&fit=crop&w=900&q=85",
      "https://images.unsplash.com/photo-1519741497674-611481863552?auto=format&fit=crop&w=900&q=85",
      "https://images.unsplash.com/photo-1522673607200-164d1b6ce486?auto=format&fit=crop&w=900&q=85",
      "https://images.unsplash.com/photo-1520854221256-17451cc331bf?auto=format&fit=crop&w=900&q=85",
    ],
    included: [
      "Thời lượng rộng rãi 120 – 150 phút để bắt trọn tương tác tự nhiên",
      "Hỗ trợ kết hợp cả chụp trong Studio và góc ngoại cảnh gần khu vực",
      "Nhiếp ảnh gia gợi ý tình huống tương tác tự nhiên, không gượng gạo",
      "Giao toàn bộ ảnh gốc duyệt online + tải file ZIP độ phân giải cao",
      "Hỗ trợ cân chỉnh ánh sáng và sắc da đồng đều cho cả hai người",
    ],
    excluded: [
      "Chi phí di chuyển & vé vào cổng ngoại cảnh xa nội thành (nếu có)",
      "Thuê váy cưới, vest thiết kế hoặc hoa tươi cầm tay theo yêu cầu riêng",
    ],
    prepTips: [
      "Phối đồ đôi theo quy tắc đồng điệu màu sắc (VD: trắng – be, xanh olive – kem) thay vì mặc áo giống hệt nhau.",
      "Chuẩn bị thêm một vài món đồ kỷ niệm nhỏ (nhẫn, thư tay, máy ảnh film) để bộ ảnh mang câu chuyện riêng.",
      "Nếu chụp ngoại cảnh hoàng hôn, nên chọn khung 15:30 – 17:30 để có ánh nắng vàng đẹp nhất.",
    ],
    faqs: [
      {
        q: "Cả hai đứa đều ngại đứng trước ống kính thì chụp Couple có tự nhiên không?",
        a: "Rất tự nhiên. Thay vì bắt tạo dáng cứng, nhiếp ảnh gia sẽ gợi ý các hoạt động tương tác nhẹ nhàng (đi dạo, trò chuyện, nhìn nhau) để bắt khoảnh khắc thật của hai bạn.",
      },
      {
        q: "Có thể kết hợp chụp cả trong Studio và ngoại cảnh trong cùng gói không?",
        a: "Có. Với thời lượng 120 – 150 phút, bạn có thể chọn concept ngoại cảnh hoặc ghi chú nhu cầu kết hợp để nhân viên sắp xếp lịch trình di chuyển hợp lý.",
      },
      {
        q: "Gói Couple đã bao gồm váy cưới, vest hay hoa cầm tay chưa?",
        a: "Gói gồm toàn bộ thời lượng chụp, phòng riêng và đạo cụ hoa khô cơ bản tại Studio. Nếu cần thuê váy/vest thiết kế hoặc hoa tươi riêng, bạn có thể ghi chú khi đặt lịch để Studio hỗ trợ.",
      },
      {
        q: "Trường hợp ngày chụp ngoại cảnh bị mưa thì xử lý ra sao?",
        a: "Bạn được hỗ trợ dời lịch miễn phí sang ngày nắng đẹp khác hoặc linh hoạt chuyển vào phòng riêng tại Bơ Studio mà không mất cọc.",
      },
    ],
  },
  {
    keywords: ["profile", "doanh nhân", "lookbook", "thời trang"],
    audience: "Cá nhân · Thương hiệu cá nhân / Lookbook",
    maxPeople: "1 – 2 người",
    outfits: "3 bộ trang phục",
    deliveryTime: "Ảnh gốc trong ngày · Chỉnh sửa 2 – 3 ngày",
    gallery: [
      "https://images.unsplash.com/photo-1531746020798-e6953c6e8e04?auto=format&fit=crop&w=900&q=85",
      "https://images.unsplash.com/photo-1560250097-0b93528c311a?auto=format&fit=crop&w=900&q=85",
      "https://images.unsplash.com/photo-1509631179647-0177331693ae?auto=format&fit=crop&w=900&q=85",
      "https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?auto=format&fit=crop&w=900&q=85&sat=-100&con=15",
    ],
    included: [
      "Phòng đèn Studio chuyên biệt với 6 màu phông giấy Seamless chuẩn editorial",
      "Tư vấn bố cục ảnh cho LinkedIn, CV, Website công ty hoặc Lookbook sản phẩm",
      "Xem ảnh trực tiếp trên màn hình chuẩn màu ngay trong buổi chụp",
      "Bàn giao ảnh gốc + bản chỉnh sửa sắc nét, xuất chuẩn tỷ lệ in ấn và mạng xã hội",
    ],
    excluded: [
      "Stylist chọn đồ thương hiệu riêng hoặc thuê mẫu ảnh (nếu chụp Lookbook shop)",
      "Dịch vụ chỉnh sửa tách nền phức tạp số lượng lớn ngoài định mức gói",
    ],
    prepTips: [
      "Ủi phẳng vest, sơ mi hoặc trang phục trước khi đến; studio có sẵn bàn là hơi nước hỗ trợ nhanh.",
      "Tránh họa tiết kẻ sọc quá nhỏ dễ gây nhiễu quang học dưới đèn studio độ phân giải cao.",
      "Chuẩn bị trước 2 – 3 ảnh mẫu phong thái bạn hướng tới để nhiếp ảnh gia set đèn chính xác ngay từ đầu.",
    ],
    faqs: [
      {
        q: "Tôi có được xem ảnh trực tiếp ngay trong buổi chụp để chọn góc ưng ý không?",
        a: "Có. Toàn bộ ảnh chụp Profile & Lookbook được kết nối trực tiếp lên màn hình chuẩn màu tại phòng chụp giúp bạn kiểm tra ngay phom dáng, trang phục và thần thái.",
      },
      {
        q: "File ảnh bàn giao có dùng được cho cả LinkedIn, CV lẫn in backdrop khổ lớn không?",
        a: "Có. Sau khi duyệt ảnh và hoàn tất, hệ thống mở khóa file gốc độ phân giải cao (không nén) dùng tốt cho cả hồ sơ trực tuyến lẫn in ấn sự kiện.",
      },
      {
        q: "Tôi cần ảnh gấp trong 24 – 48 giờ để kịp nộp hồ sơ/hội thảo có được không?",
        a: "Ảnh gốc được gửi lên Cổng duyệt ảnh ngay trong ngày; nếu cần ưu tiên chỉnh sửa gấp trong 24 giờ, bạn chỉ cần ghi chú trực tiếp trong đơn đặt lịch.",
      },
      {
        q: "Studio có sẵn bàn là hơi nước và phông nền nhiều màu để đổi không?",
        a: "Có sẵn bàn là hơi nước, gương toàn thân và 6 màu phông giấy Seamless trung tính (Kem, Xám khói, Đen, Trắng, Xanh rêu, Nâu trầm) để bạn thay đổi theo từng bộ suit/look.",
      },
    ],
  },
  {
    keywords: ["nhóm", "kỷ yếu", "bạn thân"],
    audience: "Nhóm 3 – 6 bạn · Kỷ yếu / Thanh xuân",
    maxPeople: "Tối đa 6 người",
    outfits: "2 concept / nhóm",
    deliveryTime: "Ảnh gốc 24h · Chỉnh sửa 4 – 5 ngày",
    gallery: [
      "https://images.unsplash.com/photo-1529156069898-49953e39b3ac?auto=format&fit=crop&w=900&q=85",
      "https://images.unsplash.com/photo-1511632765486-a01980e01a18?auto=format&fit=crop&w=900&q=85",
      "https://images.unsplash.com/photo-1543269865-cbf427effbad?auto=format&fit=crop&w=900&q=85",
      "https://images.unsplash.com/photo-1524250502761-1ac6f2e30d43?auto=format&fit=crop&w=900&q=85",
    ],
    included: [
      "Không gian chụp rộng rãi đủ cho nhóm 3 – 6 bạn tạo dáng thoải mái",
      "Chụp đủ cả ảnh tập thể nhóm, nhóm nhỏ và ảnh chân dung lẻ từng thành viên",
      "Chia sẻ Cổng duyệt ảnh chung để cả nhóm cùng xem và chọn tấm ưng ý nhất",
      "Hỗ trợ phụ kiện vui nhộn: kính râm vintage, hoa khô, báo giấy, bóng bay tối giản",
    ],
    excluded: [
      "Phụ thu thêm người từ thành viên thứ 7 trở đi (+150.000 VNĐ/người)",
      "Thuê áo dài, lễ phục tốt nghiệp hoặc xe di chuyển nhiều điểm ngoại cảnh",
    ],
    prepTips: [
      "Thống nhất trước 1 – 2 bảng màu trang phục cho cả nhóm (VD: trắng – denim hoặc be – nâu) để khung hình đồng đều.",
      "Cử 1 bạn làm đầu mối ghi chú danh sách ảnh chọn trên Cổng duyệt ảnh để hậu kỳ xử lý nhanh nhất.",
    ],
    faqs: [
      {
        q: "Nhóm mình có 7 – 8 bạn vượt quá 6 người thì có chụp được không?",
        a: "Được nhé. Gói tiêu chuẩn áp dụng cho 3 – 6 bạn; từ thành viên thứ 7 trở đi chỉ phụ thu thêm 150.000 VNĐ/người và Studio sẽ sắp xếp phòng rộng nhất cho nhóm.",
      },
      {
        q: "Trong buổi chụp nhóm có được chụp ảnh chân dung lẻ từng người không?",
        a: "Có. Nhiếp ảnh gia sẽ chia thời lượng hợp lý để chụp đủ ảnh tập thể cả nhóm, ảnh nhóm nhỏ 2 – 3 bạn và chân dung riêng cho từng thành viên.",
      },
      {
        q: "Cả nhóm có thể cùng xem ảnh và chọn ảnh chung không?",
        a: "Sau 24 giờ, toàn bộ ảnh gốc được đăng lên Cổng duyệt ảnh; bạn trưởng nhóm có thể xem cùng cả nhóm và đánh dấu chọn 20 ảnh chỉnh sửa kèm ghi chú trực tiếp.",
      },
      {
        q: "Studio có hỗ trợ phụ kiện chụp kỷ yếu / nhóm bạn không?",
        a: "Studio có sẵn các phụ kiện tối giản miễn phí như kính vintage, hoa khô, báo giấy, ghế khối; nếu nhóm muốn mang thêm đồ kỷ niệm hoặc bóng bay riêng đều rất hoan nghênh.",
      },
    ],
  },
  {
    keywords: ["gia đình", "family", "bé"],
    audience: "Gia đình 3 – 6 thành viên",
    maxPeople: "Tối đa 6 thành viên",
    outfits: "2 bộ trang phục gia đình",
    deliveryTime: "Ảnh gốc 24h · Chỉnh sửa 4 – 5 ngày",
    gallery: [
      "https://images.unsplash.com/photo-1511895426328-dc8714191300?auto=format&fit=crop&w=900&q=85",
      "https://images.unsplash.com/photo-1609220136736-443140cffec6?auto=format&fit=crop&w=900&q=85",
      "https://images.unsplash.com/photo-1542037104857-ffbb0b9155fb?auto=format&fit=crop&w=900&q=85",
      "https://images.unsplash.com/photo-1469334031218-e382a71b716b?auto=format&fit=crop&w=900&q=85",
    ],
    included: [
      "Phòng chụp tầng thấp thoáng mát, an toàn cho trẻ nhỏ và người lớn tuổi",
      "Thời gian linh hoạt để bé làm quen không gian, nghỉ giải lao giữa buổi",
      "Chụp trọn bộ ảnh đại gia đình, bố mẹ – con cái và chân dung từng thành viên",
      "Chỉnh màu tự nhiên, ấm áp phù hợp để in khung treo phòng khách",
    ],
    excluded: [
      "In khung ảnh gỗ/mica treo tường (studio hỗ trợ đặt in giá gốc theo nhu cầu)",
      "Trang điểm riêng cho từng thành viên nếu gia đình cần đặt thêm",
    ],
    prepTips: [
      "Chọn khung giờ sáng 08:30 – 10:30 khi bé còn tỉnh táo và nhiều năng lượng nhất.",
      "Mang theo 1 – 2 món đồ chơi hoặc gấu bông bé thích để bé cười tự nhiên trước ống kính.",
    ],
    faqs: [
      {
        q: "Nhà có em bé nhỏ hay quấy khóc hoặc ngại người lạ thì chụp có ổn không?",
        a: "Rất ổn ạ. Phòng chụp riêng biệt, kín đáo và ấm cúng giúp bé dễ làm quen; nhân viên luôn kiên nhẫn dành thời gian chơi cùng bé và cho bé nghỉ giữa buổi nếu cần.",
      },
      {
        q: "Gia đình có ông bà lớn tuổi đi cùng có thuận tiện di chuyển không?",
        a: "Studio có không gian thoáng mát, ghế nghỉ rộng rãi và phòng thay đồ riêng biệt ngay trong khu vực chụp để ông bà và trẻ nhỏ luôn thoải mái.",
      },
      {
        q: "Nên đặt khung giờ nào đẹp nhất cho gia đình có trẻ nhỏ?",
        a: "Khung 08:30 – 10:30 buổi sáng là lý tưởng nhất vì ánh sáng tự nhiên dịu nhẹ và các bé thường ngủ dậy tỉnh táo, nhiều năng lượng nhất.",
      },
      {
        q: "Studio có nhận in khung ảnh gỗ treo phòng khách sau khi duyệt ảnh không?",
        a: "Có. Sau khi gia đình duyệt xong ảnh chỉnh sửa trên web, bạn có thể đặt thêm dịch vụ in khung ảnh gỗ sồi hoặc photobook chuẩn màu với giá gốc tại Studio.",
      },
    ],
  },
];

export const SESSION_TIMELINE = [
  { time: "15 phút đầu", title: "Đón tiếp & Trao đổi", desc: "Làm quen phòng chụp, thống nhất góc mặt, ánh sáng và thứ tự trang phục." },
  { time: "Trong ca chụp", title: "Bấm máy & Dẫn dáng", desc: "Chụp linh hoạt nhiều góc cận – trung – toàn, xem nhanh trên màn hình kiểm tra." },
  { time: "Sau 24 giờ", title: "Mở Cổng Duyệt Ảnh", desc: "Nhận thông báo vào tài khoản để xem ảnh gốc có watermark và chọn ảnh chỉnh sửa." },
  { time: "3 – 5 ngày", title: "Nghiệm thu & Tải HQ", desc: "Duyệt bản chỉnh sửa, quyết toán 70% còn lại và tải trọn bộ ảnh gốc độ phân giải cao." },
];

export function getServiceRichMeta(service) {
  const name = String(service?.name || "").toLowerCase();
  const matched =
    SERVICE_PROFILES.find((p) => p.keywords.some((kw) => name.includes(kw))) || SERVICE_PROFILES[0];

  const uniqueGallery = [
    service?.imageUrl,
    ...(service?.concepts || []).map((c) => c.imageUrl),
    ...matched.gallery,
  ].filter(Boolean);

  return {
    ...matched,
    gallery: Array.from(new Set(uniqueGallery)).slice(0, 5),
  };
}

export function getConceptRichMeta(concept) {
  const text = `${concept?.name || ""} ${concept?.description || ""} ${concept?.location || ""}`.toLowerCase();
  const isOutdoor =
    text.includes("ngoại cảnh") || text.includes("ngoai canh") || text.includes("outdoor") || text.includes("hà nội");

  let palette = [
    { name: "Kem nắng", hex: "#F4F1EA" },
    { name: "Xanh bơ", hex: "#8B9E7B" },
    { name: "Gỗ ấm", hex: "#C2A88B" },
    { name: "Rêu trầm", hex: "#3E5C3B" },
  ];
  let lighting = isOutdoor
    ? "Ánh nắng tự nhiên mềm (Golden Hour)"
    : "Ánh sáng cửa kính tự nhiên kết hợp hắt sáng mềm";
  let bestTimeSlot = isOutdoor ? "15:30 – 17:30 (Nắng chiều)" : "08:30 – 10:30 hoặc 13:30 – 15:30";
  let dresscode = [
    "Váy midi hoặc áo sơ mi chất liệu linen, voan, cotton mềm mại",
    "Tông màu hài hòa: trắng kem, be, xanh olive nhạt, nâu sữa hoặc pastel",
    "Trang điểm trong trẻo (glass skin), nhấn má ửng nhẹ và tóc uốn lơi tự nhiên",
  ];
  let props = isOutdoor
    ? ["Bó hoa tươi cầm tay nhỏ", "Sách bìa cứng hoặc mũ cói vintage", "Khăn lụa mỏng tạo chuyển động gió"]
    : ["Ghế gỗ sồi tối giản", "Bình hoa khô & rèm voan trắng", "Gương đứng nghệ thuật & tạp chí"];

  if (text.includes("áo dài") || text.includes("hoàng thành") || text.includes("mùa hoa")) {
    palette = [
      { name: "Lụa kem", hex: "#F7F2E8" },
      { name: "Vàng tường cổ", hex: "#D6B77C" },
      { name: "Đỏ son dịu", hex: "#C2594B" },
      { name: "Xanh lá sen", hex: "#557153" },
    ];
    lighting = isOutdoor
      ? "Nắng sớm dịu nhẹ tôn chất liệu lụa và kiến trúc cổ"
      : "Ánh sáng cửa sổ mềm khuếch tán qua rèm voan trắng";
    bestTimeSlot = isOutdoor ? "08:30 – 10:30 (Nắng sớm ít đông)" : "08:30 – 10:30 hoặc 13:30 – 15:30";
    dresscode = [
      "Áo dài lụa tơ tằm, gấm nhẹ hoặc áo dài cách tân tông trắng kem, vàng nhạt, xanh ngọc, đỏ trầm",
      "Giày cao gót mũi nhọn hoặc guốc mộc tông nude/trắng giúp tôn dáng tà áo",
      "Tóc thả tự nhiên, buộc nửa đầu hoặc búi thấp gọn gàng, trang điểm nhẹ nhấn môi hồng đất/đỏ trầm",
    ];
    props = ["Nón lá truyền thống & quạt giấy lụa", "Bó hoa sen / hoa loa kèn / cúc họa mi theo mùa", "Khăn lụa hoặc guốc mộc cổ điển"];
  } else if (text.includes("90") || text.includes("cổ điển") || text.includes("film") || text.includes("hồng kông")) {
    palette = [
      { name: "Nâu film", hex: "#6B4F3B" },
      { name: "Đỏ gạch", hex: "#B85C43" },
      { name: "Vàng ấm", hex: "#D6B588" },
      { name: "Than trầm", hex: "#2A2B2A" },
    ];
    lighting = "Đèn Tungsten ấm tạo chiều sâu điện ảnh & hạt film nhẹ";
    bestTimeSlot = "15:30 – 17:30 hoặc 18:00 – 20:00";
    dresscode = [
      "Blazer oversize, sơ mi lụa, váy hoa nhí hoặc denim tối màu cổ điển",
      "Tông màu sâu: nâu espresso, đỏ rượu, đen, vàng mù tạt hoặc trắng ngà",
      "Tóc buộc lơi hoặc uốn sóng cổ điển, son tông đất trầm nổi bật",
    ];
    props = ["Máy ảnh film cổ điển", "Đèn bàn ánh sáng vàng ấm", "Đĩa than & ly thủy tinh vintage"];
  } else if (text.includes("profile") || text.includes("doanh nhân") || text.includes("monochrome")) {
    palette = [
      { name: "Xám khói", hex: "#6E7370" },
      { name: "Trắng tinh", hex: "#FAF9F5" },
      { name: "Đen tuyền", hex: "#1E231D" },
      { name: "Xanh rêu", hex: "#3E5C3B" },
    ];
    lighting = "Hệ đèn Profoto Softbox định khối sắc nét, giữ chi tiết tự nhiên";
    bestTimeSlot = "Mọi khung giờ trong ngày (Ánh sáng chủ động 100%)";
    dresscode = [
      "Suit / Blazer vừa vặn, áo cổ lọ hoặc sơ mi đơn sắc không nhăn",
      "Tông màu chuyên nghiệp: đen, navy, trắng, be cát hoặc xám charcoal",
      "Phụ kiện tối giản: đồng hồ mặt tròn, khuyên tai mảnh, giày da sạch",
    ];
    props = ["Ghế khối tối giản", "Phông giấy Seamless trung tính", "Laptop / sổ tay bìa da (nếu cần)"];
  } else if (text.includes("couple") || text.includes("tình") || text.includes("hè") || text.includes("hàn")) {
    palette = [
      { name: "Kem sữa", hex: "#F7F3EB" },
      { name: "Cam hoàng hôn", hex: "#E07A5F" },
      { name: "Be cát", hex: "#D5C3AA" },
      { name: "Xanh olive", hex: "#6F8362" },
    ];
    dresscode = [
      "Phối đồ đôi đồng điệu màu sắc (trắng – be, xanh nhạt – kem) thay vì đồng phục y hệt",
      "Nữ ưu tiên váy dáng bay nhẹ; nam mặc sơ mi linen hoặc polo tối giản",
      "Giày thể thao trắng hoặc giày bệt thoải mái để dễ di chuyển và tương tác tự nhiên",
    ];
  }

  // Bộ ảnh riêng biệt cho từng chủ đề Concept (tuyệt đối không trộn ảnh từ relatedConcepts)
  let dedicatedGallery = [
    "https://images.unsplash.com/photo-1502823403499-6ccfcf4fb453?auto=format&fit=crop&w=900&q=85",
    "https://images.unsplash.com/photo-1524504388940-b1c1722653e1?auto=format&fit=crop&w=900&q=85",
    "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=900&q=85",
  ];

  if (text.includes("áo dài") || text.includes("hoàng thành") || text.includes("mùa hoa")) {
    dedicatedGallery = [
      "https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=900&q=85",
      "https://images.unsplash.com/photo-1492633423870-43d1cd2775eb?auto=format&fit=crop&w=900&q=85",
      "https://images.unsplash.com/photo-1469334031218-e382a71b716b?auto=format&fit=crop&w=900&q=85",
    ];
  } else if (text.includes("90") || text.includes("cổ điển") || text.includes("film") || text.includes("hồng kông")) {
    dedicatedGallery = [
      "https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=900&q=85",
      "https://images.unsplash.com/photo-1517841905240-472988babdf9?auto=format&fit=crop&w=900&q=85",
      "https://images.unsplash.com/photo-1529626455594-4ff0802cfb7e?auto=format&fit=crop&w=900&q=85",
    ];
  } else if (text.includes("vườn") || text.includes("hoa")) {
    dedicatedGallery = [
      "https://images.unsplash.com/photo-1488426862026-3ee34a7d66df?auto=format&fit=crop&w=900&q=85",
      "https://images.unsplash.com/photo-1469334031218-e382a71b716b?auto=format&fit=crop&w=900&q=85",
      "https://images.unsplash.com/photo-1524250502761-1ac6f2e30d43?auto=format&fit=crop&w=900&q=85",
    ];
  } else if (text.includes("hoàng hôn") || text.includes("chuyện tình") || text.includes("mùa hè")) {
    dedicatedGallery = [
      "https://images.unsplash.com/photo-1522673607200-164d1b6ce486?auto=format&fit=crop&w=900&q=85",
      "https://images.unsplash.com/photo-1519741497674-611481863552?auto=format&fit=crop&w=900&q=85",
      "https://images.unsplash.com/photo-1516589178581-6cd7833ae3b2?auto=format&fit=crop&w=900&q=85",
    ];
  } else if (text.includes("hàn quốc") || text.includes("couple")) {
    dedicatedGallery = [
      "https://images.unsplash.com/photo-1520854221256-17451cc331bf?auto=format&fit=crop&w=900&q=85",
      "https://images.unsplash.com/photo-1516589178581-6cd7833ae3b2?auto=format&fit=crop&w=900&q=85",
      "https://images.unsplash.com/photo-1519741497674-611481863552?auto=format&fit=crop&w=900&q=85",
    ];
  } else if (text.includes("monochrome") || text.includes("đen trắng")) {
    dedicatedGallery = [
      "https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?auto=format&fit=crop&w=900&q=85&sat=-100&con=15",
      "https://images.unsplash.com/photo-1531746020798-e6953c6e8e04?auto=format&fit=crop&w=900&q=85&sat=-100&con=15",
      "https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=900&q=85&sat=-100&con=15",
    ];
  } else if (text.includes("doanh nhân") || text.includes("profile")) {
    dedicatedGallery = [
      "https://images.unsplash.com/photo-1560250097-0b93528c311a?auto=format&fit=crop&w=900&q=85",
      "https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&w=900&q=85",
      "https://images.unsplash.com/photo-1519085360753-af0119f7cbe7?auto=format&fit=crop&w=900&q=85",
    ];
  } else if (text.includes("lookbook") || text.includes("editorial") || text.includes("thời trang")) {
    dedicatedGallery = [
      "https://images.unsplash.com/photo-1509631179647-0177331693ae?auto=format&fit=crop&w=900&q=85",
      "https://images.unsplash.com/photo-1531746020798-e6953c6e8e04?auto=format&fit=crop&w=900&q=85",
      "https://images.unsplash.com/photo-1515372039744-b8f02a3ae446?auto=format&fit=crop&w=900&q=85",
    ];
  } else if (text.includes("sân trường") || text.includes("thanh xuân") || text.includes("kỷ yếu")) {
    dedicatedGallery = [
      "https://images.unsplash.com/photo-1511632765486-a01980e01a18?auto=format&fit=crop&w=900&q=85",
      "https://images.unsplash.com/photo-1529156069898-49953e39b3ac?auto=format&fit=crop&w=900&q=85",
      "https://images.unsplash.com/photo-1524250502761-1ac6f2e30d43?auto=format&fit=crop&w=900&q=85",
    ];
  } else if (text.includes("picnic") || text.includes("bạn thân") || text.includes("nhóm")) {
    dedicatedGallery = [
      "https://images.unsplash.com/photo-1543269865-cbf427effbad?auto=format&fit=crop&w=900&q=85",
      "https://images.unsplash.com/photo-1529156069898-49953e39b3ac?auto=format&fit=crop&w=900&q=85",
      "https://images.unsplash.com/photo-1511632765486-a01980e01a18?auto=format&fit=crop&w=900&q=85",
    ];
  } else if (text.includes("gia đình") || text.includes("family") || text.includes("bé")) {
    dedicatedGallery = [
      "https://images.unsplash.com/photo-1609220136736-443140cffec6?auto=format&fit=crop&w=900&q=85",
      "https://images.unsplash.com/photo-1511895426328-dc8714191300?auto=format&fit=crop&w=900&q=85",
      "https://images.unsplash.com/photo-1542037104857-ffbb0b9155fb?auto=format&fit=crop&w=900&q=85",
    ];
  }

  const gallery = Array.from(
    new Set([concept?.imageUrl, ...dedicatedGallery].filter(Boolean))
  ).slice(0, 4);

  return {
    isOutdoor,
    locationType: isOutdoor ? "Ngoại cảnh (có thời gian đệm di chuyển)" : "Phòng chụp riêng tư tại Bơ Studio",
    lighting,
    bestTimeSlot,
    palette,
    dresscode,
    props,
    gallery,
  };
}


export const SERVICE_ADDONS = [
  {
    name: "Chỉnh sửa thêm ảnh lẻ",
    price: "45.000 – 60.000 VNĐ / ảnh",
    note: "Áp dụng khi chọn vượt định mức ảnh tặng kèm trên Cổng duyệt ảnh.",
  },
  {
    name: "Trang điểm & Làm tóc tự nhiên",
    price: "450.000 VNĐ / người",
    note: "Đối tác Make-up Artist tại studio, phong cách trong trẻo giữ nét thật.",
  },
  {
    name: "Thuê trang phục & Phụ kiện Studio",
    price: "200.000 VNĐ / bộ",
    note: "Váy nàng thơ, blazer tối giản, sơ mi linen được giặt hấp sạch sau mỗi ca.",
  },
  {
    name: "Thêm thành viên chụp nhóm / gia đình",
    price: "150.000 VNĐ / người",
    note: "Áp dụng từ thành viên vượt số lượng tiêu chuẩn của gói đã chọn.",
  },
  {
    name: "Gia hạn thêm thời gian phòng chụp",
    price: "300.000 VNĐ / 30 phút",
    note: "Hỗ trợ khi khung giờ liền kề của phòng chụp đang còn trống.",
  },
  {
    name: "In khung ảnh gỗ sồi / Photobook",
    price: "Từ 250.000 VNĐ",
    note: "Giấy in mỹ thuật chuẩn màu, giao tận nơi sau 3 – 5 ngày kể từ khi duyệt ảnh.",
  },
];

export const BOOKING_POLICIES = [
  {
    badge: "Trước 24 giờ",
    title: "Đổi ngày / giờ miễn phí",
    desc: "Bạn chủ động chọn lại ngày hoặc khung giờ trống ngay trong mục Lịch chụp của tôi mà không mất thêm phí.",
  },
  {
    badge: "Trước 48 giờ",
    title: "Bảo lưu tiền cọc 30 ngày",
    desc: "Nếu có việc đột xuất cần hủy lịch trước 48 giờ, khoản cọc 30% được bảo lưu nguyên giá trị trong 30 ngày.",
  },
  {
    badge: "Gói ngoại cảnh",
    title: "Linh hoạt khi thời tiết xấu",
    desc: "Trường hợp mưa lớn hoặc thời tiết không thuận lợi, bạn được dời lịch miễn phí hoặc chuyển sang chụp trong phòng riêng tại Studio.",
  },
];

export const LIGHTING_GUIDES = [
  {
    slot: "08:30 – 10:30",
    title: "Nắng Sớm Trong Trẻo",
    space: "Phòng chụp Studio & Ngoại cảnh",
    desc: "Ánh nắng xiên nhẹ buổi sáng giúp sắc da sáng mịn tự nhiên — lý tưởng cho các concept trong trẻo, chân dung và gia đình có bé nhỏ.",
  },
  {
    slot: "10:30 – 15:30",
    title: "Ánh Sáng Đèn Chủ Động 100%",
    space: "Linh hoạt tại cả 3 phòng Studio",
    desc: "Hệ đèn Profoto & Softbox kiểm soát khối sáng sắc nét bất kể thời tiết — set up linh hoạt cho Profile, Lookbook, Cổ điển 90s hay Couple.",
  },
  {
    slot: "15:30 – 17:30",
    title: "Giờ Vàng Hoàng Hôn (Golden Hour)",
    space: "Ngoại cảnh Hồ Tây & Công viên",
    desc: "Ánh nắng chiều ấm áp tạo viền tóc và chiều sâu điện ảnh — khung giờ được yêu thích nhất cho Couple Hoàng hôn và Nhóm bạn kỷ yếu.",
  },
];

export const OUTFIT_PALETTES = [
  {
    title: "Tông Nắng Trong Trẻo",
    suitable: "Nàng Thơ · Gia Đình · Cửa Sổ",
    swatches: ["#FAF9F5", "#E9DFD1", "#B8CABA", "#8B9E7B"],
    tip: "Váy linen, sơ mi cotton trắng kem, be sữa hoặc xanh olive nhạt giúp ánh nắng phản chiếu dịu mắt.",
  },
  {
    title: "Tông Film Cổ Điển 90s",
    suitable: "Cổ Điển 90s · Couple Hoàng Hôn",
    swatches: ["#D6B588", "#B85C43", "#6B4F3B", "#2A2B2A"],
    tip: "Blazer oversize, denim tối màu, nâu đất, đỏ gạch hoặc vàng mù tạt tạo chiều sâu hoài niệm đậm chất điện ảnh.",
  },
  {
    title: "Tông Tối Giản Editorial",
    suitable: "Profile Doanh Nhân · Couple Hàn Quốc",
    swatches: ["#FFFFFF", "#D8D6D0", "#6E7370", "#1E231D"],
    tip: "Suit, áo cổ lọ hoặc sơ mi đơn sắc ít họa tiết, phom dáng đứng giúp nổi bật thần thái gương mặt.",
  },
];

export const PHOTOGRAPHER_STANDARDS = [
  {
    step: "01",
    title: "Trao đổi góc mặt trước khi chụp",
    desc: "Dành 10 – 15 phút đầu lắng nghe góc mặt bạn tự tin nhất và thống nhất tinh thần bộ ảnh trước khi bấm máy.",
  },
  {
    step: "02",
    title: "Dẫn dáng tự nhiên, không gượng gạo",
    desc: "Gợi ý chuyển động tay, ánh mắt và câu chuyện tương tác nhẹ nhàng để kể cả người lần đầu chụp vẫn thoải mái.",
  },
  {
    step: "03",
    title: "Xem trực tiếp trên màn hình chuẩn màu",
    desc: "Kiểm tra bố cục, ánh sáng và biểu cảm ngay trong buổi chụp để kịp thời điều chỉnh theo đúng ý bạn.",
  },
  {
    step: "04",
    title: "Chính thợ chụp trực tiếp hậu kỳ",
    desc: "Người bấm máy cũng là người nắm rõ ánh sáng buổi chụp để cân chỉnh màu sắc nhất quán khi bạn gửi yêu cầu chỉnh sửa.",
  },
];
