import { Link } from "react-router-dom";
import { Camera, Clock, Sparkles, Calendar, Star } from "lucide-react";
import { formatVND } from "../../utils/format";
import { serviceUrl, bookingUrl } from "../../utils/routes";

export default function ServicesSection({ services = [], loading = false }) {
  const displayed = services.slice(0, 6);

  return (
    <section className="bg-[#3E5C3B] text-white py-20 lg:py-24">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-12">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#B8CABA] mb-2">
              Bảng Giá Minh Bạch
            </p>
            <h2
              className="text-3xl sm:text-4xl lg:text-[42px] font-bold text-white"
              style={{ fontFamily: "'Playfair Display', serif" }}
            >
              Các Gói Chụp Tại Bơ Studio
            </h2>
          </div>
          <Link
            to="/dich-vu"
            className="inline-flex items-center px-6 py-3 rounded-full bg-[#FAF9F5] text-[#1E231D] text-sm font-semibold hover:bg-white active:scale-[0.98] transition-all duration-200 self-start md:self-auto"
          >
            <span>Xem tất cả gói dịch vụ</span>
          </Link>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3].map((i) => (
              <div key={i} className="bg-[#FAF9F5] rounded-2xl overflow-hidden border border-white/15 animate-pulse">
                <div className="aspect-[4/3] bg-[#E5E0D5]" />
                <div className="p-6 space-y-3">
                  <div className="h-6 w-2/3 bg-[#E5E0D5] rounded" />
                  <div className="h-4 w-full bg-[#E5E0D5] rounded" />
                  <div className="h-10 w-full bg-[#E5E0D5] rounded-full" />
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {displayed.map((service) => (
              <article
                key={service.id}
                className="group bg-[#FAF9F5] text-[#1E231D] rounded-2xl overflow-hidden border border-white/15 hover:-translate-y-0.5 transition-all duration-200 flex flex-col"
              >
                <Link
                  to={serviceUrl(service)}
                  className="relative aspect-[4/3] bg-[#F4F1EA] overflow-hidden shrink-0 block"
                >
                  {service.imageUrl ? (
                    <img
                      src={service.imageUrl}
                      alt={service.name}
                      className="absolute inset-0 w-full h-full object-cover object-top group-hover:scale-[1.03] transition-transform duration-500"
                      loading="lazy"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-[#8B9E7B]/50">
                      <Camera className="w-10 h-10" />
                    </div>
                  )}
                  <span className="absolute top-3.5 right-3.5 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FAF9F5]/95 text-[#3E5C3B] text-xs font-semibold border border-[#DDD8CC]">
                    <Clock className="w-3.5 h-3.5" />
                    <span>{service.duration}</span>
                  </span>
                </Link>

                <div className="p-6 flex-1 flex flex-col">
                  <div className="flex items-start justify-between gap-2 mb-2">
                    <Link to={serviceUrl(service)} className="min-w-0">
                      <h3
                        className="text-xl font-bold text-[#1E231D] group-hover:text-[#3E5C3B] transition-colors leading-snug"
                        style={{ fontFamily: "'Playfair Display', serif" }}
                      >
                        {service.name}
                      </h3>
                    </Link>
                    {service.reviewCount > 0 && (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#1E231D] shrink-0 mt-1">
                        <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                        <span>{service.avgRating}</span>
                      </span>
                    )}
                  </div>

                  <p className="text-sm text-[#4F564D] line-clamp-2 mb-4 flex-1 leading-relaxed">
                    {service.description}
                  </p>

                  <p className="text-xs font-semibold text-[#3E5C3B] inline-flex items-center gap-1.5 mb-5">
                    <Sparkles className="w-3.5 h-3.5 text-[#8B9E7B]" />
                    <span>Tặng {service.includedRetouchCount ?? 10} ảnh chỉnh sửa</span>
                  </p>

                  <div className="pt-4 border-t border-[#DDD8CC] flex items-center justify-between gap-3">
                    <div>
                      <span className="text-[10px] uppercase tracking-wider text-[#8C9488] block">
                        Giá gói cơ bản
                      </span>
                      <span className="text-lg font-bold text-[#E07A5F]">
                        {formatVND(service.basePrice)}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Link
                        to={serviceUrl(service)}
                        className="inline-flex items-center px-3.5 py-2 rounded-full border border-[#3E5C3B] text-[#3E5C3B] hover:bg-[#3E5C3B] hover:text-white text-xs font-semibold transition-colors"
                      >
                        Chi tiết
                      </Link>
                      <Link
                        to={bookingUrl({ service })}
                        className="inline-flex items-center gap-1 px-3.5 py-2 rounded-full bg-[#E07A5F] hover:bg-[#C8644A] text-white text-xs font-semibold transition-colors"
                      >
                        <Calendar className="w-3.5 h-3.5" />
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
