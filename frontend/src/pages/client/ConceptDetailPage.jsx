import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Link, useParams } from "react-router-dom";
import {
  MapPin,
  Calendar,
  Clock,
  Sun,
  Shirt,
  Sparkles,
  ShieldCheck,
  Maximize2,
  X,
  ChevronLeft,
  ChevronRight,
  Check,
  ArrowLeft,
  ArrowRight,
  Layers,
} from "lucide-react";
import axiosClient from "../../api/axiosClient";
import { formatVND, calculateDeposit } from "../../utils/format";
import { conceptUrl, bookingUrl, serviceConceptsUrl } from "../../utils/routes";
import { getConceptRichMeta } from "../../data/studioShowcase";
import ConsultationSection from "../../components/common/ConsultationSection";

export default function ConceptDetailPage() {
  const { conceptId } = useParams();
  const [concept, setConcept] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeImageIdx, setActiveImageIdx] = useState(0);
  const [lightboxOpen, setLightboxOpen] = useState(false);

  useEffect(() => {
    setLoading(true);
    setActiveImageIdx(0);
    axiosClient
      .get(`/api/concepts/${conceptId}`)
      .then((res) => setConcept(res.data?.data || null))
      .catch(() => setConcept(null))
      .finally(() => setLoading(false));
  }, [conceptId]);

  const meta = getConceptRichMeta(concept);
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
      <div className="min-h-screen bg-studio-bg py-12" aria-busy="true" aria-label="Đang tải chi tiết concept">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 animate-pulse space-y-8">
          <div className="h-4 w-64 bg-studio-cream rounded" />
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
            <div className="lg:col-span-6 space-y-3">
              <div className="aspect-[4/5] rounded-3xl bg-studio-cream" />
              <div className="grid grid-cols-4 gap-3">
                {[1, 2, 3, 4].map((i) => (
                  <div key={i} className="aspect-square rounded-xl bg-studio-cream-soft" />
                ))}
              </div>
            </div>
            <div className="lg:col-span-6 space-y-4">
              <div className="h-10 w-3/4 bg-studio-cream rounded" />
              <div className="h-20 w-full bg-studio-cream-soft rounded" />
              <div className="h-40 w-full bg-studio-cream-soft rounded-2xl" />
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (!concept) {
    return (
      <div className="min-h-[60vh] bg-studio-bg flex flex-col items-center justify-center gap-4 px-4 text-center">
        <div className="w-14 h-14 rounded-2xl bg-studio-cream text-studio-dark flex items-center justify-center">
          <Layers className="w-7 h-7" aria-hidden="true" />
        </div>
        <p className="text-base text-studio-muted">Không tìm thấy concept bạn yêu cầu.</p>
        <Link
          to="/gallery"
          className="inline-flex items-center justify-center min-h-[44px] px-6 py-2.5 rounded-full bg-studio-dark hover:bg-studio-primary-hover text-white text-sm font-semibold transition-colors"
        >
          Quay lại Thư viện Concept
        </Link>
      </div>
    );
  }

  const basePrice = Number(concept.service?.basePrice || 0);
  const extraPrice = Number(concept.extraPrice || 0);
  const totalPrice = basePrice + extraPrice;
  const depositAmount = calculateDeposit(totalPrice);
  const remainingAmount = Math.max(0, totalPrice - depositAmount);
  const currentImg = gallery[activeImageIdx] || concept.imageUrl;
  const relatedConcepts = concept.relatedConcepts || [];

  return (
    <div className="min-h-screen bg-studio-bg text-studio-text">
      {/* Phần đầu trang Editorial Concept Showcase */}
      <section className="bg-studio-cream border-b border-studio-border">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 lg:py-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
            {/* Cột trái: Moodboard nhiều góc + Lightbox */}
            <div className="lg:col-span-6 space-y-3">
              <div className="group relative aspect-[4/5] rounded-3xl overflow-hidden bg-studio-cream-soft border border-studio-border shadow-xs">
                <img
                  src={currentImg}
                  alt={concept.name}
                  className="absolute inset-0 w-full h-full object-cover cursor-zoom-in transition-transform duration-500 group-hover:scale-[1.02]"
                  onClick={() => setLightboxOpen(true)}
                />
                <span className="absolute top-4 left-4 px-3.5 py-1.5 rounded-full bg-studio-text/85 backdrop-blur-sm text-white text-xs font-semibold">
                  {meta.isOutdoor ? "Ngoại cảnh" : "Tại Studio"}
                </span>
                <button
                  type="button"
                  onClick={() => setLightboxOpen(true)}
                  aria-label={`Phóng to ảnh ${activeImageIdx + 1} trên ${gallery.length}`}
                  className="absolute bottom-4 right-4 inline-flex items-center gap-1.5 min-h-[44px] px-4 py-2 rounded-full bg-studio-text/85 hover:bg-studio-text backdrop-blur-sm text-white text-xs font-semibold transition-colors cursor-pointer tabular-nums"
                >
                  <Maximize2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>
                    Phóng to ({activeImageIdx + 1}/{gallery.length})
                  </span>
                </button>
              </div>

              {gallery.length > 1 && (
                <div className="grid grid-cols-4 gap-2.5" role="group" aria-label="Chọn góc ảnh mẫu của concept">
                  {gallery.map((imgUrl, idx) => {
                    const isSelected = activeImageIdx === idx;
                    return (
                      <button
                        key={`${imgUrl}-${idx}`}
                        type="button"
                        onClick={() => setActiveImageIdx(idx)}
                        aria-pressed={isSelected}
                        aria-label={`Xem góc mẫu ${idx + 1}`}
                        className={`relative aspect-square rounded-2xl overflow-hidden border-2 transition-all cursor-pointer ${
                          isSelected
                            ? "border-studio-dark ring-2 ring-studio-primary/40"
                            : "border-studio-border opacity-80 hover:opacity-100"
                        }`}
                      >
                        <img
                          src={imgUrl}
                          alt={`${concept.name} góc mẫu ${idx + 1}`}
                          className="absolute inset-0 w-full h-full object-cover"
                          loading="lazy"
                        />
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Cột phải: Thông số bối cảnh, Bảng màu, Chi phí & CTA */}
            <div className="lg:col-span-6 space-y-6 animate-fade-in-up">
              <div className="space-y-3">
                <Link
                  to={serviceConceptsUrl(concept.service || { id: concept.serviceId, slug: concept.serviceSlug })}
                  className="inline-flex items-center gap-1.5 min-h-[44px] text-xs font-semibold uppercase tracking-[0.16em] text-studio-dark hover:text-studio-accent-dark transition-colors"
                >
                  <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Danh sách Concept · {concept.service?.name}</span>
                </Link>

                <h1 className="font-serif text-3xl sm:text-4xl lg:text-[44px] font-bold text-studio-text leading-[1.12]">
                  {concept.name}
                </h1>

                <p className="text-sm sm:text-base text-studio-muted leading-relaxed">
                  {concept.description}
                </p>
              </div>

              {/* Thông số Bối cảnh & Ánh sáng */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="p-4 rounded-2xl bg-studio-surface border border-studio-border space-y-1">
                  <span className="text-xs uppercase tracking-wider text-studio-muted inline-flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-studio-dark" aria-hidden="true" />
                    <span>Địa điểm thực hiện</span>
                  </span>
                  <p className="text-sm font-bold text-studio-text">{concept.location}</p>
                  <p className="text-xs text-studio-muted">{meta.locationType}</p>
                </div>

                <div className="p-4 rounded-2xl bg-studio-surface border border-studio-border space-y-1">
                  <span className="text-xs uppercase tracking-wider text-studio-muted inline-flex items-center gap-1.5">
                    <Sun className="w-3.5 h-3.5 text-studio-accent-dark" aria-hidden="true" />
                    <span>Ánh sáng &amp; Khung giờ đẹp</span>
                  </span>
                  <p className="text-sm font-bold text-studio-text">{meta.bestTimeSlot}</p>
                  <p className="text-xs text-studio-muted">{meta.lighting}</p>
                </div>
              </div>

              {/* Bảng tính chi phí minh bạch + tách cọc 30% */}
              <div className="bg-studio-surface p-5 sm:p-6 rounded-2xl border border-studio-border space-y-3 text-sm">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-studio-muted pb-2.5 border-b border-studio-border/80">
                  <span className="inline-flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-studio-dark" aria-hidden="true" />
                    <span>
                      Thời lượng gói: <strong className="text-studio-text">{concept.service?.duration}</strong>
                    </span>
                  </span>
                  <span className="inline-flex items-center gap-1 text-studio-dark font-semibold">
                    <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Kèm gói hậu kỳ tiêu chuẩn</span>
                  </span>
                </div>

                <div className="flex justify-between gap-2">
                  <span className="text-studio-muted">Giá gói cơ bản ({concept.service?.name}):</span>
                  <span className="font-semibold text-studio-text tabular-nums">{formatVND(basePrice)}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-studio-muted">Phụ thu Concept:</span>
                  <span className="font-semibold text-studio-accent-dark tabular-nums">
                    {extraPrice > 0 ? `+${formatVND(extraPrice)}` : "Miễn phí (Đã gồm trong gói)"}
                  </span>
                </div>
                <div className="flex justify-between gap-2 pt-3 border-t border-studio-border text-base">
                  <span className="font-bold text-studio-text">Tổng chi phí dự kiến:</span>
                  <span className="font-bold text-studio-accent-dark text-lg tabular-nums">{formatVND(totalPrice)}</span>
                </div>

                <div className="grid grid-cols-2 gap-3 pt-2">
                  <div className="p-3 rounded-xl bg-studio-cream-soft border border-studio-border">
                    <span className="text-xs text-studio-muted block">Đặt cọc giữ ca (30%)</span>
                    <span className="text-sm font-bold text-studio-dark tabular-nums">{formatVND(depositAmount)}</span>
                  </div>
                  <div className="p-3 rounded-xl bg-studio-cream-soft border border-studio-border">
                    <span className="text-xs text-studio-muted block">Quyết toán sau duyệt (70%)</span>
                    <span className="text-sm font-bold text-studio-text tabular-nums">{formatVND(remainingAmount)}</span>
                  </div>
                </div>
              </div>

              <div className="flex">
                <Link
                  to={bookingUrl({ service: concept.service || concept.serviceSlug, concept })}
                  className="w-full inline-flex items-center justify-center gap-2 min-h-[48px] px-7 py-3.5 rounded-full bg-studio-accent-dark hover:bg-studio-accent active:scale-[0.98] text-white font-semibold text-sm shadow-xs transition-all"
                >
                  <Calendar className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Đặt lịch với Concept này</span>
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Gợi ý Trang phục, Make-up & Đạo cụ có sẵn */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 lg:py-20">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 lg:gap-8">
          <div className="bg-studio-surface rounded-3xl p-6 sm:p-8 border border-studio-border space-y-5">
            <div className="flex items-center gap-3">
              <span className="w-11 h-11 rounded-xl bg-studio-cream border border-studio-border text-studio-dark flex items-center justify-center shrink-0">
                <Shirt className="w-5 h-5" aria-hidden="true" />
              </span>
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-studio-dark">
                  Styling Guide
                </p>
                <h2 className="font-serif text-xl sm:text-2xl font-bold text-studio-text">
                  Gợi Ý Trang Phục &amp; Make-up
                </h2>
              </div>
            </div>
            <ul className="space-y-3">
              {meta.dresscode.map((item) => (
                <li key={item} className="flex items-start gap-3 text-sm text-studio-muted leading-relaxed">
                  <span className="w-5 h-5 rounded-full bg-studio-cream text-studio-dark flex items-center justify-center shrink-0 mt-0.5">
                    <Check className="w-3.5 h-3.5" aria-hidden="true" />
                  </span>
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="bg-studio-surface rounded-3xl p-6 sm:p-8 border border-studio-border space-y-5">
            <div className="flex items-center gap-3">
              <span className="w-11 h-11 rounded-xl bg-studio-cream border border-studio-border text-studio-dark flex items-center justify-center shrink-0">
                <Sparkles className="w-5 h-5" aria-hidden="true" />
              </span>
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-studio-dark">
                  Đạo Cụ &amp; Lưu Ý
                </p>
                <h2 className="font-serif text-xl sm:text-2xl font-bold text-studio-text">
                  Đạo Cụ Có Sẵn &amp; Ghi Chú Bối Cảnh
                </h2>
              </div>
            </div>
            <ul className="space-y-3">
              {meta.props.map((item) => (
                <li key={item} className="flex items-start gap-3 text-sm text-studio-muted leading-relaxed">
                  <span className="w-5 h-5 rounded-full bg-studio-cream text-studio-accent-dark flex items-center justify-center shrink-0 mt-0.5">
                    <Check className="w-3.5 h-3.5" aria-hidden="true" />
                  </span>
                  <span>{item}</span>
                </li>
              ))}
            </ul>
            <div className="p-4 rounded-2xl bg-studio-cream-soft border border-studio-border flex items-start gap-2.5 text-xs text-studio-muted">
              <ShieldCheck className="w-4 h-4 text-studio-dark shrink-0 mt-0.5" aria-hidden="true" />
              <span>
                {meta.isOutdoor
                  ? "Concept ngoại cảnh được hệ thống tự động trừ thời gian đệm di chuyển giữa các ca chụp để đảm bảo chất lượng ánh sáng tốt nhất."
                  : "Concept thực hiện trong phòng chụp độc lập có điều hòa, gương trang điểm và phòng thay đồ riêng biệt."}
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Các Concept khác cùng gói (dùng trực tiếp relatedConcepts từ API) */}
      {relatedConcepts.length > 0 && (
        <section className="bg-studio-cream-soft border-t border-b border-studio-border py-14 lg:py-20">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.22em] text-studio-dark mb-2">
                  Khám Phá Thêm
                </p>
                <h2 className="font-serif text-2xl sm:text-3xl font-bold text-studio-text">
                  Các Concept Khác Cùng Gói {concept.service?.name}
                </h2>
              </div>
              <Link
                to="/gallery"
                className="inline-flex items-center justify-center min-h-[44px] px-5 py-2.5 rounded-full border border-studio-dark text-studio-dark hover:bg-studio-dark hover:text-white text-xs sm:text-sm font-semibold self-start sm:self-auto transition-colors"
              >
                Xem toàn bộ thư viện
              </Link>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 lg:gap-7">
              {relatedConcepts.map((rel) => {
                const relMeta = getConceptRichMeta(rel);

                return (
                  <article
                    key={rel.id}
                    className="group bg-studio-surface rounded-3xl overflow-hidden border border-studio-border shadow-xs hover:shadow-lg hover:border-studio-primary hover:-translate-y-1 transition-all duration-300 flex flex-col"
                  >
                    <Link
                      to={conceptUrl(rel, concept.serviceSlug)}
                      className="relative aspect-[4/3] bg-studio-cream-soft overflow-hidden shrink-0 block"
                      aria-label={`Xem chi tiết concept ${rel.name}`}
                    >
                      <img
                        src={rel.imageUrl}
                        alt={rel.name}
                        className="absolute inset-0 w-full h-full object-cover object-top group-hover:scale-[1.04] transition-transform duration-500 ease-out"
                        loading="lazy"
                      />
                      <span className="absolute top-3.5 right-3.5 inline-flex items-center px-3 py-1 rounded-full bg-studio-cream/95 backdrop-blur-sm border border-studio-border text-xs font-semibold text-studio-dark">
                        {relMeta.isOutdoor ? "Ngoại cảnh" : "Studio"}
                      </span>
                    </Link>

                    <div className="p-5 flex-1 flex flex-col">
                      <h3 className="font-serif text-xl font-bold text-studio-text leading-snug">
                        <Link
                          to={conceptUrl(rel, concept.serviceSlug)}
                          className="hover:text-studio-dark transition-colors focus-visible:outline-none focus-visible:underline"
                        >
                          {rel.name}
                        </Link>
                      </h3>

                      <p className="text-xs text-studio-muted mt-1.5 inline-flex items-center gap-1.5">
                        <MapPin className="w-3.5 h-3.5 text-studio-primary shrink-0" aria-hidden="true" />
                        <span className="truncate">{rel.location}</span>
                      </p>

                      <p className="text-sm text-studio-muted line-clamp-2 mt-2.5 mb-5 flex-1 leading-relaxed">
                        {rel.description}
                      </p>

                      <div className="pt-4 border-t border-studio-border flex items-center justify-between gap-2">
                        <span className="text-base font-bold text-studio-accent-dark whitespace-nowrap tabular-nums">
                          {rel.extraPrice > 0 ? `+${formatVND(rel.extraPrice)}` : "Miễn phí"}
                        </span>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <Link
                            to={conceptUrl(rel, concept.serviceSlug)}
                            className="inline-flex items-center justify-center min-h-[40px] px-3 py-2 rounded-full border border-studio-dark text-studio-dark hover:bg-studio-cream text-xs font-semibold whitespace-nowrap transition-colors"
                          >
                            Chi tiết
                          </Link>
                          <Link
                            to={bookingUrl({ service: concept.service, concept: rel })}
                            className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3.5 py-2 rounded-full bg-studio-dark hover:bg-studio-primary-hover text-white text-xs font-semibold whitespace-nowrap transition-colors"
                          >
                            <Calendar className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                            <span>Đặt ngay</span>
                          </Link>
                        </div>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {/* Form đăng ký tư vấn tự chọn sẵn đúng gói & concept đang xem */}
      <ConsultationSection
        initialServiceId={concept.serviceId}
        initialConceptName={concept.name}
        sourcePage={`Chi tiết Concept: ${concept.name}`}
        title={`Nhận Tư Vấn Riêng Cho Concept "${concept.name}"`}
        subtitle="Cần hỏi thêm về trang phục, phụ kiện, khung giờ nắng đẹp hoặc tùy biến ý tưởng cho concept này? Gửi thông tin để nhân viên hỗ trợ ngay."
      />

      {/* Lightbox xem ảnh lớn */}
      {lightboxOpen &&
        currentImg &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`Xem ảnh lớn ${concept.name}`}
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
                src={currentImg}
                alt={concept.name}
                className="max-h-[78vh] w-auto rounded-2xl object-contain shadow-2xl"
              />
              <p className="text-xs text-studio-cream tabular-nums">
                {concept.name} · Ảnh {activeImageIdx + 1} / {gallery.length}
              </p>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
