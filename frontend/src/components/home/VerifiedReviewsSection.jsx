import { Star, BadgeCheck, Quote } from "lucide-react";

export default function VerifiedReviewsSection({ reviews = [], loading = false }) {
  const avgScore =
    reviews.length > 0
      ? (reviews.reduce((sum, r) => sum + Number(r.serviceRating || 5), 0) / reviews.length).toFixed(1)
      : "5.0";

  return (
    <section className="bg-[#F4F1EA] py-20 lg:py-24">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-12">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#8B9E7B] mb-2">
              Phản Hồi Xác Thực
            </p>
            <h2
              className="text-3xl sm:text-4xl lg:text-[42px] font-bold text-[#1E231D]"
              style={{ fontFamily: "'Playfair Display', serif" }}
            >
              Khách Hàng Nói Gì Sau Buổi Chụp
            </h2>
          </div>

          <div className="inline-flex items-center gap-3 px-5 py-3 rounded-2xl bg-white border border-[#DDD8CC] self-start md:self-auto">
            <div className="flex items-center gap-0.5">
              {[1, 2, 3, 4, 5].map((n) => (
                <Star key={n} className="w-4 h-4 fill-amber-400 text-amber-400" />
              ))}
            </div>
            <div className="text-xs">
              <span className="font-bold text-[#1E231D] text-sm">{avgScore} / 5.0</span>
              <span className="text-[#8C9488] ml-1.5">
                ({reviews.length > 0 ? `${reviews.length} đánh giá xác thực` : "100% từ đơn hoàn thành"})
              </span>
            </div>
          </div>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {[1, 2, 3, 4].map((i) => (
              <div
                key={i}
                className="bg-white rounded-2xl p-6 border border-[#DDD8CC] animate-pulse space-y-4"
              >
                <div className="h-4 w-1/2 bg-[#F4F1EA] rounded" />
                <div className="h-16 bg-[#F4F1EA] rounded" />
                <div className="h-3 w-2/3 bg-[#F4F1EA] rounded" />
              </div>
            ))}
          </div>
        ) : reviews.length === 0 ? (
          <div className="bg-white rounded-2xl p-10 border border-[#DDD8CC] text-center text-sm text-[#4F564D]">
            Mọi đánh giá trên hệ thống đều được xác thực tự động từ khách hàng đã hoàn tất buổi chụp tại Bơ Studio.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {reviews.slice(0, 4).map((rev) => (
              <article
                key={rev.id}
                className="bg-white rounded-2xl p-6 border border-[#DDD8CC] flex flex-col justify-between gap-4 hover:-translate-y-0.5 transition-all duration-200"
              >
                <div className="space-y-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-0.5">
                      {[1, 2, 3, 4, 5].map((n) => (
                        <Star
                          key={n}
                          className={`w-3.5 h-3.5 ${
                            n <= Number(rev.serviceRating || 5)
                              ? "fill-amber-400 text-amber-400"
                              : "text-neutral-300"
                          }`}
                        />
                      ))}
                    </div>
                    <Quote className="w-4 h-4 text-[#8B9E7B]/60" />
                  </div>

                  {rev.comment && (
                    <p className="text-sm text-[#4F564D] leading-relaxed">
                      “{rev.comment}”
                    </p>
                  )}
                </div>

                <div className="pt-4 border-t border-[#DDD8CC]/80 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-bold text-sm text-[#1E231D] truncate">{rev.customerName}</p>
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#3E5C3B] shrink-0">
                      <BadgeCheck className="w-3.5 h-3.5" />
                      <span>Đã chụp</span>
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2 text-[11px] text-[#8C9488]">
                    <span className="truncate">{rev.serviceName || "Gói chụp Bơ Studio"}</span>
                    <span className="shrink-0">Thợ: {rev.photographerName}</span>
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
