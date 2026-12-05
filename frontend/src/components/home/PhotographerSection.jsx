import { Link } from "react-router-dom";
import { Star, ArrowUpRight, Calendar } from "lucide-react";
import { bookingUrl } from "../../utils/routes";

export default function PhotographerSection({ photographers = [], loading = false }) {
  return (
    <section
      aria-labelledby="photographers-heading"
      className="bg-studio-bg py-20 lg:py-26"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-5 mb-12">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-studio-dark mb-2.5">
              Đội Ngũ Nghệ Sĩ
            </p>
            <h2
              id="photographers-heading"
              className="font-serif text-3xl sm:text-4xl lg:text-[42px] font-bold text-studio-text leading-tight"
            >
              Nhiếp Ảnh Gia Tại Bơ Studio
            </h2>
          </div>
          <Link
            to="/nhiep-anh-gia"
            className="inline-flex items-center justify-center gap-2 min-h-[44px] px-6 py-3 rounded-full border border-studio-dark text-studio-dark text-sm font-semibold hover:bg-studio-dark hover:text-white active:scale-[0.98] transition-all duration-200 self-start md:self-auto cursor-pointer"
          >
            <span>Xem toàn bộ đội ngũ</span>
            <ArrowUpRight className="w-4 h-4 shrink-0" aria-hidden="true" />
          </Link>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 animate-pulse" aria-busy="true">
            {[1, 2, 3].map((i) => (
              <div
                key={i}
                className="bg-studio-surface rounded-2xl overflow-hidden border border-studio-border"
              >
                <div className="aspect-square bg-studio-cream" />
                <div className="p-6 space-y-3.5">
                  <div className="h-6 w-1/2 bg-studio-cream rounded" />
                  <div className="h-4 w-full bg-studio-cream-soft rounded" />
                  <div className="h-4 w-4/5 bg-studio-cream-soft rounded" />
                  <div className="h-11 w-full bg-studio-cream rounded-full mt-2" />
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {photographers.slice(0, 3).map((p) => (
              <article
                key={p.id}
                className="group bg-studio-surface rounded-2xl overflow-hidden border border-studio-border hover:border-studio-primary hover:-translate-y-1 hover:shadow-md transition-all duration-200 flex flex-col"
              >
                <div className="relative w-full aspect-square overflow-hidden bg-studio-cream-soft shrink-0">
                  <img
                    src={p.avatarUrl}
                    alt={`Nhiếp ảnh gia ${p.fullName}`}
                    decoding="async"
                    className="absolute inset-0 w-full h-full object-cover object-top group-hover:scale-[1.03] transition-transform duration-500 ease-out"
                    loading="lazy"
                  />
                </div>

                <div className="p-6 flex-1 flex flex-col">
                  <div className="flex items-center justify-between gap-3 mb-3">
                    <h3 className="font-serif font-bold text-xl text-studio-text leading-snug">
                      {p.fullName}
                    </h3>
                    {p.reviewCount > 0 && (
                      <span
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-studio-cream-soft border border-studio-border text-xs font-semibold text-studio-text shrink-0"
                        aria-label={`Đánh giá ${p.avgRating} trên 5 sao`}
                      >
                        <Star className="w-3.5 h-3.5 fill-amber-500 text-amber-500" aria-hidden="true" />
                        <span>{p.avgRating}</span>
                      </span>
                    )}
                  </div>
                  <p className="text-sm text-studio-muted line-clamp-3 mb-6 flex-1 leading-relaxed">
                    {p.bio}
                  </p>
                  <Link
                    to={bookingUrl({ photographer: p })}
                    className="inline-flex items-center justify-center gap-2 w-full min-h-[44px] py-3 px-4 rounded-full border border-studio-dark text-studio-dark hover:bg-studio-dark hover:text-white active:scale-[0.98] text-sm font-semibold transition-all duration-200 cursor-pointer"
                  >
                    <Calendar className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>Đặt lịch với {p.fullName}</span>
                  </Link>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
