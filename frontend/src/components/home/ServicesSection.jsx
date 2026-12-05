import { Link } from "react-router-dom";
import { Camera, Clock, Sparkles, Calendar, Star, ArrowUpRight } from "lucide-react";
import { formatVND } from "../../utils/format";
import { serviceUrl, bookingUrl } from "../../utils/routes";

export default function ServicesSection({ services = [], loading = false }) {
  const displayed = services.slice(0, 6);

  return (
    <section
      aria-labelledby="services-heading"
      className="bg-studio-primary text-white py-20 lg:py-26"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-12">
          <div>
            <p className="inline-flex items-center px-3 py-1 rounded-full bg-studio-cream text-xs font-semibold uppercase tracking-[0.2em] text-studio-dark mb-3">
              Bảng Giá Minh Bạch
            </p>
            <h2
              id="services-heading"
              className="font-serif text-3xl sm:text-4xl lg:text-[42px] font-bold text-white leading-tight drop-shadow-xs"
            >
              Các Gói Chụp Tại Bơ Studio
            </h2>
          </div>
          <Link
            to="/dich-vu"
            className="inline-flex items-center justify-center gap-2 min-h-[44px] px-6 py-3 rounded-full bg-studio-cream text-studio-dark text-sm font-semibold hover:bg-studio-surface active:scale-[0.98] transition-all duration-200 self-start md:self-auto shadow-xs cursor-pointer"
          >
            <span>Xem tất cả gói dịch vụ</span>
            <ArrowUpRight className="w-4 h-4 shrink-0" aria-hidden="true" />
          </Link>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6" aria-busy="true">
            {[1, 2, 3].map((i) => (
              <div
                key={i}
                className="bg-studio-surface rounded-2xl overflow-hidden border border-studio-primary-light/20 animate-pulse"
              >
                <div className="aspect-[4/3] bg-studio-cream" />
                <div className="p-6 space-y-3.5">
                  <div className="h-6 w-2/3 bg-studio-cream rounded" />
                  <div className="h-4 w-full bg-studio-cream-soft rounded" />
                  <div className="h-4 w-4/5 bg-studio-cream-soft rounded" />
                  <div className="h-11 w-full bg-studio-cream rounded-full mt-4" />
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {displayed.map((service) => (
              <article
                key={service.id}
                className="group bg-studio-surface text-studio-text rounded-2xl overflow-hidden border border-studio-primary-light/20 hover:-translate-y-1 hover:shadow-lg transition-all duration-200 flex flex-col"
              >
                <Link
                  to={serviceUrl(service)}
                  className="relative aspect-[4/3] bg-studio-cream-soft overflow-hidden shrink-0 block"
                  aria-label={`Xem chi tiết gói ${service.name}`}
                >
                  {service.imageUrl ? (
                    <img
                      src={service.imageUrl}
                      alt={service.name}
                      decoding="async"
                      className="absolute inset-0 w-full h-full object-cover object-top group-hover:scale-[1.03] transition-transform duration-500 ease-out"
                      loading="lazy"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-studio-primary">
                      <Camera className="w-10 h-10" aria-hidden="true" />
                    </div>
                  )}
                  <span className="absolute top-3.5 right-3.5 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-studio-cream/95 backdrop-blur-xs text-studio-dark text-xs font-semibold border border-studio-border">
                    <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{service.duration}</span>
                  </span>
                </Link>

                <div className="p-6 flex-1 flex flex-col">
                  <div className="flex items-start justify-between gap-3 mb-2.5">
                    <Link to={serviceUrl(service)} className="min-w-0">
                      <h3 className="font-serif text-xl font-bold text-studio-text group-hover:text-studio-dark transition-colors leading-snug">
                        {service.name}
                      </h3>
                    </Link>
                    {service.reviewCount > 0 && (
                      <span
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-studio-cream-soft border border-studio-border text-xs font-semibold text-studio-text shrink-0 mt-0.5"
                        aria-label={`Đánh giá ${service.avgRating} trên 5 sao`}
                      >
                        <Star className="w-3.5 h-3.5 fill-amber-500 text-amber-500" aria-hidden="true" />
                        <span>{service.avgRating}</span>
                      </span>
                    )}
                  </div>

                  <p className="text-sm text-studio-muted line-clamp-2 mb-4 flex-1 leading-relaxed">
                    {service.description}
                  </p>

                  <div className="mb-5">
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-studio-cream-soft border border-studio-border/80 text-xs font-semibold text-studio-dark">
                      <Sparkles className="w-3.5 h-3.5 text-studio-primary-hover shrink-0" aria-hidden="true" />
                      <span>Tặng {service.includedRetouchCount ?? 10} ảnh chỉnh sửa</span>
                    </span>
                  </div>

                  <div className="pt-4 border-t border-studio-border flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <span className="text-[11px] font-medium text-studio-muted block leading-tight">
                        Giá gói cơ bản
                      </span>
                      <span className="text-base xl:text-[17px] font-bold text-studio-accent-dark whitespace-nowrap tabular-nums">
                        {formatVND(service.basePrice)}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <Link
                        to={serviceUrl(service)}
                        className="inline-flex items-center justify-center min-h-[40px] px-3 py-2 rounded-full border border-studio-dark text-studio-dark hover:bg-studio-cream text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer"
                      >
                        Chi tiết
                      </Link>
                      <Link
                        to={bookingUrl({ service })}
                        className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3.5 py-2 rounded-full bg-studio-dark hover:bg-studio-primary-hover text-white text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer"
                      >
                        <Calendar className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        <span>Đặt ngay</span>
                      </Link>
                    </div>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
