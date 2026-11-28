import { Link } from "react-router-dom";
import { Camera, Clock } from "lucide-react";
import { formatVND } from "../../utils/format";

export default function ServicesSection({ services = [] }) {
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

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {services.slice(0, 3).map((service) => (
            <Link
              key={service.id}
              to={`/dich-vu/${service.id}`}
              className="group bg-[#FAF9F5] text-[#1E231D] rounded-2xl overflow-hidden border border-white/15 hover:-translate-y-0.5 transition-all duration-200 flex flex-col"
            >
              <div className="relative aspect-[4/3] bg-[#F4F1EA] overflow-hidden shrink-0">
                {service.imageUrl ? (
                  <img
                    src={service.imageUrl}
                    alt={service.name}
                    className="absolute inset-0 w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-500"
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
              </div>

              <div className="p-6 flex-1 flex flex-col">
                <h3
                  className="text-xl font-bold text-[#1E231D] mb-2 group-hover:text-[#3E5C3B] transition-colors"
                  style={{ fontFamily: "'Playfair Display', serif" }}
                >
                  {service.name}
                </h3>
                <p className="text-sm text-[#4F564D] line-clamp-2 mb-6 flex-1 leading-relaxed">
                  {service.description}
                </p>
                <div className="pt-4 border-t border-[#DDD8CC] flex items-end justify-between gap-4">
                  <div>
                    <span className="text-[11px] uppercase tracking-wider text-[#4F564D] block">
                      Giá gói cơ bản
                    </span>
                    <span className="text-lg font-bold text-[#E07A5F]">
                      {formatVND(service.basePrice)}
                    </span>
                  </div>
                  <span className="inline-flex items-center px-4 py-2 rounded-full bg-[#3E5C3B] text-white text-xs font-semibold group-hover:bg-[#2F462D] transition-colors">
                    Chi tiết
                  </span>
                </div>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
