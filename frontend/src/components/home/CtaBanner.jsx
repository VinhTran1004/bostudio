import { Link } from "react-router-dom";
import { Calendar } from "lucide-react";

export default function CtaBanner() {
  return (
    <section className="bg-[#F4F1EA] py-20 lg:py-28">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-end border-t border-[#DDD8CC] pt-14">
          <div className="lg:col-span-7">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#8B9E7B] mb-4">
              Đặt Lịch Trực Tuyến · Giữ Ca Riêng Tư
            </p>
            <h2
              className="text-3xl sm:text-5xl lg:text-[54px] font-bold text-[#1E231D] leading-[1.1] tracking-[-0.02em]"
              style={{ fontFamily: "'Playfair Display', serif" }}
            >
              Sẵn Sàng Cho Buổi Chụp{" "}
              <span className="text-[#3E5C3B] italic font-normal">Đậm Dấu Ấn Riêng</span>{" "}
              Tại Bơ Studio?
            </h2>
          </div>

          <div className="lg:col-span-5 flex flex-col gap-5">
            <p className="text-sm sm:text-base text-[#4F564D] leading-relaxed">
              Chọn gói chụp, nhiếp ảnh gia và khung giờ phù hợp ngay trên hệ thống — xác nhận giữ chỗ tức thì qua VietQR.
            </p>
            <div className="flex flex-col sm:flex-row gap-3">
              <Link
                to="/dat-lich"
                className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-full bg-[#E07A5F] text-white font-semibold text-sm whitespace-nowrap hover:bg-[#C8644A] active:scale-[0.98] transition-all duration-200 shadow-sm hover:shadow-md"
              >
                <Calendar className="w-4 h-4 shrink-0" />
                <span>Đặt lịch chụp ngay</span>
              </Link>
              <Link
                to="/dich-vu"
                className="inline-flex items-center justify-center px-6 py-3.5 rounded-full border border-[#3E5C3B] text-[#3E5C3B] font-semibold text-sm whitespace-nowrap hover:bg-[#3E5C3B] hover:text-white active:scale-[0.98] transition-all duration-200"
              >
                <span>Xem bảng giá</span>
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
