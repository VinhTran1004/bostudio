import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Link, useParams } from "react-router-dom";
import {
  Camera,
  Clock,
  Calendar,
  Star,
  BadgeCheck,
  Sparkles,
  Check,
  Info,
  Users,
  Shirt,
  Maximize2,
  X,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Lightbulb,
  ArrowLeft,
  ArrowRight,
} from "lucide-react";
import axiosClient from "../../api/axiosClient";
import { formatVND, calculateDeposit } from "../../utils/format";
import { serviceConceptsUrl, bookingUrl } from "../../utils/routes";
import { getServiceRichMeta, SESSION_TIMELINE } from "../../data/studioShowcase";
import ConsultationSection from "../../components/common/ConsultationSection";

export default function ServiceDetailPage() {
  const { id } = useParams();
  const [service, setService] = useState(null);
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeImageIdx, setActiveImageIdx] = useState(0);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [openFaqIdx, setOpenFaqIdx] = useState(-1);

  useEffect(() => {
    setLoading(true);
    setActiveImageIdx(0);
    setOpenFaqIdx(-1);
    axiosClient
      .get(`/api/services/${id}`)
      .then(async (svcRes) => {
        const svc = svcRes.data?.data || null;
        setService(svc);
        if (svc?.id) {
          const revRes = await axiosClient.get("/api/reviews", { params: { serviceId: svc.id } });
          setReviews(revRes.data?.data || []);
        } else {
          setReviews([]);
        }
      })
      .catch(() => {
        setService(null);
        setReviews([]);
      })
      .finally(() => setLoading(false));
  }, [id]);

  const meta = getServiceRichMeta(service);
  const gallery = meta.gallery;

  useEffect(() => {
    if (!lightboxOpen) return undefined;
    const onKeyDown = (e) => {
      if (e.key === "Escape") setLightboxOpen(false);
      if (e.key === "ArrowRight" && gallery.length > 0) setActiveImageIdx((i) => (i + 1) % gallery.length);
      if (e.key === "ArrowLeft" && gallery.length > 0) setActiveImageIdx((i) => (i - 1 + gallery.length) % gallery.length);
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [lightboxOpen, gallery.length]);

  if (loading) {
    return (
      <div className="min-h-screen bg-studio-bg py-12" aria-busy="true" aria-label="Đang tải chi tiết gói dịch vụ">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 animate-pulse space-y-8">
          <div className="h-4 w-48 bg-studio-cream rounded" />
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
            <div className="lg:col-span-6 space-y-3">
              <div className="aspect-[4/3] rounded-3xl bg-studio-cream" />
              <div className="grid grid-cols-4 gap-3">
                {[1, 2, 3, 4].map((i) => (
                  <div key={i} className="aspect-square rounded-xl bg-studio-cream-soft" />
                ))}
              </div>
            </div>
            <div className="lg:col-span-6 space-y-4">
              <div className="h-10 w-3/4 bg-studio-cream rounded" />
              <div className="h-20 w-full bg-studio-cream-soft rounded" />
              <div className="grid grid-cols-2 gap-3">
                {[1, 2, 3, 4].map((i) => (
                  <div key={i} className="h-20 rounded-2xl bg-studio-cream-soft" />
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (!service) {
    return (
      <div className="min-h-[60vh] bg-studio-bg flex flex-col items-center justify-center gap-4 px-4 text-center">
        <div className="w-14 h-14 rounded-2xl bg-studio-cream text-studio-dark flex items-center justify-center">
          <Camera className="w-7 h-7" aria-hidden="true" />
        </div>
        <p className="text-base text-studio-muted">Không tìm thấy gói dịch vụ bạn yêu cầu.</p>
        <Link
          to="/dich-vu"
          className="inline-flex items-center justify-center min-h-[44px] px-6 py-2.5 rounded-full bg-studio-dark hover:bg-studio-primary-hover text-white text-sm font-semibold transition-colors"
        >
          Quay lại danh sách dịch vụ
        </Link>
      </div>
    );
  }

  const depositAmount = calculateDeposit(Number(service.basePrice || 0));
  const currentImg = gallery[activeImageIdx] || service.imageUrl;

  return (
    <div className="min-h-screen bg-studio-bg text-studio-text">
      {/* Phần đầu trang Editorial: Ảnh đại diện + Thông số quyền lợi thực tế */}
      <section className="bg-studio-cream border-b border-studio-border">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 lg:py-16">
          <div className="mb-6">
            <Link
              to="/dich-vu"
              className="inline-flex items-center gap-1.5 min-h-[44px] text-xs font-semibold uppercase tracking-[0.16em] text-studio-dark hover:text-studio-accent-dark transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Quay lại danh sách dịch vụ</span>
            </Link>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
            {/* Cột trái: Ảnh đại diện chính */}
            <div className="lg:col-span-6 flex">
              <div className="group relative w-full aspect-[4/3] lg:aspect-auto lg:h-full lg:min-h-[460px] rounded-3xl overflow-hidden bg-studio-cream-soft border border-studio-border shadow-xs">
                {service.imageUrl ? (
                  <>
                    <img
                      src={service.imageUrl}
                      alt={service.name}
                      className="absolute inset-0 w-full h-full object-cover object-top cursor-zoom-in transition-transform duration-500 group-hover:scale-[1.02]"
                      onClick={() => setLightboxOpen(true)}
                    />
                    <button
                      type="button"
                      onClick={() => setLightboxOpen(true)}
                      aria-label={`Phóng to ảnh ${service.name}`}
                      className="absolute bottom-4 right-4 inline-flex items-center gap-1.5 min-h-[44px] px-4 py-2 rounded-full bg-studio-text/85 hover:bg-studio-text backdrop-blur-sm text-white text-xs font-semibold transition-colors cursor-pointer"
                    >
                      <Maximize2 className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Xem ảnh lớn</span>
                    </button>
                  </>
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-studio-primary/60">
                    <Camera className="w-14 h-14" aria-hidden="true" />
                  </div>
                )}
              </div>
            </div>

            {/* Cột phải: Thông tin, Quyền lợi & Nút đặt lịch */}
            <div className="lg:col-span-6 space-y-6 animate-fade-in-up">
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold uppercase tracking-[0.22em] text-studio-dark">
                    {meta.audience}
                  </span>
                  {service.reviewCount > 0 && (
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-studio-surface border border-studio-border text-xs font-semibold text-studio-text tabular-nums">
                      <Star className="w-3.5 h-3.5 fill-amber-500 text-amber-500" aria-hidden="true" />
                      <span>{service.avgRating} / 5</span>
                      <span className="text-studio-muted font-normal">({service.reviewCount} đánh giá)</span>
                    </span>
                  )}
                </div>

                <h1 className="font-serif text-3xl sm:text-4xl lg:text-[44px] font-bold text-studio-text leading-[1.12]">
                  {service.name}
                </h1>
                <p className="text-sm sm:text-base text-studio-muted leading-relaxed">
                  {service.description}
                </p>

                <div className="flex flex-wrap gap-2 pt-1">
                  <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-studio-surface border border-studio-border text-xs font-medium text-studio-text">
                    <Users className="w-3.5 h-3.5 text-studio-dark" aria-hidden="true" />
                    <span>{meta.maxPeople}</span>
                  </span>
                  <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-studio-surface border border-studio-border text-xs font-medium text-studio-text">
                    <Shirt className="w-3.5 h-3.5 text-studio-dark" aria-hidden="true" />
                    <span>{meta.outfits}</span>
                  </span>
                  <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-studio-surface border border-studio-border text-xs font-medium text-studio-text">
                    <Clock className="w-3.5 h-3.5 text-studio-dark" aria-hidden="true" />
                    <span>{meta.deliveryTime}</span>
                  </span>
                </div>
              </div>

              {/* Bảng thông số 4 ô minh bạch */}
              <div className="grid grid-cols-2 gap-3">
                <div className="p-4 rounded-2xl bg-studio-surface border border-studio-border">
                  <span className="text-xs uppercase tracking-wider text-studio-muted block">
                    Giá gói cơ bản
                  </span>
                  <span className="text-xl font-bold text-studio-accent-dark mt-1 block tabular-nums">
                    {formatVND(service.basePrice)}
                  </span>
                  <span className="text-xs text-studio-muted block mt-0.5 tabular-nums">
                    Cọc 30%: {formatVND(depositAmount)}
                  </span>
                </div>

                <div className="p-4 rounded-2xl bg-studio-surface border border-studio-border">
                  <span className="text-xs uppercase tracking-wider text-studio-muted block">
                    Thời lượng chụp
                  </span>
                  <span className="text-base font-bold text-studio-text mt-1 inline-flex items-center gap-1.5">
                    <Clock className="w-4 h-4 text-studio-dark" aria-hidden="true" />
                    <span>{service.duration}</span>
                  </span>
                </div>

                <div className="p-4 rounded-2xl bg-studio-surface border border-studio-border">
                  <span className="text-xs uppercase tracking-wider text-studio-muted block">
                    Chỉnh sửa miễn phí
                  </span>
                  <span className="text-base font-bold text-studio-dark mt-1 inline-flex items-center gap-1.5">
                    <Sparkles className="w-4 h-4" aria-hidden="true" />
                    <span>{service.includedRetouchCount ?? 10} ảnh hậu kỳ</span>
                  </span>
                </div>

                <div className="p-4 rounded-2xl bg-studio-surface border border-studio-border">
                  <span className="text-xs uppercase tracking-wider text-studio-muted block">
                    Chỉnh sửa vượt gói
                  </span>
                  <span className="text-base font-bold text-studio-text mt-1 block tabular-nums">
                    +{formatVND(service.extraRetouchPrice ?? 50000)}/ảnh
                  </span>
                </div>
              </div>

              <div className="pt-1">
                <Link
                  to={bookingUrl({ service })}
                  className="w-full inline-flex items-center justify-center gap-2 min-h-[48px] px-7 py-3.5 rounded-full bg-studio-accent-dark hover:bg-studio-accent active:scale-[0.98] text-white font-semibold text-sm whitespace-nowrap shadow-xs transition-all"
                >
                  <Calendar className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Đặt lịch gói này</span>
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Thẻ chuyển tầng sang trang Danh sách Concept riêng của gói */}
      {service.concepts?.length > 0 && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-12 lg:pt-16">
          <div className="bg-studio-surface rounded-3xl p-6 sm:p-8 lg:p-10 border border-studio-border shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="space-y-2.5 max-w-2xl">
              <p className="text-xs font-semibold uppercase tracking-[0.22em] text-studio-dark">
                Bước Tiếp Theo · Chọn Bối Cảnh
              </p>
              <h2 className="font-serif text-2xl sm:text-3xl font-bold text-studio-text">
                Khám Phá {service.concepts.length} Concept Thuộc Gói {service.name}
              </h2>
              <p className="text-sm text-studio-muted leading-relaxed">
                Xem đầy đủ danh sách concept đi kèm gói này, lọc theo không gian Studio hoặc Ngoại cảnh và mở xem bộ ảnh mẫu riêng của từng concept.
              </p>
            </div>

            <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4 shrink-0">
              <div className="flex -space-x-3">
                {service.concepts.slice(0, 4).map((c) => (
                  <img
                    key={c.id}
                    src={c.imageUrl}
                    alt={c.name}
                    className="w-14 h-14 rounded-2xl object-cover border-2 border-studio-surface shadow-xs"
                    loading="lazy"
                  />
                ))}
              </div>
              <Link
                to={serviceConceptsUrl(service)}
                className="inline-flex items-center justify-center gap-2 min-h-[48px] px-6 py-3 rounded-full bg-studio-dark hover:bg-studio-primary-hover active:scale-[0.98] text-white text-sm font-semibold whitespace-nowrap shadow-xs transition-all"
              >
                <span>Xem danh sách Concept</span>
                <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </section>
      )}

      {/* Quyền lợi bao gồm, Lưu ý phụ phí & Lộ trình buổi chụp */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 lg:py-20 space-y-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8">
          {/* Cột trái: Quyền lợi bao gồm */}
          <div className="lg:col-span-7 bg-studio-surface rounded-3xl p-6 sm:p-8 border border-studio-border space-y-5">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.22em] text-studio-dark mb-1">
                Chi Tiết Quyền Lợi
              </p>
              <h2 className="font-serif text-2xl font-bold text-studio-text">
                Đã Bao Gồm Trong Gói Chụp
              </h2>
            </div>

            <ul className="space-y-3">
              {meta.included.map((item) => (
                <li key={item} className="flex items-start gap-3 text-sm text-studio-text leading-relaxed">
                  <span className="w-5 h-5 rounded-full bg-studio-cream text-studio-dark flex items-center justify-center shrink-0 mt-0.5">
                    <Check className="w-3.5 h-3.5" aria-hidden="true" />
                  </span>
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* Cột phải: Chưa bao gồm & Lưu ý chuẩn bị */}
          <div className="lg:col-span-5 space-y-6">
            <div className="bg-studio-cream-soft rounded-3xl p-6 border border-studio-border space-y-4">
              <div className="flex items-center gap-2 text-sm font-bold text-studio-text">
                <Info className="w-4 h-4 text-studio-accent-dark" aria-hidden="true" />
                <span>Chưa bao gồm / Tùy chọn thêm</span>
              </div>
              <ul className="space-y-2.5">
                {meta.excluded.map((item) => (
                  <li key={item} className="flex items-start gap-2.5 text-xs sm:text-sm text-studio-muted leading-relaxed">
                    <span className="w-1.5 h-1.5 rounded-full bg-studio-accent-dark shrink-0 mt-2" aria-hidden="true" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="bg-studio-surface rounded-3xl p-6 border border-studio-border space-y-4">
              <div className="flex items-center gap-2 text-sm font-bold text-studio-dark">
                <Lightbulb className="w-4 h-4 text-studio-dark" aria-hidden="true" />
                <span>Gợi ý chuẩn bị trước buổi chụp</span>
              </div>
              <ul className="space-y-2.5">
                {meta.prepTips.map((tip) => (
                  <li key={tip} className="flex items-start gap-2.5 text-xs sm:text-sm text-studio-muted leading-relaxed">
                    <span className="w-1.5 h-1.5 rounded-full bg-studio-primary shrink-0 mt-2" aria-hidden="true" />
                    <span>{tip}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>

        {/* Lộ trình buổi chụp 4 chặng */}
        <div className="bg-studio-dark text-white rounded-3xl p-6 sm:p-8 lg:p-10">
          <div className="mb-8">
            <p className="text-xs font-semibold uppercase tracking-[0.22em] text-studio-primary-light mb-1.5">
              Lộ Trình Trải Nghiệm
            </p>
            <h2 className="font-serif text-2xl sm:text-3xl font-bold text-white">
              Diễn Biến Từ Lúc Tới Studio Đến Khi Nhận Ảnh
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {SESSION_TIMELINE.map((st, idx) => (
              <div key={st.title} className="p-5 rounded-2xl bg-white/10 border border-white/15 space-y-2">
                <span className="text-xs font-mono font-semibold uppercase tracking-wider text-studio-primary-light block">
                  0{idx + 1} · {st.time}
                </span>
                <h3 className="font-bold text-base text-white">{st.title}</h3>
                <p className="text-xs sm:text-sm text-studio-cream/90 leading-relaxed">{st.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Câu hỏi thường gặp riêng cho gói chụp này */}
      {meta.faqs?.length > 0 && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-14 lg:pb-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
            <div className="lg:col-span-4 space-y-3">
              <p className="text-xs font-semibold uppercase tracking-[0.22em] text-studio-dark">
                Giải Đáp Nhanh
              </p>
              <h2 className="font-serif text-2xl sm:text-3xl font-bold text-studio-text leading-snug">
                Câu Hỏi Thường Gặp Về Gói {service.name}
              </h2>
              <p className="text-sm text-studio-muted leading-relaxed">
                Những thắc mắc phổ biến nhất của khách hàng trước khi đặt lịch gói chụp này tại Bơ Studio.
              </p>
            </div>

            <div className="lg:col-span-8 space-y-3">
              {meta.faqs.map((faq, idx) => {
                const isOpen = openFaqIdx === idx;
                return (
                  <div
                    key={faq.q}
                    className={`rounded-2xl border transition-colors ${
                      isOpen
                        ? "bg-studio-surface border-studio-primary shadow-xs"
                        : "bg-studio-surface/90 border-studio-border hover:border-studio-primary"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setOpenFaqIdx(isOpen ? -1 : idx)}
                      className="w-full min-h-[56px] px-6 py-4 sm:py-5 flex items-center justify-between gap-4 text-left cursor-pointer"
                      aria-expanded={isOpen}
                    >
                      <span className="font-semibold text-sm sm:text-base text-studio-text leading-snug">
                        {faq.q}
                      </span>
                      <span
                        className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 transition-all duration-200 ${
                          isOpen ? "bg-studio-dark text-white rotate-180" : "bg-studio-cream text-studio-dark"
                        }`}
                        aria-hidden="true"
                      >
                        <ChevronDown className="w-4 h-4" />
                      </span>
                    </button>
                    {isOpen && (
                      <div className="px-6 pb-5 pt-4 text-sm text-studio-muted leading-relaxed border-t border-studio-border/70">
                        {faq.a}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {/* Đánh giá xác thực */}
      <section className="bg-studio-cream-soft border-t border-b border-studio-border py-14 lg:py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.22em] text-studio-dark mb-2">
                Phản Hồi Xác Thực
              </p>
              <h2 className="font-serif text-2xl sm:text-3xl lg:text-4xl font-bold text-studio-text">
                Đánh Giá Từ Khách Hàng Đã Chụp
              </h2>
            </div>
            {service.reviewCount > 0 && (
              <div className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-studio-surface border border-studio-border text-sm font-bold text-studio-text tabular-nums">
                <Star className="w-4 h-4 fill-amber-500 text-amber-500" aria-hidden="true" />
                <span>{service.avgRating} / 5.0</span>
                <span className="text-xs font-normal text-studio-muted">({service.reviewCount} lượt)</span>
              </div>
            )}
          </div>

          {reviews.length === 0 ? (
            <div className="bg-studio-surface rounded-2xl p-8 border border-studio-border text-center text-sm text-studio-muted">
              Chưa có đánh giá nào cho gói dịch vụ này. Khách hàng sau khi hoàn tất buổi chụp có thể gửi đánh giá xác thực ngay trong mục Lịch chụp của tôi.
            </div>
          ) : (
            <div
              className={`grid grid-cols-1 gap-6 ${
                reviews.length === 1
                  ? "max-w-2xl"
                  : reviews.length === 2
                  ? "md:grid-cols-2"
                  : "md:grid-cols-2 lg:grid-cols-3"
              }`}
            >
              {reviews.map((rev) => (
                <article
                  key={rev.id}
                  className="bg-studio-surface rounded-2xl p-6 border border-studio-border flex flex-col gap-3 shadow-xs"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="font-bold text-sm text-studio-text">{rev.customerName}</p>
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-studio-dark mt-0.5">
                        <BadgeCheck className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Đã xác thực đơn chụp</span>
                      </span>
                    </div>
                    <div
                      className="flex items-center gap-0.5 shrink-0"
                      aria-label={`Đánh giá ${rev.serviceRating} trên 5 sao`}
                    >
                      {[1, 2, 3, 4, 5].map((n) => (
                        <Star
                          key={n}
                          className={`w-3.5 h-3.5 ${
                            n <= rev.serviceRating ? "fill-amber-500 text-amber-500" : "text-studio-border"
                          }`}
                          aria-hidden="true"
                        />
                      ))}
                    </div>
                  </div>
                  {rev.comment && (
                    <p className="text-sm text-studio-muted leading-relaxed flex-1">“{rev.comment}”</p>
                  )}
                  <div className="pt-3 border-t border-studio-border/80 flex items-center justify-between text-xs text-studio-muted">
                    <span>
                      Thợ chụp: <strong className="text-studio-dark">{rev.photographerName}</strong> ({rev.photographerRating}/5)
                    </span>
                    <span className="tabular-nums">{new Date(rev.createdAt).toLocaleDateString("vi-VN")}</span>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Form đăng ký tư vấn tự điền sẵn gói hiện tại */}
      <ConsultationSection
        initialServiceId={service.id}
        sourcePage={`Chi tiết gói: ${service.name}`}
        title={`Cần Tư Vấn Thêm Về Gói ${service.name}?`}
        subtitle="Để lại thông tin liên hệ để nhân viên tư vấn chi tiết về concept phù hợp, trang phục, make-up và lịch trống cho gói chụp này."
      />

      {/* Lightbox xem ảnh lớn */}
      {lightboxOpen &&
        (currentImg || service.imageUrl) &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`Xem ảnh lớn ${service.name}`}
            className="fixed inset-0 z-[100] bg-studio-text/92 backdrop-blur-sm flex items-center justify-center p-4"
            onClick={() => setLightboxOpen(false)}
          >
            <button
              type="button"
              onClick={() => setLightboxOpen(false)}
              className="absolute top-5 right-5 w-11 h-11 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center cursor-pointer transition-colors"
              aria-label="Đóng xem ảnh lớn"
            >
              <X className="w-5 h-5" aria-hidden="true" />
            </button>

            {gallery.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setActiveImageIdx((i) => (i - 1 + gallery.length) % gallery.length);
                  }}
                  className="absolute left-4 sm:left-8 w-11 h-11 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center cursor-pointer transition-colors"
                  aria-label="Ảnh trước"
                >
                  <ChevronLeft className="w-5 h-5" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setActiveImageIdx((i) => (i + 1) % gallery.length);
                  }}
                  className="absolute right-4 sm:right-8 w-11 h-11 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center cursor-pointer transition-colors"
                  aria-label="Ảnh tiếp theo"
                >
                  <ChevronRight className="w-5 h-5" aria-hidden="true" />
                </button>
              </>
            )}

            <div className="max-w-4xl max-h-[86vh] flex flex-col items-center gap-3" onClick={(e) => e.stopPropagation()}>
              <img
                src={currentImg || service.imageUrl}
                alt={service.name}
                className="max-h-[78vh] w-auto rounded-2xl object-contain shadow-2xl"
              />
              <p className="text-xs text-studio-cream">{service.name}</p>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
