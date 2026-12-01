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
  Palette,
  Maximize2,
  X,
  ChevronLeft,
  ChevronRight,
  Check,
  ArrowLeft,
} from "lucide-react";
import axiosClient from "../../api/axiosClient";
import { formatVND, calculateDeposit } from "../../utils/format";
import { conceptUrl, bookingUrl } from "../../utils/routes";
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
      if (e.key === "ArrowRight") setActiveImageIdx((i) => (i + 1) % gallery.length);
      if (e.key === "ArrowLeft") setActiveImageIdx((i) => (i - 1 + gallery.length) % gallery.length);
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [lightboxOpen, gallery.length]);

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F4F1EA] py-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 animate-pulse space-y-8">
          <div className="h-4 w-64 bg-[#E5E0D5] rounded" />
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
            <div className="lg:col-span-6 space-y-3">
              <div className="aspect-[4/5] rounded-2xl bg-[#E5E0D5]" />
              <div className="grid grid-cols-4 gap-3">
                {[1, 2, 3, 4].map((i) => (
                  <div key={i} className="aspect-square rounded-xl bg-[#E5E0D5]" />
                ))}
              </div>
            </div>
            <div className="lg:col-span-6 space-y-4">
              <div className="h-10 w-3/4 bg-[#E5E0D5] rounded" />
              <div className="h-20 w-full bg-[#E5E0D5] rounded" />
              <div className="h-40 w-full bg-[#E5E0D5] rounded-2xl" />
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (!concept) {
    return (
      <div className="min-h-[60vh] bg-[#F4F1EA] flex flex-col items-center justify-center gap-4 px-4 text-center">
        <p className="text-base text-[#4F564D]">Không tìm thấy concept bạn yêu cầu.</p>
        <Link
          to="/gallery"
          className="px-6 py-2.5 rounded-full bg-[#3E5C3B] text-white text-sm font-semibold"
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
    <div className="min-h-screen bg-[#F4F1EA]">
      {/* Phần đầu trang Editorial Concept Showcase */}
      <section className="bg-[#FAF9F5] border-b border-[#DDD8CC]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 lg:py-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
            {/* Cột trái: Moodboard nhiều góc + Lightbox */}
            <div className="lg:col-span-6 space-y-3">
              <div className="group relative aspect-[4/5] rounded-2xl overflow-hidden bg-[#F4F1EA] border border-[#DDD8CC]">
                <img
                  src={currentImg}
                  alt={concept.name}
                  className="absolute inset-0 w-full h-full object-cover cursor-zoom-in transition-transform duration-500 group-hover:scale-[1.02]"
                  onClick={() => setLightboxOpen(true)}
                />
                <span className="absolute top-4 left-4 px-3 py-1 rounded-full bg-[#1E231D]/80 backdrop-blur-sm text-white text-xs font-semibold">
                  {meta.isOutdoor ? "Ngoại cảnh" : "Tại Studio"}
                </span>
                <button
                  type="button"
                  onClick={() => setLightboxOpen(true)}
                  className="absolute bottom-4 right-4 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#1E231D]/80 hover:bg-[#1E231D] backdrop-blur-sm text-white text-xs font-semibold transition-colors cursor-pointer"
                >
                  <Maximize2 className="w-3.5 h-3.5" />
                  <span>Phóng to ({activeImageIdx + 1}/{gallery.length})</span>
                </button>
              </div>

              {gallery.length > 1 && (
                <div className="grid grid-cols-4 gap-2.5">
                  {gallery.map((imgUrl, idx) => (
                    <button
                      key={`${imgUrl}-${idx}`}
                      type="button"
                      onClick={() => setActiveImageIdx(idx)}
                      className={`relative aspect-square rounded-xl overflow-hidden border-2 transition-all cursor-pointer ${
                        activeImageIdx === idx
                          ? "border-[#3E5C3B] ring-2 ring-[#8B9E7B]/30"
                          : "border-[#DDD8CC] opacity-75 hover:opacity-100"
                      }`}
                    >
                      <img
                        src={imgUrl}
                        alt={`${concept.name} góc mẫu ${idx + 1}`}
                        className="absolute inset-0 w-full h-full object-cover"
                        loading="lazy"
                      />
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Cột phải: Thông số bối cảnh, Bảng màu, Chi phí & CTA */}
            <div className="lg:col-span-6 space-y-6 animate-fade-in-up">
              <div className="space-y-3">
                <Link
                  to={`/dich-vu/${concept.serviceId}/concepts`}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.16em] text-[#3E5C3B] hover:text-[#E07A5F] transition-colors"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Danh sách Concept · {concept.service?.name}</span>
                </Link>

                <h1
                  className="text-3xl sm:text-4xl lg:text-[44px] font-bold text-[#1E231D] leading-[1.12]"
                  style={{ fontFamily: "'Playfair Display', serif" }}
                >
                  {concept.name}
                </h1>

                <p className="text-sm sm:text-base text-[#4F564D] leading-relaxed">
                  {concept.description}
                </p>
              </div>

              {/* Thông số Bối cảnh & Ánh sáng */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="p-4 rounded-2xl bg-white border border-[#DDD8CC] space-y-1">
                  <span className="text-[11px] uppercase tracking-wider text-[#8C9488] inline-flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5 text-[#3E5C3B]" />
                    <span>Địa điểm thực hiện</span>
                  </span>
                  <p className="text-sm font-bold text-[#1E231D]">{concept.location}</p>
                  <p className="text-xs text-[#4F564D]">{meta.locationType}</p>
                </div>

                <div className="p-4 rounded-2xl bg-white border border-[#DDD8CC] space-y-1">
                  <span className="text-[11px] uppercase tracking-wider text-[#8C9488] inline-flex items-center gap-1">
                    <Sun className="w-3.5 h-3.5 text-[#E07A5F]" />
                    <span>Ánh sáng &amp; Khung giờ đẹp</span>
                  </span>
                  <p className="text-sm font-bold text-[#1E231D]">{meta.bestTimeSlot}</p>
                  <p className="text-xs text-[#4F564D]">{meta.lighting}</p>
                </div>
              </div>

              {/* Bảng màu chủ đạo (Color Palette Swatches) */}
              <div className="p-4 sm:p-5 rounded-2xl bg-white border border-[#DDD8CC] space-y-3">
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#3E5C3B]">
                  <Palette className="w-4 h-4" />
                  <span>Bảng Màu Chủ Đạo &amp; Mood Chỉnh Màu</span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {meta.palette.map((swatch) => (
                    <div
                      key={swatch.name}
                      className="flex items-center gap-2.5 p-2 rounded-xl bg-[#FAF9F5] border border-[#DDD8CC]/80"
                    >
                      <span
                        className="w-7 h-7 rounded-lg border border-black/10 shrink-0"
                        style={{ backgroundColor: swatch.hex }}
                      />
                      <div className="min-w-0">
                        <span className="block text-xs font-semibold text-[#1E231D] truncate">{swatch.name}</span>
                        <span className="block text-[10px] font-mono text-[#8C9488]">{swatch.hex}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Bảng tính chi phí minh bạch + tách cọc 30% */}
              <div className="bg-white p-5 sm:p-6 rounded-2xl border border-[#DDD8CC] space-y-3 text-sm">
                <div className="flex items-center justify-between text-xs text-[#4F564D] pb-2 border-b border-[#DDD8CC]/70">
                  <span className="inline-flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-[#3E5C3B]" />
                    <span>Thời lượng gói: <strong className="text-[#1E231D]">{concept.service?.duration}</strong></span>
                  </span>
                  <span className="inline-flex items-center gap-1 text-[#3E5C3B] font-semibold">
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>Kèm gói hậu kỳ tiêu chuẩn</span>
                  </span>
                </div>

                <div className="flex justify-between">
                  <span className="text-[#4F564D]">Giá gói cơ bản ({concept.service?.name}):</span>
                  <span className="font-semibold text-[#1E231D]">{formatVND(basePrice)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#4F564D]">Phụ thu Concept:</span>
                  <span className="font-semibold text-[#E07A5F]">
                    {extraPrice > 0 ? `+${formatVND(extraPrice)}` : "Miễn phí (Đã gồm trong gói)"}
                  </span>
                </div>
                <div className="flex justify-between pt-3 border-t border-[#DDD8CC] text-base">
                  <span className="font-bold text-[#1E231D]">Tổng chi phí dự kiến:</span>
                  <span className="font-bold text-[#E07A5F] text-lg">{formatVND(totalPrice)}</span>
                </div>

                <div className="grid grid-cols-2 gap-3 pt-2">
                  <div className="p-3 rounded-xl bg-[#FAF9F5] border border-[#DDD8CC]">
                    <span className="text-[11px] text-[#8C9488] block">Đặt cọc giữ ca (30%)</span>
                    <span className="text-sm font-bold text-[#3E5C3B]">{formatVND(depositAmount)}</span>
                  </div>
                  <div className="p-3 rounded-xl bg-[#FAF9F5] border border-[#DDD8CC]">
                    <span className="text-[11px] text-[#8C9488] block">Quyết toán sau duyệt (70%)</span>
                    <span className="text-sm font-bold text-[#1E231D]">{formatVND(remainingAmount)}</span>
                  </div>
                </div>
              </div>

              <div className="flex">
                <Link
                  to={bookingUrl({ service: concept.service || concept.serviceSlug, concept })}
                  className="w-full inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-full bg-[#E07A5F] hover:bg-[#C8644A] active:scale-[0.98] text-white font-semibold text-sm shadow-sm transition-all"
                >
                  <Calendar className="w-4 h-4" />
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
          <div className="bg-white rounded-2xl p-6 sm:p-8 border border-[#DDD8CC] space-y-5">
            <div className="flex items-center gap-2.5">
              <span className="w-10 h-10 rounded-xl bg-[#F4F1EA] border border-[#DDD8CC] text-[#3E5C3B] flex items-center justify-center">
                <Shirt className="w-5 h-5" />
              </span>
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-widest text-[#8B9E7B]">
                  Styling Guide
                </p>
                <h2
                  className="text-xl sm:text-2xl font-bold text-[#1E231D]"
                  style={{ fontFamily: "'Playfair Display', serif" }}
                >
                  Gợi Ý Trang Phục &amp; Make-up
                </h2>
              </div>
            </div>
            <ul className="space-y-3">
              {meta.dresscode.map((item) => (
                <li key={item} className="flex items-start gap-3 text-sm text-[#4F564D] leading-relaxed">
                  <span className="w-5 h-5 rounded-full bg-[#3E5C3B]/10 text-[#3E5C3B] flex items-center justify-center shrink-0 mt-0.5">
                    <Check className="w-3.5 h-3.5" />
                  </span>
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="bg-white rounded-2xl p-6 sm:p-8 border border-[#DDD8CC] space-y-5">
            <div className="flex items-center gap-2.5">
              <span className="w-10 h-10 rounded-xl bg-[#F4F1EA] border border-[#DDD8CC] text-[#3E5C3B] flex items-center justify-center">
                <Sparkles className="w-5 h-5" />
              </span>
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-widest text-[#8B9E7B]">
                  Đạo Cụ &amp; Lưu Ý
                </p>
                <h2
                  className="text-xl sm:text-2xl font-bold text-[#1E231D]"
                  style={{ fontFamily: "'Playfair Display', serif" }}
                >
                  Đạo Cụ Có Sẵn &amp; Ghi Chú Bối Cảnh
                </h2>
              </div>
            </div>
            <ul className="space-y-3">
              {meta.props.map((item) => (
                <li key={item} className="flex items-start gap-3 text-sm text-[#4F564D] leading-relaxed">
                  <span className="w-5 h-5 rounded-full bg-[#E07A5F]/15 text-[#E07A5F] flex items-center justify-center shrink-0 mt-0.5">
                    <Check className="w-3.5 h-3.5" />
                  </span>
                  <span>{item}</span>
                </li>
              ))}
            </ul>
            <div className="p-4 rounded-xl bg-[#FAF9F5] border border-[#DDD8CC] flex items-start gap-2.5 text-xs text-[#4F564D]">
              <ShieldCheck className="w-4 h-4 text-[#3E5C3B] shrink-0 mt-0.5" />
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
        <section className="bg-[#FAF9F5] border-t border-b border-[#DDD8CC] py-14 lg:py-20">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#8B9E7B] mb-2">
                  Khám Phá Thêm
                </p>
                <h2
                  className="text-2xl sm:text-3xl font-bold text-[#1E231D]"
                  style={{ fontFamily: "'Playfair Display', serif" }}
                >
                  Các Concept Khác Cùng Gói {concept.service?.name}
                </h2>
              </div>
              <Link
                to="/gallery"
                className="inline-flex items-center px-5 py-2.5 rounded-full border border-[#3E5C3B] text-[#3E5C3B] hover:bg-[#3E5C3B] hover:text-white text-xs sm:text-sm font-semibold self-start sm:self-auto transition-colors"
              >
                Xem toàn bộ thư viện
              </Link>
            </div>

            <div
              className={`grid grid-cols-1 gap-6 ${
                relatedConcepts.length === 1
                  ? "max-w-md"
                  : relatedConcepts.length === 2
                  ? "sm:grid-cols-2"
                  : "sm:grid-cols-2 lg:grid-cols-3"
              }`}
            >
              {relatedConcepts.map((rel) => (
                <Link
                  key={rel.id}
                  to={conceptUrl(rel, concept.serviceSlug)}
                  className="group bg-white rounded-2xl overflow-hidden border border-[#DDD8CC] hover:-translate-y-0.5 transition-all duration-200 flex flex-col"
                >
                  <div className="relative aspect-[4/3] bg-[#F4F1EA] overflow-hidden">
                    <img
                      src={rel.imageUrl}
                      alt={rel.name}
                      className="absolute inset-0 w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-500"
                      loading="lazy"
                    />
                  </div>
                  <div className="p-5 flex-1 flex flex-col">
                    <h3
                      className="text-lg font-bold text-[#1E231D] group-hover:text-[#3E5C3B] transition-colors"
                      style={{ fontFamily: "'Playfair Display', serif" }}
                    >
                      {rel.name}
                    </h3>
                    <p className="text-xs text-[#3E5C3B] mt-1 inline-flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 text-[#8B9E7B]" />
                      <span>{rel.location}</span>
                    </p>
                    <p className="text-xs sm:text-sm text-[#4F564D] mt-2 line-clamp-2 flex-1">
                      {rel.description}
                    </p>
                    <div className="pt-3 mt-4 border-t border-[#DDD8CC] flex items-center justify-between text-xs font-semibold">
                      <span className="text-[#E07A5F]">
                        {rel.extraPrice > 0 ? `+${formatVND(rel.extraPrice)}` : "Miễn phí"}
                      </span>
                      <span className="text-[#3E5C3B] group-hover:underline">Xem concept →</span>
                    </div>
                  </div>
                </Link>
              ))}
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
            className="fixed inset-0 z-[100] bg-[#1E231D]/92 backdrop-blur-sm flex items-center justify-center p-4"
            onClick={() => setLightboxOpen(false)}
          >
            <button
              type="button"
              onClick={() => setLightboxOpen(false)}
              className="absolute top-5 right-5 w-11 h-11 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center cursor-pointer"
              aria-label="Đóng xem ảnh lớn"
            >
              <X className="w-5 h-5" />
            </button>

            {gallery.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setActiveImageIdx((i) => (i - 1 + gallery.length) % gallery.length);
                  }}
                  className="absolute left-4 sm:left-8 w-11 h-11 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center cursor-pointer"
                  aria-label="Ảnh trước"
                >
                  <ChevronLeft className="w-5 h-5" />
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setActiveImageIdx((i) => (i + 1) % gallery.length);
                  }}
                  className="absolute right-4 sm:right-8 w-11 h-11 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center cursor-pointer"
                  aria-label="Ảnh tiếp theo"
                >
                  <ChevronRight className="w-5 h-5" />
                </button>
              </>
            )}

            <div className="max-w-4xl max-h-[86vh] flex flex-col items-center gap-3" onClick={(e) => e.stopPropagation()}>
              <img
                src={currentImg}
                alt={concept.name}
                className="max-h-[78vh] w-auto rounded-2xl object-contain shadow-2xl"
              />
              <p className="text-xs text-[#FAF9F5]/85">
                {concept.name} · Ảnh {activeImageIdx + 1} / {gallery.length}
              </p>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
