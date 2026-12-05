import { CalendarCheck, Camera, Eye, Sparkles, Download } from "lucide-react";
import { WORKFLOW_STEPS } from "../../data/studioShowcase";

const STEP_ICONS = [CalendarCheck, Camera, Eye, Sparkles, Download];

export default function CommitmentBar() {
  return (
    <section
      aria-labelledby="workflow-heading"
      className="bg-studio-cream border-b border-studio-border"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-22">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 pb-10 mb-10 border-b border-studio-border">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-studio-dark mb-2.5">
              Quy Trình 5 Bước Minh Bạch
            </p>
            <h2
              id="workflow-heading"
              className="font-serif text-3xl sm:text-4xl font-bold text-studio-text leading-tight"
            >
              Từ Lúc Giữ Ca Chụp Đến Khi Tải Trọn Bộ Ảnh Gốc
            </h2>
          </div>
          <p className="text-sm sm:text-base text-studio-muted max-w-md leading-relaxed">
            Hệ thống điều phối tối đa 3 phòng chụp độc lập mỗi khung giờ, tuyệt đối không ghép khách, theo dõi trọn vẹn tiến độ trực tuyến.
          </p>
        </div>

        <ol className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-5">
          {WORKFLOW_STEPS.map((item, idx) => {
            const Icon = STEP_ICONS[idx] || Camera;
            return (
              <li
                key={item.step}
                className="group relative bg-studio-surface rounded-2xl p-6 border border-studio-border flex flex-col justify-between gap-5 hover:border-studio-primary hover:-translate-y-0.5 hover:shadow-sm transition-all duration-200"
              >
                <div>
                  <div className="flex items-center justify-between mb-5">
                    <span className="text-xs font-bold tracking-[0.16em] text-studio-dark font-mono">
                      BƯỚC {item.step}
                    </span>
                    <div className="w-10 h-10 rounded-xl bg-studio-cream-soft border border-studio-border text-studio-dark flex items-center justify-center group-hover:bg-studio-dark group-hover:text-white group-hover:border-studio-dark transition-colors duration-200">
                      <Icon className="w-4 h-4" aria-hidden="true" />
                    </div>
                  </div>
                  <h3 className="font-sans font-bold text-studio-text text-base mb-2.5 leading-snug">
                    {item.title}
                  </h3>
                  <p className="text-sm text-studio-muted leading-relaxed">
                    {item.desc}
                  </p>
                </div>

                <div className="pt-3.5 border-t border-studio-border/80">
                  <span className="inline-flex items-center px-2.5 py-1 rounded-full bg-studio-cream-soft text-xs font-semibold text-studio-dark">
                    {item.meta}
                  </span>
                </div>
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}
