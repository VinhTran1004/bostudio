import { Link } from "react-router-dom";
import { Check, Camera, Calendar, ArrowRight } from "lucide-react";
import { STUDIO_ROOMS, STUDIO_GEAR, STUDIO_IMAGES } from "../../data/studioShowcase";

export default function StudioSpaceSection() {
  return (
    <section
      aria-labelledby="studio-space-heading"
      className="bg-studio-cream-soft border-y border-studio-border py-20 lg:py-26"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-12">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-studio-dark mb-2.5">
              Không Gian &amp; Trang Thiết Bị
            </p>
            <h2
              id="studio-space-heading"
              className="font-serif text-3xl sm:text-4xl lg:text-[42px] font-bold text-studio-text leading-tight"
            >
              Ba Phòng Chụp Độc Lập Tại Bơ Studio
            </h2>
          </div>
          <p className="text-sm sm:text-base text-studio-muted max-w-md leading-relaxed">
            Mỗi khung giờ chỉ nhận tối đa 3 ca chụp ở 3 phòng riêng biệt, set up linh hoạt mọi concept và tuyệt đối không ghép khách.
          </p>
        </div>

        {/* 3 Phòng chụp độc lập */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-10">
          {STUDIO_ROOMS.map((room) => (
            <article
              key={room.id}
              className="group bg-studio-surface rounded-2xl overflow-hidden border border-studio-border hover:border-studio-primary hover:-translate-y-0.5 hover:shadow-sm transition-all duration-200 flex flex-col"
            >
              <div className="relative aspect-[16/10] bg-studio-cream overflow-hidden shrink-0">
                <img
                  src={room.image}
                  alt={room.name}
                  decoding="async"
                  className="absolute inset-0 w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-500 ease-out"
                  loading="lazy"
                />
                <div className="absolute top-3.5 left-3.5 right-3.5 flex flex-wrap items-center gap-2">
                  <span className="px-3 py-1 rounded-full bg-studio-text/90 backdrop-blur-xs text-white text-xs font-semibold whitespace-nowrap">
                    {room.code}
                  </span>
                  <span className="px-3 py-1 rounded-full bg-studio-cream/95 text-studio-dark text-xs font-semibold border border-studio-border whitespace-nowrap">
                    {room.area}
                  </span>
                </div>
              </div>

              <div className="p-6 sm:p-7 flex-1 flex flex-col">
                <h3 className="font-serif text-xl sm:text-2xl font-bold text-studio-text mb-2.5 leading-snug">
                  {room.name}
                </h3>
                <p className="text-sm text-studio-muted leading-relaxed mb-5">
                  {room.description}
                </p>

                <ul className="space-y-3 pt-4 border-t border-studio-border mt-auto">
                  {room.highlights.map((item) => (
                    <li key={item} className="flex items-start gap-2.5 text-sm text-studio-text">
                      <span
                        className="w-5 h-5 rounded-full bg-studio-cream text-studio-dark flex items-center justify-center shrink-0 mt-0.5"
                        aria-hidden="true"
                      >
                        <Check className="w-3 h-3" />
                      </span>
                      <span className="leading-snug">{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </article>
          ))}
        </div>

        {/* Dải thiết bị quang học & đặt phòng */}
        <div className="bg-studio-text text-white rounded-3xl overflow-hidden border border-studio-text shadow-sm">
          <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch">
            <div className="lg:col-span-4 relative aspect-[16/10] lg:aspect-auto lg:min-h-full overflow-hidden bg-studio-dark">
              <img
                src={STUDIO_IMAGES.gearCamera}
                alt="Hệ thống máy ảnh và ống kính tại Bơ Studio"
                decoding="async"
                className="absolute inset-0 w-full h-full object-cover"
                loading="lazy"
              />
              <div className="absolute inset-0 bg-gradient-to-r from-transparent to-studio-text/70 hidden lg:block" />
            </div>

            <div className="lg:col-span-8 p-6 sm:p-8 lg:p-10 flex flex-col justify-between gap-7">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.2em] text-studio-primary-light mb-2">
                    <Camera className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Tiêu Chuẩn Thiết Bị</span>
                  </span>
                  <h3 className="font-serif text-2xl sm:text-3xl font-bold text-white leading-snug">
                    Thiết Bị Quang Học &amp; Màn Hình Chuẩn Màu
                  </h3>
                </div>
                <Link
                  to="/dat-lich"
                  className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 rounded-full bg-studio-cream hover:bg-studio-surface text-studio-text text-sm font-semibold whitespace-nowrap self-start sm:self-auto active:scale-[0.98] transition-all duration-200 cursor-pointer"
                >
                  <Calendar className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Giữ ca phòng chụp</span>
                  <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                </Link>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
                {STUDIO_GEAR.map((g) => (
                  <div
                    key={g.label}
                    className="p-4 rounded-2xl bg-white/6 border border-white/12"
                  >
                    <span className="block text-xs text-studio-primary-light uppercase tracking-wider font-medium">
                      {g.label}
                    </span>
                    <span className="block text-sm font-semibold text-white mt-1.5 leading-snug">
                      {g.value}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
