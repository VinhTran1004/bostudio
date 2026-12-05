import { Link, useLocation } from "react-router-dom";
import { buildAuthUrl } from "../../utils/authRedirect";
import { Camera, MapPin, Phone, Mail, Clock, ArrowUpRight } from "lucide-react";

const EXPLORE_LINKS = [
  { href: "/dich-vu", label: "Dịch vụ chụp ảnh" },
  { href: "/gallery", label: "Thư viện Concept" },
  { href: "/nhiep-anh-gia", label: "Đội ngũ nhiếp ảnh" },
  { href: "/dat-lich", label: "Đặt lịch chụp" },
  { href: "/tai-khoan?tab=albums", label: "Cổng duyệt ảnh" },
];

const SOCIAL_LINKS = [
  { id: "facebook", label: "Facebook Bơ Studio", short: "FB" },
  { id: "instagram", label: "Instagram Bơ Studio", short: "IG" },
  { id: "tiktok", label: "TikTok Bơ Studio", short: "TT" },
];

export default function Footer() {
  const location = useLocation();
  const loginUrl = buildAuthUrl("/dang-nhap", location);
  const registerUrl = buildAuthUrl("/dang-ky", location);
  return (
    <footer className="bg-studio-dark text-white border-t-4 border-studio-primary">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-16 pb-12">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-10 lg:gap-8">
          {/* Cột thương hiệu */}
          <div className="lg:col-span-4 space-y-5">
            <Link to="/" className="inline-flex items-center gap-3 group">
              <div className="w-11 h-11 rounded-xl bg-studio-cream/15 border border-studio-cream/25 flex items-center justify-center text-studio-cream transition-colors group-hover:bg-studio-cream group-hover:text-studio-dark">
                <Camera className="w-5 h-5" aria-hidden="true" />
              </div>
              <div>
                <div
                  className="text-2xl font-bold text-white leading-none"
                  style={{ fontFamily: "var(--font-serif)" }}
                >
                  Bơ Studio
                </div>
                <div className="text-[10px] text-studio-primary-light tracking-[0.22em] uppercase font-semibold mt-1">
                  Photography
                </div>
              </div>
            </Link>

            <p className="text-sm text-studio-cream/90 leading-relaxed max-w-sm">
              Nơi lưu giữ những khoảnh khắc thanh xuân mộc mạc nhất của bạn — ánh sáng tự nhiên, tone màu tinh tế và không khí ấm cúng đặc trưng tại Hà Nội.
            </p>

            <div className="flex items-center gap-2.5 pt-1">
              {SOCIAL_LINKS.map((social) => (
                <a
                  key={social.id}
                  href="#"
                  onClick={(e) => e.preventDefault()}
                  className="w-11 h-11 rounded-full bg-white/10 border border-white/15 hover:bg-studio-cream hover:text-studio-dark text-studio-cream flex items-center justify-center transition-colors duration-200"
                  aria-label={social.label}
                >
                  <span className="text-xs font-bold tracking-wider">{social.short}</span>
                </a>
              ))}
            </div>
          </div>

          {/* Cột Khám phá */}
          <div className="lg:col-span-2">
            <h2
              className="text-xs font-bold text-studio-primary-light mb-4 tracking-[0.18em] uppercase"
              style={{ fontFamily: "var(--font-sans)" }}
            >
              Khám phá
            </h2>
            <ul className="space-y-1.5">
              {EXPLORE_LINKS.map((link) => (
                <li key={link.href}>
                  <Link
                    to={link.href}
                    className="min-h-[40px] inline-flex items-center text-sm text-studio-cream/90 hover:text-white transition-colors duration-150"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Cột Liên hệ */}
          <div className="lg:col-span-3">
            <h2
              className="text-xs font-bold text-studio-primary-light mb-4 tracking-[0.18em] uppercase"
              style={{ fontFamily: "var(--font-sans)" }}
            >
              Liên hệ
            </h2>
            <ul className="space-y-3.5 text-sm text-studio-cream/90">
              <li className="flex items-start gap-3">
                <MapPin className="w-4 h-4 text-studio-primary-light mt-1 shrink-0" aria-hidden="true" />
                <div>
                  <p>28 Ngõ Hoa Lư, Lê Đại Hành, Hai Bà Trưng</p>
                  <p className="text-studio-primary-light/95">Hà Nội, Việt Nam</p>
                </div>
              </li>
              <li className="flex items-center gap-3">
                <Phone className="w-4 h-4 text-studio-primary-light shrink-0" aria-hidden="true" />
                <a
                  href="tel:0901234567"
                  className="min-h-[36px] inline-flex items-center hover:text-white transition-colors tabular-nums"
                >
                  0901 234 567
                </a>
              </li>
              <li className="flex items-center gap-3">
                <Mail className="w-4 h-4 text-studio-primary-light shrink-0" aria-hidden="true" />
                <a
                  href="mailto:hello@bostudio.vn"
                  className="min-h-[36px] inline-flex items-center hover:text-white transition-colors"
                >
                  hello@bostudio.vn
                </a>
              </li>
              <li className="flex items-start gap-3">
                <Clock className="w-4 h-4 text-studio-primary-light mt-1 shrink-0" aria-hidden="true" />
                <div>
                  <p>Thứ 2 – Thứ 7: 08:00 – 20:00</p>
                  <p>Chủ nhật: 09:00 – 18:00</p>
                </div>
              </li>
            </ul>
          </div>

          {/* Cột Thành viên */}
          <div className="lg:col-span-3">
            <div className="rounded-2xl bg-white/8 border border-white/15 p-5 space-y-4">
              <h2
                className="text-xs font-bold text-studio-primary-light tracking-[0.18em] uppercase"
                style={{ fontFamily: "var(--font-sans)" }}
              >
                Thành viên Bơ Studio
              </h2>
              <p className="text-sm text-studio-cream/90 leading-relaxed">
                Tạo tài khoản miễn phí để đặt lịch giữ ca nhanh, theo dõi tiến độ buổi chụp và truy cập Cổng duyệt ảnh trực tuyến mọi lúc.
              </p>
              <div className="space-y-3 pt-1">
                <Link
                  to={registerUrl}
                  className="min-h-[44px] w-full inline-flex items-center justify-center gap-1.5 px-5 py-2.5 rounded-full bg-studio-cream hover:bg-white text-studio-dark text-sm font-semibold transition-colors duration-200 shadow-xs"
                >
                  <span>Đăng ký ngay</span>
                  <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
                </Link>
                <p className="text-xs text-studio-cream/85 text-center">
                  Đã có tài khoản?{" "}
                  <Link to={loginUrl} className="text-white font-semibold underline underline-offset-4 hover:text-studio-cream">
                    Đăng nhập
                  </Link>
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="border-t border-white/15">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 flex flex-col sm:flex-row items-center justify-between gap-3">
          <p className="text-xs text-studio-cream/85 text-center sm:text-left">
            &copy; 2026 Bơ Studio — Khóa luận Tốt nghiệp CNTT. Mọi quyền được bảo lưu.
          </p>
          <div className="flex items-center gap-5 text-xs text-studio-cream/85">
            <span>Chính sách bảo mật</span>
            <span aria-hidden="true" className="text-white/30">·</span>
            <span>Điều khoản sử dụng</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
