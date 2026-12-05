import { useState } from "react";
import { ChevronDown, HelpCircle } from "lucide-react";
import { STUDIO_FAQS } from "../../data/studioShowcase";

export default function FaqSection() {
  const [openIndex, setOpenIndex] = useState(-1);

  return (
    <section
      aria-labelledby="faq-heading"
      className="bg-studio-bg py-20 lg:py-26"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-start">
          {/* Cột trái: Tiêu đề & hỗ trợ */}
          <div className="lg:col-span-4 lg:sticky lg:top-24 space-y-4">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-studio-dark">
              Giải Đáp Minh Bạch
            </p>
            <h2
              id="faq-heading"
              className="font-serif text-3xl sm:text-4xl font-bold text-studio-text leading-tight"
            >
              Câu Hỏi Thường Gặp Trước Khi Đặt Lịch
            </h2>
            <p className="text-sm sm:text-base text-studio-muted leading-relaxed">
              Mọi chính sách về tiền cọc, đổi lịch, trang phục và thời gian bàn giao ảnh đều được công khai rõ ràng để bạn an tâm trước buổi chụp.
            </p>
            <div className="p-4 sm:p-5 rounded-2xl bg-studio-cream border border-studio-border flex items-start gap-3 text-sm text-studio-text">
              <HelpCircle className="w-5 h-5 text-studio-dark shrink-0 mt-0.5" aria-hidden="true" />
              <span className="leading-relaxed">
                Cần tư vấn thêm về concept hoặc lịch chụp nhóm riêng? Bạn có thể để lại ghi chú trực tiếp trong biểu mẫu đặt lịch.
              </span>
            </div>
          </div>

          {/* Cột phải: Accordion FAQ */}
          <div className="lg:col-span-8 space-y-3.5">
            {STUDIO_FAQS.map((item, idx) => {
              const isOpen = openIndex === idx;
              const panelId = `faq-panel-${idx}`;
              const buttonId = `faq-button-${idx}`;
              return (
                <div
                  key={item.q}
                  className={`rounded-2xl border transition-all duration-200 ${
                    isOpen
                      ? "bg-studio-surface border-studio-primary shadow-xs"
                      : "bg-studio-surface/80 border-studio-border hover:border-studio-primary/80"
                  }`}
                >
                  <h3>
                    <button
                      id={buttonId}
                      type="button"
                      onClick={() => setOpenIndex(isOpen ? -1 : idx)}
                      aria-expanded={isOpen}
                      aria-controls={panelId}
                      className="w-full min-h-[56px] px-6 py-4 sm:py-5 flex items-center justify-between gap-4 text-left cursor-pointer rounded-2xl"
                    >
                      <span className="font-sans font-semibold text-sm sm:text-base text-studio-text leading-snug">
                        {item.q}
                      </span>
                      <span
                        className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 transition-all duration-200 ${
                          isOpen
                            ? "bg-studio-dark text-white rotate-180"
                            : "bg-studio-cream text-studio-dark"
                        }`}
                        aria-hidden="true"
                      >
                        <ChevronDown className="w-4 h-4" />
                      </span>
                    </button>
                  </h3>
                  {isOpen && (
                    <div
                      id={panelId}
                      role="region"
                      aria-labelledby={buttonId}
                      className="px-6 pb-5 pt-4 text-sm sm:text-base text-studio-muted leading-relaxed border-t border-studio-border/70"
                    >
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
