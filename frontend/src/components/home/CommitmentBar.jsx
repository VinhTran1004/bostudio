import { CalendarCheck, Camera, Eye, Sparkles, Download } from "lucide-react";
import { WORKFLOW_STEPS } from "../../data/studioShowcase";

const STEP_ICONS = [CalendarCheck, Camera, Eye, Sparkles, Download];

export default function CommitmentBar() {
  return (
    <section className="bg-[#FAF9F5] border-b border-[#DDD8CC]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-20">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 pb-10 mb-10 border-b border-[#DDD8CC]">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#8B9E7B] mb-2">
              Quy Trình 5 Bước Minh Bạch
            </p>
            <h2
              className="text-3xl sm:text-4xl font-bold text-[#1E231D]"
              style={{ fontFamily: "'Playfair Display', serif" }}
            >
              Từ Lúc Giữ Ca Chụp Đến Khi Tải Trọn Bộ Ảnh Gốc
            </h2>
          </div>
          <p className="text-sm text-[#4F564D] max-w-md leading-relaxed">
            Hệ thống điều phối tối đa 3 phòng chụp độc lập mỗi khung giờ, tuyệt đối không ghép khách, theo dõi trọn vẹn tiến độ trực tuyến.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-5">
          {WORKFLOW_STEPS.map((item, idx) => {
            const Icon = STEP_ICONS[idx] || Camera;
            return (
              <div
                key={item.step}
                className="relative bg-white rounded-2xl p-5 border border-[#DDD8CC] flex flex-col justify-between gap-4 hover:border-[#8B9E7B] transition-colors"
              >
                <div>
                  <div className="flex items-center justify-between mb-4">
                    <span className="text-xs font-bold tracking-widest text-[#3E5C3B] font-mono">
                      BƯỚC {item.step}
                    </span>
                    <div className="w-9 h-9 rounded-xl bg-[#F4F1EA] border border-[#DDD8CC] text-[#3E5C3B] flex items-center justify-center">
                      <Icon className="w-4 h-4" />
                    </div>
                  </div>
                  <h3 className="font-bold text-[#1E231D] text-base mb-2 leading-snug">
                    {item.title}
                  </h3>
                  <p className="text-xs sm:text-sm text-[#4F564D] leading-relaxed">
                    {item.desc}
                  </p>
                </div>

                <div className="pt-3 border-t border-[#DDD8CC]/70">
                  <span className="inline-block text-[11px] font-semibold text-[#8B9E7B] uppercase tracking-wider">
                    {item.meta}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
