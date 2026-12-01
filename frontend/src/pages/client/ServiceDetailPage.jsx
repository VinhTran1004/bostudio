import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Link, useParams } from "react-router-dom";
import {
  Camera,
  Clock,
  Calendar,
  MapPin,
  Star,
  BadgeCheck,
  Sparkles,
  ShieldCheck,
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
  const [openFaqIdx, setOpenFaqIdx] = useState(0);

  useEffect(() => {
    setLoading(true);
    setActiveImageIdx(0);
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
          <div className="h-4 w-48 bg-[#E5E0D5] rounded" />
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
            <div className="lg:col-span-6 space-y-3">
              <div className="aspect-[4/3] rounded-2xl bg-[#E5E0D5]" />
              <div className="grid grid-cols-4 gap-3">
                {[1, 2, 3, 4].map((i) => (
                  <div key={i} className="aspect-square rounded-xl bg-[#E5E0D5]" />
                ))}
              </div>
            </div>
            <div className="lg:col-span-6 space-y-4">
              <div className="h-10 w-3/4 bg-[#E5E0D5] rounded" />
              <div className="h-20 w-full bg-[#E5E0D5] rounded" />
              <div className="grid grid-cols-2 gap-3">
                {[1, 2, 3, 4].map((i) => (
                  <div key={i} className="h-20 rounded-2xl bg-[#E5E0D5]" />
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
      <div className="min-h-[60vh] bg-[#F4F1EA] flex flex-col items-center justify-center gap-4 px-4 text-center">
        <p className="text-base text-[#4F564D]">Không tìm thấy gói dịch vụ bạn yêu cầu.</p>
        <Link
          to="/dich-vu"
          className="px-6 py-2.5 rounded-full bg-[#3E5C3B] text-white text-sm font-semibold"
        >
          Quay lại danh sách dịch vụ
        </Link>
      </div>
    );
  }

  const depositAmount = calculateDeposit(Number(service.basePrice || 0));
  const currentImg = gallery[activeImageIdx] || service.imageUrl;

  return (
    <div className="min-h-screen bg-[#F4F1EA]">
      {/* Phần đầu trang Editorial: Gallery nhiều góc + Thông số quyền lợi thực tế */}
      <section className="bg-[#FAF9F5] border-b border-[#DDD8CC]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 lg:py-16">
          <div className="mb-6">
            <Link
              to="/dich-vu"
              className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.16em] text-[#3E5C3B] hover:text-[#E07A5F] transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Quay lại danh sách dịch vụ</span>
            </Link>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
            {/* Cột trái: 1 ảnh đại diện chính kéo cao cân đối bằng khít cột nội dung */}
            <div className="lg:col-span-6 flex">
              <div className="group relative w-full aspect-[4/3] lg:aspect-auto lg:h-full lg:min-h-[460px] rounded-2xl overflow-hidden bg-[#F4F1EA] border border-[#DDD8CC]">
                {service.imageUrl ? (
                  <img
                    src={service.imageUrl}
                    alt={service.name}
                    className="absolute inset-0 w-full h-full object-cover object-top cursor-zoom-in transition-transform duration-500 group-hover:scale-[1.02]"
                    onClick={() => setLightboxOpen(true)}
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-[#8B9E7B]/50">
                    <Camera className="w-14 h-14" />
                  </div>
                )}
              </div>
            </div>

            {/* Cột phải: Thông tin, Quyền lợi & Nút đặt lịch */}
            <div className="lg:col-span-6 space-y-6 animate-fade-in-up">
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold uppercase tracking-[0.2em] text-[#3E5C3B]">
                    {meta.audience}
                  </span>
                  {service.reviewCount > 0 && (
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white border border-[#DDD8CC] text-xs font-semibold text-[#1E231D]">
                      <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                      <span>{service.avgRating} / 5</span>
                      <span className="text-[#8C9488] font-normal">({service.reviewCount} đánh giá)</span>
                    </span>
                  )}
                </div>

                <h1
                  className="text-3xl sm:text-4xl lg:text-[44px] font-bold text-[#1E231D] leading-[1.12]"
                  style={{ fontFamily: "'Playfair Display', serif" }}
                >
                  {service.name}
                </h1>
                <p className="text-sm sm:text-base text-[#4F564D] leading-relaxed">
                  {service.description}
                </p>

                <div className="flex flex-wrap gap-2 pt-1">
                  <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#F4F1EA] border border-[#DDD8CC] text-xs font-medium text-[#1E231D]">
                    <Users className="w-3.5 h-3.5 text-[#3E5C3B]" />
                    <span>{meta.maxPeople}</span>
                  </span>
                  <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#F4F1EA] border border-[#DDD8CC] text-xs font-medium text-[#1E231D]">
                    <Shirt className="w-3.5 h-3.5 text-[#3E5C3B]" />
                    <span>{meta.outfits}</span>
                  </span>
                  <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#F4F1EA] border border-[#DDD8CC] text-xs font-medium text-[#1E231D]">
                    <Clock className="w-3.5 h-3.5 text-[#3E5C3B]" />
                    <span>{meta.deliveryTime}</span>
                  </span>
                </div>
              </div>

              {/* Bảng thông số 4 ô minh bạch */}
              <div className="grid grid-cols-2 gap-3">
                <div className="p-4 rounded-2xl bg-white border border-[#DDD8CC]">
                  <span className="text-[11px] uppercase tracking-wider text-[#8C9488] block">
                    Giá gói cơ bản
                  </span>
                  <span className="text-xl font-bold text-[#E07A5F] mt-1 block">
                    {formatVND(service.basePrice)}
                  </span>
                </div>

                <div className="p-4 rounded-2xl bg-white border border-[#DDD8CC]">
                  <span className="text-[11px] uppercase tracking-wider text-[#8C9488] block">
                    Thời lượng chụp
                  </span>
                  <span className="text-base font-bold text-[#1E231D] mt-1 inline-flex items-center gap-1.5">
                    <Clock className="w-4 h-4 text-[#3E5C3B]" />
                    <span>{service.duration}</span>
                  </span>
                </div>

                <div className="p-4 rounded-2xl bg-white border border-[#DDD8CC]">
                  <span className="text-[11px] uppercase tracking-wider text-[#8C9488] block">
                    Chỉnh sửa miễn phí
                  </span>
                  <span className="text-base font-bold text-[#3E5C3B] mt-1 inline-flex items-center gap-1.5">
                    <Sparkles className="w-4 h-4" />
                    <span>{service.includedRetouchCount ?? 10} ảnh hậu kỳ</span>
                  </span>
                </div>

                <div className="p-4 rounded-2xl bg-white border border-[#DDD8CC]">
                  <span className="text-[11px] uppercase tracking-wider text-[#8C9488] block">
                    Chỉnh sửa vượt gói
                  </span>
                  <span className="text-base font-bold text-[#1E231D] mt-1 block">
                    +{formatVND(service.extraRetouchPrice ?? 50000)}/ảnh
                  </span>
                </div>
              </div>

              <div className="pt-1">
                <Link
                  to={bookingUrl({ service })}
                  className="w-full inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-full bg-[#E07A5F] hover:bg-[#C8644A] active:scale-[0.98] text-white font-semibold text-sm whitespace-nowrap shadow-sm transition-all"
                >
                  <Calendar className="w-4 h-4 shrink-0" />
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
          <div className="bg-white rounded-3xl p-6 sm:p-8 lg:p-10 border border-[#DDD8CC] flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="space-y-2.5 max-w-2xl">
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#8B9E7B]">
                Bước Tiếp Theo · Chọn Bối Cảnh
              </p>
              <h2
                className="text-2xl sm:text-3xl font-bold text-[#1E231D]"
                style={{ fontFamily: "'Playfair Display', serif" }}
              >
                Khám Phá {service.concepts.length} Concept Thuộc Gói {service.name}
              </h2>
              <p className="text-sm text-[#4F564D] leading-relaxed">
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
                    className="w-14 h-14 rounded-2xl object-cover border-2 border-white shadow-sm"
                    loading="lazy"
                  />
                ))}
              </div>
              <Link
                to={serviceConceptsUrl(service)}
                className="inline-flex items-center justify-center px-6 py-3.5 rounded-full bg-[#3E5C3B] hover:bg-[#2F462D] active:scale-[0.98] text-white text-sm font-semibold whitespace-nowrap shadow-sm transition-all"
              >
                Xem danh sách Concept →
              </Link>
            </div>
          </div>
        </section>
      )}

      {/* Quyền lợi bao gồm, Lưu ý phụ phí & Lộ trình buổi chụp */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 lg:py-20 space-y-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8">
          {/* Cột trái: Quyền lợi bao gồm */}
          <div className="lg:col-span-7 bg-white rounded-2xl p-6 sm:p-8 border border-[#DDD8CC] space-y-5">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#8B9E7B] mb-1">
                Chi Tiết Quyền Lợi
              </p>
              <h2
                className="text-2xl font-bold text-[#1E231D]"
                style={{ fontFamily: "'Playfair Display', serif" }}
              >
                Đã Bao Gồm Trong Gói Chụp
              </h2>
            </div>

            <ul className="space-y-3">
              {meta.included.map((item) => (
                <li key={item} className="flex items-start gap-3 text-sm text-[#1E231D] leading-relaxed">
                  <span className="w-5 h-5 rounded-full bg-[#3E5C3B]/10 text-[#3E5C3B] flex items-center justify-center shrink-0 mt-0.5">
                    <Check className="w-3.5 h-3.5" />
                  </span>
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* Cột phải: Chưa bao gồm & Lưu ý chuẩn bị */}
          <div className="lg:col-span-5 space-y-6">
            <div className="bg-[#FAF9F5] rounded-2xl p-6 border border-[#DDD8CC] space-y-4">
              <div className="flex items-center gap-2 text-sm font-bold text-[#1E231D]">
                <Info className="w-4 h-4 text-[#E07A5F]" />
                <span>Chưa bao gồm / Tùy chọn thêm</span>
              </div>
              <ul className="space-y-2.5">
                {meta.excluded.map((item) => (
                  <li key={item} className="flex items-start gap-2.5 text-xs sm:text-sm text-[#4F564D] leading-relaxed">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#E07A5F] shrink-0 mt-2" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="bg-white rounded-2xl p-6 border border-[#DDD8CC] space-y-4">
              <div className="flex items-center gap-2 text-sm font-bold text-[#3E5C3B]">
                <Lightbulb className="w-4 h-4 text-[#8B9E7B]" />
                <span>Gợi ý chuẩn bị trước buổi chụp</span>
              </div>
              <ul className="space-y-2.5">
                {meta.prepTips.map((tip) => (
                  <li key={tip} className="flex items-start gap-2.5 text-xs sm:text-sm text-[#4F564D] leading-relaxed">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#8B9E7B] shrink-0 mt-2" />
                    <span>{tip}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>

        {/* Lộ trình buổi chụp 4 chặng */}
        <div className="bg-[#3E5C3B] text-white rounded-2xl p-6 sm:p-8 lg:p-10">
          <div className="mb-8">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#B8CABA] mb-1.5">
              Lộ Trình Trải Nghiệm
            </p>
            <h2
              className="text-2xl sm:text-3xl font-bold text-white"
              style={{ fontFamily: "'Playfair Display', serif" }}
            >
              Diễn Biến Từ Lúc Tới Studio Đến Khi Nhận Ảnh
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {SESSION_TIMELINE.map((st, idx) => (
              <div key={st.title} className="p-5 rounded-2xl bg-white/10 border border-white/15 space-y-2">
                <span className="text-[11px] font-mono font-semibold uppercase tracking-wider text-[#B8CABA] block">
                  0{idx + 1} · {st.time}
                </span>
                <h3 className="font-bold text-base text-white">{st.title}</h3>
                <p className="text-xs sm:text-sm text-[#FAF9F5]/85 leading-relaxed">{st.desc}</p>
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
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#8B9E7B]">
                Giải Đáp Nhanh
              </p>
              <h2
                className="text-2xl sm:text-3xl font-bold text-[#1E231D] leading-snug"
                style={{ fontFamily: "'Playfair Display', serif" }}
              >
                Câu Hỏi Thường Gặp Về Gói {service.name}
              </h2>
              <p className="text-sm text-[#4F564D] leading-relaxed">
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
                        ? "bg-white border-[#8B9E7B] shadow-sm"
                        : "bg-white/80 border-[#DDD8CC] hover:border-[#8B9E7B]/70"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setOpenFaqIdx(isOpen ? -1 : idx)}
                      className="w-full px-6 py-4 sm:py-5 flex items-center justify-between gap-4 text-left cursor-pointer"
                      aria-expanded={isOpen}
                    >
                      <span className="font-semibold text-sm sm:text-base text-[#1E231D] leading-snug">
                        {faq.q}
                      </span>
                      <span
                        className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 transition-all ${
                          isOpen ? "bg-[#3E5C3B] text-white rotate-180" : "bg-[#F4F1EA] text-[#3E5C3B]"
                        }`}
                      >
                        <ChevronDown className="w-4 h-4" />
                      </span>
                    </button>
                    {isOpen && (
                      <div className="px-6 pb-5 pt-4 text-sm text-[#4F564D] leading-relaxed border-t border-[#DDD8CC]/60">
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
      <section className="bg-[#FAF9F5] border-t border-b border-[#DDD8CC] py-14 lg:py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#8B9E7B] mb-2">
                Phản Hồi Xác Thực
              </p>
              <h2
                className="text-2xl sm:text-3xl lg:text-4xl font-bold text-[#1E231D]"
                style={{ fontFamily: "'Playfair Display', serif" }}
              >
                Đánh Giá Từ Khách Hàng Đã Chụp
              </h2>
            </div>
            {service.reviewCount > 0 && (
              <div className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-white border border-[#DDD8CC] text-sm font-bold text-[#1E231D]">
                <Star className="w-4 h-4 fill-amber-400 text-amber-400" />
                <span>{service.avgRating} / 5.0</span>
                <span className="text-xs font-normal text-[#8C9488]">({service.reviewCount} lượt)</span>
              </div>
            )}
          </div>

          {reviews.length === 0 ? (
            <div className="bg-white rounded-2xl p-8 border border-[#DDD8CC] text-center text-sm text-[#4F564D]">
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
                <div
                  key={rev.id}
                  className="bg-white rounded-2xl p-6 border border-[#DDD8CC] flex flex-col gap-3"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="font-bold text-sm text-[#1E231D]">{rev.customerName}</p>
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 mt-0.5">
                        <BadgeCheck className="w-3.5 h-3.5" />
                        <span>Đã xác thực đơn chụp</span>
                      </span>
                    </div>
                    <div className="flex items-center gap-0.5 shrink-0">
                      {[1, 2, 3, 4, 5].map((n) => (
                        <Star
                          key={n}
                          className={`w-3.5 h-3.5 ${
                            n <= rev.serviceRating ? "fill-amber-400 text-amber-400" : "text-neutral-300"
                          }`}
                        />
                      ))}
                    </div>
                  </div>
                  {rev.comment && (
                    <p className="text-sm text-[#4F564D] leading-relaxed flex-1">“{rev.comment}”</p>
                  )}
                  <div className="pt-3 border-t border-[#DDD8CC]/70 flex items-center justify-between text-[11px] text-[#8C9488]">
                    <span>
                      Thợ chụp: <strong className="text-[#3E5C3B]">{rev.photographerName}</strong> ({rev.photographerRating}/5)
                    </span>
                    <span>{new Date(rev.createdAt).toLocaleDateString("vi-VN")}</span>
                  </div>
                </div>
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
        service.imageUrl &&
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

            <div className="max-w-4xl max-h-[86vh] flex flex-col items-center gap-3" onClick={(e) => e.stopPropagation()}>
              <img
                src={service.imageUrl}
                alt={service.name}
                className="max-h-[78vh] w-auto rounded-2xl object-contain shadow-2xl"
              />
              <p className="text-xs text-[#FAF9F5]/85">{service.name}</p>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
