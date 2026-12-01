import { useState } from "react";
import { ChevronDown, HelpCircle } from "lucide-react";
import { STUDIO_FAQS } from "../../data/studioShowcase";

export default function FaqSection() {
  const [openIndex, setOpenIndex] = useState(0);

  return (
    <section className="bg-[#FAF9F5] border-t border-[#DDD8CC] py-20 lg:py-24">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
          {/* Cột trái: Tiêu đề & hỗ trợ */}
          <div className="lg:col-span-4 space-y-4">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#8B9E7B]">
              Giải Đáp Minh Bạch
            </p>
            <h2
              className="text-3xl sm:text-4xl font-bold text-[#1E231D] leading-tight"
              style={{ fontFamily: "'Playfair Display', serif" }}
            >
              Câu Hỏi Thường Gặp Trước Khi Đặt Lịch
            </h2>
            <p className="text-sm text-[#4F564D] leading-relaxed">
              Mọi chính sách về tiền cọc, đổi lịch, trang phục và thời gian bàn giao ảnh đều được công khai rõ ràng để bạn an tâm trước buổi chụp.
            </p>
            <div className="p-4 rounded-2xl bg-[#F4F1EA] border border-[#DDD8CC] flex items-start gap-3 text-xs text-[#4F564D]">
              <HelpCircle className="w-4 h-4 text-[#3E5C3B] shrink-0 mt-0.5" />
              <span>
                Cần tư vấn thêm về concept hoặc lịch chụp nhóm riêng? Bạn có thể để lại ghi chú trực tiếp trong biểu mẫu đặt lịch.
              </span>
            </div>
          </div>

          {/* Cột phải: Accordion FAQ */}
          <div className="lg:col-span-8 space-y-3">
            {STUDIO_FAQS.map((item, idx) => {
              const isOpen = openIndex === idx;
              return (
                <div
                  key={item.q}
                  className={`rounded-2xl border transition-colors ${
                    isOpen
                      ? "bg-white border-[#8B9E7B] shadow-sm"
                      : "bg-white/75 border-[#DDD8CC] hover:border-[#8B9E7B]/70"
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setOpenIndex(isOpen ? -1 : idx)}
                    className="w-full px-6 py-4 sm:py-5 flex items-center justify-between gap-4 text-left cursor-pointer"
                    aria-expanded={isOpen}
                  >
                    <span className="font-semibold text-sm sm:text-base text-[#1E231D] leading-snug">
                      {item.q}
                    </span>
                    <span
                      className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 transition-all ${
                        isOpen ? "bg-[#3E5C3B] text-white rotate-180" : "bg-[#F4F1EA] text-[#3E5C3B]"
                      }`}
                    >
                      <ChevronDown className="w-4 h-4" />
                    </span>
                  </button>
                  {isOpen && (
                    <div className="px-6 pb-5 pt-0 text-sm text-[#4F564D] leading-relaxed border-t border-[#DDD8CC]/60 mt-1 pt-4">
                      {item.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
