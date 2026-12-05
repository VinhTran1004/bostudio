import { Link } from "react-router-dom";
import { Calendar, ArrowRight } from "lucide-react";

export default function CtaBanner() {
  return (
    <section
      aria-labelledby="cta-banner-heading"
      className="bg-studio-bg py-16 lg:py-24"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="bg-studio-dark text-white rounded-[32px] border border-studio-dark p-8 sm:p-12 lg:p-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-end">
            <div className="lg:col-span-7">
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-studio-primary-light mb-4">
                Đặt Lịch Trực Tuyến · Giữ Ca Riêng Tư
              </p>
              <h2
                id="cta-banner-heading"
                className="font-serif text-3xl sm:text-5xl lg:text-[52px] font-bold text-white leading-[1.1] tracking-[-0.02em]"
              >
                Sẵn Sàng Cho Buổi Chụp{" "}
                <span className="text-studio-cream italic font-normal">Đậm Dấu Ấn Riêng</span>{" "}
                Tại Bơ Studio?
              </h2>
            </div>

            <div className="lg:col-span-5 flex flex-col gap-6">
              <p className="text-sm sm:text-base text-studio-cream/90 leading-relaxed">
                Chọn gói chụp, nhiếp ảnh gia và khung giờ phù hợp ngay trên hệ thống — xác nhận giữ chỗ tức thì qua VNPay.
              </p>
              <div className="flex flex-col sm:flex-row gap-3.5">
                <Link
                  to="/dat-lich"
                  className="inline-flex items-center justify-center gap-2 min-h-[48px] px-7 py-3.5 rounded-full bg-studio-cream text-studio-text font-semibold text-sm sm:text-base whitespace-nowrap hover:bg-studio-surface active:scale-[0.98] transition-all duration-200 shadow-sm cursor-pointer"
                >
                  <Calendar className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Đặt lịch chụp ngay</span>
                  <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                </Link>
                <Link
                  to="/dich-vu"
                  className="inline-flex items-center justify-center min-h-[48px] px-7 py-3.5 rounded-full border border-studio-primary-light/60 text-white font-semibold text-sm sm:text-base whitespace-nowrap hover:bg-studio-primary-hover hover:border-studio-primary-light active:scale-[0.98] transition-all duration-200 cursor-pointer"
                >
                  <span>Xem bảng giá</span>
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
