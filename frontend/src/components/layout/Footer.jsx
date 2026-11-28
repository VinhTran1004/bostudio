import { Link } from "react-router-dom";
import { Camera, MapPin, Phone, Mail, Clock } from "lucide-react";

export default function Footer() {
  return (
    <footer className="bg-[#3E5C3B] text-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-16 pb-10">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-10">
          <div className="lg:col-span-1">
            <div className="flex items-center gap-2.5 mb-4">
              <div className="w-10 h-10 rounded-xl bg-white/15 flex items-center justify-center text-white">
                <Camera className="w-5 h-5" />
              </div>
              <div>
                <div className="text-xl font-bold text-white" style={{ fontFamily: "'Playfair Display', serif" }}>
                  Bơ Studio
                </div>
                <div className="text-[10px] text-[#B8CABA] tracking-widest uppercase">Photography</div>
              </div>
            </div>
            <p className="text-sm text-[#B8CABA] leading-relaxed">
              Nơi lưu giữ những khoảnh khắc thanh xuân mộc mạc nhất của bạn — ánh sáng tự nhiên, tone màu tinh tế và không khí ấm cúng đặc trưng.
            </p>
            <div className="flex gap-3 mt-6">
              {["facebook", "instagram", "tiktok"].map((social) => (
                <a
                  key={social}
                  href="#"
                  onClick={(e) => e.preventDefault()}
                  className="w-9 h-9 rounded-full bg-white/10 hover:bg-[#E07A5F] flex items-center justify-center transition-colors duration-200"
                  aria-label={social}
                >
                  <span className="text-xs uppercase font-bold">
                    {social === "facebook" ? "f" : social === "instagram" ? "ig" : "tk"}
                  </span>
                </a>
              ))}
            </div>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-white mb-5 tracking-wider uppercase">Khám phá</h3>
            <ul className="space-y-3">
              {[
                { href: "/dich-vu", label: "Dịch vụ chụp ảnh" },
                { href: "/gallery", label: "Bộ sưu tập" },
                { href: "/nhiep-anh-gia", label: "Nhiếp ảnh gia" },
                { href: "/dat-lich", label: "Đặt lịch chụp" },
                { href: "/tai-khoan?tab=albums", label: "Cổng duyệt ảnh" },
              ].map((link) => (
                <li key={link.href}>
                  <Link to={link.href} className="text-sm text-[#B8CABA] hover:text-white transition-colors duration-150">
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-white mb-5 tracking-wider uppercase">Liên hệ</h3>
            <ul className="space-y-4">
              <li className="flex items-start gap-3">
                <MapPin className="w-4 h-4 text-[#8B9E7B] mt-0.5 shrink-0" />
                <div>
                  <p className="text-sm text-[#B8CABA]">28 Ngõ Hoa Lư, Lê Đại Hành, Hai Bà Trưng</p>
                  <p className="text-sm text-[#B8CABA]">Hà Nội, Việt Nam</p>
                </div>
              </li>
              <li className="flex items-center gap-3">
                <Phone className="w-4 h-4 text-[#8B9E7B] shrink-0" />
                <a href="tel:0901234567" className="text-sm text-[#B8CABA] hover:text-white transition-colors">
                  0901 234 567
                </a>
              </li>
              <li className="flex items-center gap-3">
                <Mail className="w-4 h-4 text-[#8B9E7B] shrink-0" />
                <a href="mailto:hello@bostudio.vn" className="text-sm text-[#B8CABA] hover:text-white transition-colors">
                  hello@bostudio.vn
                </a>
              </li>
              <li className="flex items-start gap-3">
                <Clock className="w-4 h-4 text-[#8B9E7B] mt-0.5 shrink-0" />
                <div>
                  <p className="text-sm text-[#B8CABA]">Thứ 2 – Thứ 7: 8:00 – 20:00</p>
                  <p className="text-sm text-[#B8CABA]">Chủ nhật: 9:00 – 18:00</p>
                </div>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-white mb-5 tracking-wider uppercase">Nhận ưu đãi</h3>
            <p className="text-sm text-[#B8CABA] mb-4">
              Đăng ký để nhận thông tin ưu đãi, concept mới nhất và mẹo chụp ảnh đẹp.
            </p>
            <form
              className="space-y-3"
              onSubmit={(e) => {
                e.preventDefault();
                alert("Cảm ơn bạn đã đăng ký nhận ưu đãi từ Bơ Studio!");
              }}
            >
              <input
                type="email"
                placeholder="Email của bạn..."
                className="w-full px-4 py-2.5 rounded-xl bg-white/10 border border-white/20 text-white placeholder-[#8C9488] text-sm focus:outline-none focus:border-[#8B9E7B] transition-colors"
              />
              <button
                type="submit"
                className="w-full py-2.5 rounded-xl bg-[#E07A5F] hover:bg-[#C8644A] text-white text-sm font-semibold transition-colors duration-200 cursor-pointer"
              >
                Đăng ký ngay
              </button>
            </form>
          </div>
        </div>
      </div>

      <div className="border-t border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 flex flex-col sm:flex-row items-center justify-between gap-3">
          <p className="text-xs text-[#8C9488] text-center sm:text-left">
            &copy; 2026 Bơ Studio — Khóa luận Tốt nghiệp CNTT. Mọi quyền được bảo lưu.
          </p>
          <div className="flex gap-4">
            <span className="text-xs text-[#8C9488]">Chính sách bảo mật</span>
            <span className="text-xs text-[#8C9488]">Điều khoản sử dụng</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
