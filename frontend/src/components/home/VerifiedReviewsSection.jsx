import { Star, BadgeCheck, Quote } from "lucide-react";

export default function VerifiedReviewsSection({ reviews = [], loading = false }) {
  const avgScore =
    reviews.length > 0
      ? (reviews.reduce((sum, r) => sum + Number(r.serviceRating || 5), 0) / reviews.length).toFixed(1)
      : "5.0";

  return (
    <section
      aria-labelledby="reviews-heading"
      className="bg-studio-cream border-y border-studio-border py-20 lg:py-26"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-12">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-studio-dark mb-2.5">
              Phản Hồi Xác Thực
            </p>
            <h2
              id="reviews-heading"
              className="font-serif text-3xl sm:text-4xl lg:text-[42px] font-bold text-studio-text leading-tight"
            >
              Khách Hàng Nói Gì Sau Buổi Chụp
            </h2>
          </div>

          <div
            className="inline-flex items-center gap-3.5 px-5 py-3.5 rounded-2xl bg-studio-surface border border-studio-border self-start md:self-auto shadow-2xs"
            aria-label={`Điểm trung bình ${avgScore} trên 5 sao`}
          >
            <div className="flex items-center gap-0.5" aria-hidden="true">
              {[1, 2, 3, 4, 5].map((n) => (
                <Star key={n} className="w-4 h-4 fill-amber-500 text-amber-500" />
              ))}
            </div>
            <div className="text-xs sm:text-sm">
              <span className="font-bold text-studio-text">{avgScore} / 5.0</span>
              <span className="text-studio-muted ml-1.5">
                ({reviews.length > 0 ? `${reviews.length} đánh giá xác thực` : "100% từ đơn hoàn thành"})
              </span>
            </div>
          </div>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6" aria-busy="true">
            {[1, 2, 3, 4].map((i) => (
              <div
                key={i}
                className="bg-studio-surface rounded-2xl p-6 border border-studio-border animate-pulse space-y-4"
              >
                <div className="h-4 w-1/2 bg-studio-cream rounded" />
                <div className="h-20 bg-studio-cream-soft rounded" />
                <div className="h-4 w-2/3 bg-studio-cream rounded" />
              </div>
            ))}
          </div>
        ) : reviews.length === 0 ? (
          <div className="bg-studio-surface rounded-2xl p-10 border border-studio-border text-center text-sm sm:text-base text-studio-muted">
            Mọi đánh giá trên hệ thống đều được xác thực tự động từ khách hàng đã hoàn tất buổi chụp tại Bơ Studio.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {reviews.slice(0, 4).map((rev) => {
              const rating = Number(rev.serviceRating || 5);
              return (
                <article
                  key={rev.id}
                  className="bg-studio-surface rounded-2xl p-6 border border-studio-border flex flex-col justify-between gap-5 hover:border-studio-primary hover:-translate-y-0.5 hover:shadow-sm transition-all duration-200"
                >
                  <div className="space-y-4">
                    <div className="flex items-center justify-between gap-2">
                      <div
                        className="flex items-center gap-0.5"
                        aria-label={`Đánh giá ${rating} trên 5 sao`}
                      >
                        {[1, 2, 3, 4, 5].map((n) => (
                          <Star
                            key={n}
                            aria-hidden="true"
                            className={`w-4 h-4 ${
                              n <= rating
                                ? "fill-amber-500 text-amber-500"
                                : "text-studio-border"
                            }`}
                          />
                        ))}
                      </div>
                      <Quote className="w-5 h-5 text-studio-primary" aria-hidden="true" />
                    </div>

                    {rev.comment && (
                      <blockquote className="text-sm text-studio-muted leading-relaxed">
                        “{rev.comment}”
                      </blockquote>
                    )}
                  </div>

                  <div className="pt-4 border-t border-studio-border/80 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-bold text-sm text-studio-text truncate">
                        {rev.customerName}
                      </p>
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-studio-cream-soft text-xs font-semibold text-studio-dark shrink-0">
                        <BadgeCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        <span>Đã chụp</span>
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2 text-xs text-studio-muted">
                      <span className="truncate">{rev.serviceName || "Gói chụp Bơ Studio"}</span>
                      <span className="shrink-0">Thợ: {rev.photographerName}</span>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
