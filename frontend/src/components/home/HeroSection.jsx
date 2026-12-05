import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { Calendar, Image as ImageIcon, Clock, MapPin, ArrowRight } from "lucide-react";
import { HERO_BANNERS } from "../../data/studioShowcase";

const AUTOPLAY_INTERVAL_MS = 2000;

export default function HeroSection() {
  const [activeIndex, setActiveIndex] = useState(0);
  const totalSlides = HERO_BANNERS.length;

  useEffect(() => {
    if (totalSlides <= 1) return undefined;
    const timerId = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % totalSlides);
    }, AUTOPLAY_INTERVAL_MS);
    return () => window.clearInterval(timerId);
  }, [totalSlides]);

  return (
    <section
      aria-label="Giới thiệu Bơ Studio"
      className="relative w-full min-h-[calc(100dvh-80px)] sm:min-h-[650px] lg:min-h-[720px] flex items-stretch overflow-hidden bg-studio-text text-white border-b border-studio-border"
    >
      {/* Lớp ảnh nền Full-bleed Slideshow tự động chuyển mỗi 2 giây */}
      <div className="absolute inset-0 z-0 select-none" aria-hidden="true">
        {HERO_BANNERS.map((banner, index) => {
          const isActive = index === activeIndex;
          return (
            <div
              key={banner.id}
              className={`absolute inset-0 transition-all duration-700 ease-out motion-reduce:transition-none motion-reduce:transform-none ${
                isActive ? "opacity-100 scale-105" : "opacity-0 scale-100 pointer-events-none"
              }`}
            >
              <img
                src={banner.image}
                alt={banner.alt}
                fetchPriority={index === 0 ? "high" : undefined}
                loading="eager"
                decoding="async"
                className="w-full h-full object-cover object-center sm:object-right"
              />
            </div>
          );
        })}

        {/* Lớp phủ gradient scrim ngang + dọc đảm bảo tương phản WCAG AA >= 4.5:1 trên cả 5 ảnh */}
        <div className="absolute inset-0 bg-gradient-to-r from-studio-text/90 via-studio-dark/65 to-studio-text/20 pointer-events-none" />
        <div className="absolute inset-0 bg-gradient-to-t from-studio-text/75 via-transparent to-studio-text/25 pointer-events-none" />
      </div>

      {/* Nội dung biên tập + Thanh thông tin vận hành trực tiếp trên nền banner */}
      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 lg:py-20 w-full flex flex-col justify-between gap-10">
        {/* Khối nội dung chính */}
        <div className="my-auto max-w-2xl animate-fade-in-up">
          <div className="inline-flex items-center gap-2.5 px-4 py-1.5 rounded-full bg-studio-text/50 backdrop-blur-md border border-studio-cream/30 mb-6">
            <span className="w-2 h-2 rounded-full bg-studio-cream shrink-0" aria-hidden="true" />
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-studio-cream">
              Bơ Studio · Nhiếp ảnh ánh sáng tự nhiên · Hà Nội
            </p>
          </div>

          <h1 className="font-serif text-4xl sm:text-5xl lg:text-[60px] font-bold text-white leading-[1.08] tracking-[-0.02em] mb-6 text-balance drop-shadow-sm">
            Lưu Giữ Thanh Xuân{" "}
            <span className="text-studio-cream italic font-normal">Bằng Ánh Sáng</span>{" "}
            Tự Nhiên
          </h1>

          <p className="text-studio-cream/95 text-base sm:text-lg leading-relaxed mb-9 max-w-xl">
            Không gian chụp chân dung, kỷ niệm và ngoại cảnh tối giản tại Hà Nội. Bạn tự do là chính mình trước ống kính, sau buổi chụp chọn ảnh và duyệt chỉnh sửa trực tuyến ngay tại nhà.
          </p>

          <div className="flex flex-col sm:flex-row gap-3.5">
            <Link
              to="/dat-lich"
              className="inline-flex items-center justify-center gap-2.5 min-h-[48px] px-7 py-3.5 rounded-full bg-studio-cream text-studio-dark font-semibold text-sm sm:text-base hover:bg-white active:scale-[0.98] transition-all duration-200 shadow-lg hover:shadow-xl cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-studio-cream"
            >
              <Calendar className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Đặt lịch chụp</span>
              <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
            </Link>
            <Link
              to="/tai-khoan?tab=albums"
              className="inline-flex items-center justify-center gap-2.5 min-h-[48px] px-7 py-3.5 rounded-full bg-white/15 backdrop-blur-md text-white border border-studio-cream/40 font-semibold text-sm sm:text-base hover:bg-white/25 hover:border-studio-cream/70 active:scale-[0.98] transition-all duration-200 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-studio-cream"
            >
              <ImageIcon className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Mở cổng duyệt ảnh</span>
            </Link>
          </div>
        </div>

        {/* Thanh đáy: Thông tin giờ mở cửa & địa chỉ */}
        <div className="pt-6 border-t border-studio-cream/25">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 text-sm max-w-2xl">
            <div className="flex items-start gap-3">
              <span className="w-10 h-10 rounded-xl bg-white/12 backdrop-blur-md border border-studio-cream/25 text-studio-cream flex items-center justify-center shrink-0">
                <Clock className="w-4 h-4" aria-hidden="true" />
              </span>
              <div>
                <span className="block font-semibold text-white">08:30 – 20:00 mỗi ngày</span>
                <span className="text-xs text-studio-cream/85 leading-relaxed">
                  5 khung giờ chuẩn · 3 phòng chụp độc lập, không ghép khách
                </span>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <span className="w-10 h-10 rounded-xl bg-white/12 backdrop-blur-md border border-studio-cream/25 text-studio-cream flex items-center justify-center shrink-0">
                <MapPin className="w-4 h-4" aria-hidden="true" />
              </span>
              <div>
                <span className="block font-semibold text-white">
                  28 Ngõ Hoa Lư, Hai Bà Trưng, Hà Nội
                </span>
                <span className="text-xs text-studio-cream/85 leading-relaxed">
                  Chụp tại Studio hoặc ngoại cảnh theo yêu cầu
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
