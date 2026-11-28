import { Link } from "react-router-dom";
import { Calendar, Image as ImageIcon, Clock, MapPin } from "lucide-react";

export default function HeroSection() {
  return (
    <section className="bg-[#F4F1EA] min-h-[calc(100vh-80px)] flex items-center border-b border-[#DDD8CC]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16 w-full">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          {/* Cột trái: Nội dung chính */}
          <div className="lg:col-span-6 order-2 lg:order-1 animate-fade-in-up">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#3E5C3B] mb-5">
              Bơ Studio · Nhiếp ảnh ánh sáng tự nhiên · Hà Nội
            </p>

            <h1
              className="text-4xl sm:text-5xl lg:text-[58px] font-bold text-[#1E231D] leading-[1.08] tracking-[-0.02em] mb-6"
              style={{ fontFamily: "'Playfair Display', serif" }}
            >
              Lưu Giữ Thanh Xuân{" "}
              <span className="text-[#3E5C3B] italic font-normal">Bằng Ánh Sáng</span>{" "}
              Tự Nhiên
            </h1>

            <p className="text-[#4F564D] text-base sm:text-lg leading-relaxed mb-8 max-w-xl">
              Không gian chụp chân dung, kỷ niệm và ngoại cảnh tối giản tại Hà Nội. Bạn tự do là chính mình trước ống kính, sau buổi chụp chọn ảnh và duyệt chỉnh sửa trực tuyến ngay tại nhà.
            </p>

            <div className="flex flex-col sm:flex-row gap-3.5 mb-10">
              <Link
                to="/dat-lich"
                className="inline-flex items-center justify-center gap-2.5 px-7 py-3.5 rounded-full bg-[#E07A5F] text-white font-semibold text-sm sm:text-base hover:bg-[#C8644A] active:scale-[0.98] transition-all duration-200 shadow-sm hover:shadow-md"
              >
                <Calendar className="w-4 h-4" />
                <span>Đặt lịch chụp</span>
              </Link>
              <Link
                to="/tai-khoan?tab=albums"
                className="inline-flex items-center justify-center gap-2.5 px-7 py-3.5 rounded-full border border-[#3E5C3B] text-[#3E5C3B] font-semibold text-sm sm:text-base hover:bg-[#3E5C3B] hover:text-white active:scale-[0.98] transition-all duration-200"
              >
                <ImageIcon className="w-4 h-4" />
                <span>Mở cổng duyệt ảnh</span>
              </Link>
            </div>

            {/* Thông tin vận hành rõ ràng trên màn hình đầu tiên */}
            <div className="pt-6 border-t border-[#DDD8CC] grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm text-[#4F564D]">
              <div className="flex items-start gap-2.5">
                <Clock className="w-4 h-4 text-[#3E5C3B] mt-1 shrink-0" />
                <div>
                  <span className="block font-semibold text-[#1E231D]">08:30 – 20:00 mỗi ngày</span>
                  <span className="text-xs text-[#4F564D]">5 khung giờ chuẩn · 2 phòng chụp độc lập, không ghép khách</span>
                </div>
              </div>
              <div className="flex items-start gap-2.5">
                <MapPin className="w-4 h-4 text-[#3E5C3B] mt-1 shrink-0" />
                <div>
                  <span className="block font-semibold text-[#1E231D]">28 Ngõ Hoa Lư, Hai Bà Trưng, Hà Nội</span>
                  <span className="text-xs text-[#4F564D]">Chụp tại Studio hoặc ngoại cảnh theo yêu cầu</span>
                </div>
              </div>
            </div>
          </div>

          {/* Cột phải: Bộ ảnh chân dung thực tế (không đè thẻ nổi, không chú thích dưới ảnh) */}
          <div className="lg:col-span-6 order-1 lg:order-2 animate-fade-in">
            <div className="grid grid-cols-12 gap-4 items-stretch">
              <div className="col-span-8 relative aspect-[3/4] rounded-2xl overflow-hidden bg-[#FAF9F5] border border-[#DDD8CC]">
                <img
                  src="https://images.unsplash.com/photo-1524504388940-b1c1722653e1?auto=format&fit=crop&w=900&q=85"
                  alt="Chụp ảnh chân dung ánh sáng tự nhiên tại Bơ Studio"
                  className="absolute inset-0 w-full h-full object-cover object-top hover:scale-[1.03] transition-transform duration-500"
                />
              </div>
              <div className="col-span-4 flex flex-col gap-4">
                <div className="relative flex-1 rounded-2xl overflow-hidden bg-[#FAF9F5] border border-[#DDD8CC]">
                  <img
                    src="https://images.unsplash.com/photo-1519741497674-611481863552?auto=format&fit=crop&w=600&q=80"
                    alt="Khoảnh khắc cặp đôi tại Bơ Studio"
                    className="absolute inset-0 w-full h-full object-cover hover:scale-[1.03] transition-transform duration-500"
                  />
                </div>
                <div className="relative flex-1 rounded-2xl overflow-hidden bg-[#FAF9F5] border border-[#DDD8CC]">
                  <img
                    src="https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=600&q=80"
                    alt="Chân dung tối giản ánh sáng mềm tại Bơ Studio"
                    className="absolute inset-0 w-full h-full object-cover object-top hover:scale-[1.03] transition-transform duration-500"
                  />
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
