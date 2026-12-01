import { Link } from "react-router-dom";
import { Star } from "lucide-react";
import { bookingUrl } from "../../utils/routes";

export default function PhotographerSection({ photographers = [], loading = false }) {
  return (
    <section className="bg-[#FAF9F5] border-y border-[#DDD8CC] py-20 lg:py-24">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-12">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#8B9E7B] mb-2">
              Đội Ngũ Nghệ Sĩ
            </p>
            <h2
              className="text-3xl sm:text-4xl lg:text-[42px] font-bold text-[#1E231D]"
              style={{ fontFamily: "'Playfair Display', serif" }}
            >
              Nhiếp Ảnh Gia Tại Bơ Studio
            </h2>
          </div>
          <Link
            to="/nhiep-anh-gia"
            className="inline-flex items-center px-6 py-3 rounded-full border border-[#3E5C3B] text-[#3E5C3B] text-sm font-semibold hover:bg-[#3E5C3B] hover:text-white active:scale-[0.98] transition-all duration-200 self-start md:self-auto"
          >
            Xem toàn bộ đội ngũ
          </Link>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 animate-pulse">
            {[1, 2, 3].map((i) => (
              <div key={i} className="bg-white rounded-2xl overflow-hidden border border-[#DDD8CC]">
                <div className="aspect-square bg-[#E5E0D5]" />
                <div className="p-6 space-y-3">
                  <div className="h-5 w-1/2 bg-[#E5E0D5] rounded" />
                  <div className="h-4 w-full bg-[#E5E0D5] rounded" />
                  <div className="h-10 w-full bg-[#E5E0D5] rounded-full" />
                </div>
              </div>
            ))}
          </div>
        ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {photographers.slice(0, 3).map((p) => (
            <div
              key={p.id}
              className="group bg-white rounded-2xl overflow-hidden border border-[#DDD8CC] hover:-translate-y-0.5 transition-all duration-200 flex flex-col"
            >
              <div className="relative w-full aspect-square overflow-hidden bg-[#F4F1EA] shrink-0">
                <img
                  src={p.avatarUrl}
                  alt={p.fullName}
                  className="absolute inset-0 w-full h-full object-cover object-top group-hover:scale-[1.03] transition-transform duration-500"
                  loading="lazy"
                />
              </div>

              <div className="p-6 flex-1 flex flex-col">
                <div className="flex items-center justify-between gap-2 mb-3">
                  <h3
                    className="font-bold text-xl text-[#1E231D]"
                    style={{ fontFamily: "'Playfair Display', serif" }}
                  >
                    {p.fullName}
                  </h3>
                  {p.reviewCount > 0 && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#FAF9F5] border border-[#DDD8CC] text-xs font-semibold text-[#1E231D] shrink-0">
                      <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                      <span>{p.avgRating}</span>
                    </span>
                  )}
                </div>
                <p className="text-sm text-[#4F564D] line-clamp-3 mb-6 flex-1 leading-relaxed">
                  {p.bio}
                </p>
                <Link
                  to={bookingUrl({ photographer: p })}
                  className="inline-flex items-center justify-center w-full py-3 rounded-full border border-[#3E5C3B] text-[#3E5C3B] hover:bg-[#3E5C3B] hover:text-white active:scale-[0.98] text-xs font-semibold transition-all duration-200"
                >
                  Đặt lịch với {p.fullName}
                </Link>
              </div>
            </div>
          ))}
        </div>
        )}
      </div>
    </section>
  );
}
