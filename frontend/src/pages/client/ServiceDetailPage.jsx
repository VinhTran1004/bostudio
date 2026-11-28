import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Camera, Clock, Calendar, MapPin, Star, BadgeCheck, Sparkles, ShieldCheck } from "lucide-react";
import axiosClient from "../../api/axiosClient";
import { formatVND, calculateDeposit } from "../../utils/format";

export default function ServiceDetailPage() {
  const { id } = useParams();
  const [service, setService] = useState(null);
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      axiosClient.get(`/api/services/${id}`),
      axiosClient.get("/api/reviews", { params: { serviceId: id } }),
    ])
      .then(([svcRes, revRes]) => {
        setService(svcRes.data?.data || null);
        setReviews(revRes.data?.data || []);
      })
      .catch(() => setService(null))
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) {
    return (
      <div className="min-h-[60vh] bg-[#F4F1EA] flex items-center justify-center text-sm text-[#8C9488]">
        Đang tải chi tiết gói dịch vụ...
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

  return (
    <div className="min-h-screen bg-[#F4F1EA]">
      {/* Phần đầu trang Editorial: Khung ảnh lớn + Thông số quyền lợi thực tế */}
      <section className="bg-[#FAF9F5] border-b border-[#DDD8CC]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 lg:py-16">
          <nav className="flex items-center gap-2 text-xs font-medium text-[#8C9488] mb-8">
            <Link to="/dich-vu" className="hover:text-[#3E5C3B] transition-colors">
              Dịch vụ chụp ảnh
            </Link>
            <span>/</span>
            <span className="text-[#1E231D] font-semibold truncate">{service.name}</span>
          </nav>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
            {/* Cột trái: Ảnh đại diện gói */}
            <div className="lg:col-span-6 relative aspect-[4/3] rounded-2xl overflow-hidden bg-[#F4F1EA] border border-[#DDD8CC]">
              {service.imageUrl ? (
                <img
                  src={service.imageUrl}
                  alt={service.name}
                  className="absolute inset-0 w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-[#8B9E7B]/50">
                  <Camera className="w-14 h-14" />
                </div>
              )}
            </div>

            {/* Cột phải: Thông tin, Quyền lợi & Nút đặt lịch */}
            <div className="lg:col-span-6 space-y-6 animate-fade-in-up">
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold uppercase tracking-[0.2em] text-[#3E5C3B]">
                    Chi Tiết Gói Chụp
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

              <div className="p-4 rounded-2xl bg-[#F4F1EA] border border-[#DDD8CC] flex items-start gap-2.5 text-xs text-[#4F564D]">
                <ShieldCheck className="w-4 h-4 text-[#3E5C3B] shrink-0 mt-0.5" />
                <span>
                  Đặt cọc giữ ca riêng tư 30% (<strong className="text-[#1E231D]">{formatVND(depositAmount)}</strong>) qua VietQR. Phần 70% còn lại chỉ quyết toán sau khi bạn xem ảnh và bấm hài lòng.
                </span>
              </div>

              <div className="flex flex-wrap sm:flex-nowrap gap-3 pt-1">
                <Link
                  to={`/dat-lich?serviceId=${service.id}`}
                  className="inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-full bg-[#E07A5F] hover:bg-[#C8644A] active:scale-[0.98] text-white font-semibold text-sm whitespace-nowrap shadow-sm transition-all"
                >
                  <Calendar className="w-4 h-4 shrink-0" />
                  <span>Đặt lịch gói này ngay</span>
                </Link>
                <Link
                  to="/dich-vu"
                  className="inline-flex items-center justify-center px-6 py-3.5 rounded-full border border-[#3E5C3B] text-[#3E5C3B] hover:bg-[#3E5C3B] hover:text-white active:scale-[0.98] font-semibold text-sm whitespace-nowrap transition-all"
                >
                  Xem các gói khác
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Danh sách Concept thuộc gói */}
      {service.concepts?.length > 0 && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 lg:py-20 space-y-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#8B9E7B] mb-2">
                Ý Tưởng Đi Kèm
              </p>
              <h2
                className="text-2xl sm:text-3xl lg:text-4xl font-bold text-[#1E231D]"
                style={{ fontFamily: "'Playfair Display', serif" }}
              >
                Các Concept Thuộc Gói {service.name}
              </h2>
            </div>
            <Link
              to="/gallery"
              className="inline-flex items-center px-5 py-2.5 rounded-full border border-[#3E5C3B] text-[#3E5C3B] hover:bg-[#3E5C3B] hover:text-white text-xs sm:text-sm font-semibold whitespace-nowrap self-start md:self-auto transition-colors"
            >
              Xem toàn bộ bộ sưu tập
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 lg:gap-8">
            {service.concepts.map((concept) => (
              <div
                key={concept.id}
                className="group bg-white rounded-2xl overflow-hidden border border-[#DDD8CC] hover:-translate-y-0.5 transition-all duration-200 flex flex-col"
              >
                <div className="relative aspect-[4/5] bg-[#FAF9F5] overflow-hidden shrink-0">
                  <img
                    src={concept.imageUrl}
                    alt={concept.name}
                    className="absolute inset-0 w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-500"
                    loading="lazy"
                  />
                </div>
                <div className="p-5 flex-1 flex flex-col">
                  <h3
                    className="text-xl font-bold text-[#1E231D]"
                    style={{ fontFamily: "'Playfair Display', serif" }}
                  >
                    {concept.name}
                  </h3>
                  <p className="text-xs text-[#3E5C3B] font-medium mt-1.5 inline-flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5 text-[#8B9E7B] shrink-0" />
                    <span>{concept.location}</span>
                  </p>
                  <p className="text-sm text-[#4F564D] mt-2.5 line-clamp-2 flex-1 leading-relaxed">
                    {concept.description}
                  </p>
                  <div className="pt-4 mt-4 border-t border-[#DDD8CC] flex items-center justify-between gap-3">
                    <span className="text-sm font-bold text-[#E07A5F]">
                      {concept.extraPrice > 0 ? `+${formatVND(concept.extraPrice)}` : "Miễn phí"}
                    </span>
                    <Link
                      to={`/dich-vu/${service.id}/concept/${concept.id}`}
                      className="px-4 py-2 rounded-full bg-[#3E5C3B] hover:bg-[#2F462D] text-white text-xs font-semibold whitespace-nowrap transition-colors"
                    >
                      Xem concept
                    </Link>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Đánh giá xác thực — nền kem #FAF9F5 có viền phân cách rõ với Footer #3E5C3B */}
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
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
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
                    <p className="text-sm text-[#4F564D] leading-relaxed flex-1">"{rev.comment}"</p>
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
    </div>
  );
}
