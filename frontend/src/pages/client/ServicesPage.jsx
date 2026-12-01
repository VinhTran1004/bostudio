import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Camera, Clock, Sparkles, Star, Calendar, ShieldCheck, Check, Users, RefreshCw } from "lucide-react";
import axiosClient from "../../api/axiosClient";
import { formatVND, calculateDeposit } from "../../utils/format";
import { serviceUrl, bookingUrl } from "../../utils/routes";
import { getServiceRichMeta, SERVICE_ADDONS, BOOKING_POLICIES } from "../../data/studioShowcase";
import ConsultationSection from "../../components/common/ConsultationSection";

const TRANSPARENCY_STEPS = [
  {
    step: "01",
    title: "Cọc 30% giữ phòng chụp riêng",
    desc: "Xác nhận giữ chỗ tức thì qua mã VietQR tự động điền số tiền. Hệ thống điều phối tối đa 3 phòng chụp riêng biệt mỗi khung giờ, không ghép khách.",
  },
  {
    step: "02",
    title: "Duyệt & so sánh ảnh trực tuyến",
    desc: "Xem toàn bộ ảnh gốc có watermark ngay tại nhà, chọn ảnh cần chỉnh sửa theo định mức và so sánh song song Trước / Sau.",
  },
  {
    step: "03",
    title: "Quyết toán 70% & tải ảnh gốc HQ",
    desc: "Chỉ quyết toán phần còn lại sau khi bạn bấm hài lòng. Mở khóa tải từng ảnh độ phân giải cao hoặc trọn bộ tệp nén ZIP.",
  },
];

export default function ServicesPage() {
  const [services, setServices] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    axiosClient
      .get("/api/services")
      .then((res) => setServices(res.data?.data || []))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="min-h-screen bg-[#F4F1EA]">
      {/* Phần đầu trang Editorial */}
      <section className="bg-[#FAF9F5] border-b border-[#DDD8CC]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 lg:py-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-end">
            <div className="lg:col-span-7 animate-fade-in-up">
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#3E5C3B] mb-4">
                Bảng Giá &amp; Quyền Lợi Gói Chụp
              </p>
              <h1
                className="text-4xl sm:text-5xl lg:text-[54px] font-bold text-[#1E231D] leading-[1.08] tracking-[-0.02em]"
                style={{ fontFamily: "'Playfair Display', serif" }}
              >
                Dịch Vụ Chụp Ảnh{" "}
                <span className="text-[#3E5C3B] italic font-normal">Tại Bơ Studio</span>
              </h1>
              <p className="text-[#4F564D] mt-5 text-base sm:text-lg leading-relaxed max-w-2xl">
                Chi phí niêm yết rõ ràng theo từng gói chụp — đã bao gồm thời lượng phòng chụp riêng tư, định mức ảnh chỉnh sửa hậu kỳ và quyền truy cập Cổng duyệt ảnh trực tuyến.
              </p>
            </div>

            <div className="lg:col-span-5 grid grid-cols-3 gap-3 pt-4 lg:pt-0 border-t lg:border-t-0 border-[#DDD8CC]">
              <div className="p-4 rounded-2xl bg-[#F4F1EA] border border-[#DDD8CC]">
                <span className="block font-serif text-2xl font-bold text-[#3E5C3B]">30%</span>
                <span className="text-xs text-[#4F564D] mt-1 block">Cọc giữ chỗ qua VietQR</span>
              </div>
              <div className="p-4 rounded-2xl bg-[#F4F1EA] border border-[#DDD8CC]">
                <span className="block font-serif text-2xl font-bold text-[#3E5C3B]">100%</span>
                <span className="text-xs text-[#4F564D] mt-1 block">Nghiệm thu hài lòng trước</span>
              </div>
              <div className="p-4 rounded-2xl bg-[#F4F1EA] border border-[#DDD8CC]">
                <span className="block font-serif text-2xl font-bold text-[#3E5C3B]">5 ca</span>
                <span className="text-xs text-[#4F564D] mt-1 block">Khung giờ riêng mỗi ngày</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Danh sách Gói Dịch Vụ dạng Editorial Split xen kẽ */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-20">
        {loading ? (
          <div className="space-y-10 animate-pulse">
            {[1, 2, 3].map((i) => (
              <div key={i} className="bg-white rounded-2xl overflow-hidden border border-[#DDD8CC] grid grid-cols-1 lg:grid-cols-12">
                <div className="lg:col-span-5 aspect-[4/3] lg:min-h-[340px] bg-[#E5E0D5]" />
                <div className="lg:col-span-7 p-8 space-y-4">
                  <div className="h-4 w-24 bg-[#E5E0D5] rounded" />
                  <div className="h-8 w-2/3 bg-[#E5E0D5] rounded" />
                  <div className="h-14 w-full bg-[#E5E0D5] rounded" />
                  <div className="grid grid-cols-3 gap-3">
                    <div className="h-16 bg-[#E5E0D5] rounded-xl" />
                    <div className="h-16 bg-[#E5E0D5] rounded-xl" />
                    <div className="h-16 bg-[#E5E0D5] rounded-xl" />
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : services.length === 0 ? (
          <div className="bg-white rounded-2xl p-12 border border-[#DDD8CC] text-center text-sm text-[#4F564D]">
            Hiện chưa có gói dịch vụ nào được mở bán.
          </div>
        ) : (
          <div className="space-y-12 lg:space-y-16">
            {services.map((service, index) => {
              const isReversed = index % 2 === 1;
              const stepNumber = String(index + 1).padStart(2, "0");
              const concepts = service.concepts || [];
              const meta = getServiceRichMeta(service);
              const deposit = calculateDeposit(Number(service.basePrice || 0));

              return (
                <article
                  key={service.id}
                  className="group bg-white rounded-2xl overflow-hidden border border-[#DDD8CC] hover:-translate-y-0.5 transition-all duration-200"
                >
                  <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch">
                    {/* Khung ảnh gói chụp */}
                    <div
                      className={`lg:col-span-5 relative aspect-[4/3] lg:aspect-auto lg:min-h-[300px] bg-[#FAF9F5] overflow-hidden ${
                        isReversed ? "lg:order-2" : "lg:order-1"
                      }`}
                    >
                      {service.imageUrl ? (
                        <img
                          src={service.imageUrl}
                          alt={service.name}
                          className="absolute inset-0 w-full h-full object-cover object-top group-hover:scale-[1.03] transition-transform duration-500"
                          loading="lazy"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-[#8B9E7B]/50">
                          <Camera className="w-12 h-12" />
                        </div>
                      )}
                    </div>

                    {/* Khung thông tin gọn gàng & giá */}
                    <div
                      className={`lg:col-span-7 p-6 sm:p-8 lg:p-10 flex flex-col justify-between gap-6 ${
                        isReversed ? "lg:order-1" : "lg:order-2"
                      }`}
                    >
                      <div className="space-y-4">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <span className="text-xs font-semibold tracking-[0.2em] uppercase text-[#8B9E7B] font-mono">
                            Gói {stepNumber}
                          </span>
                          {service.reviewCount > 0 && (
                            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FAF9F5] border border-[#DDD8CC] text-xs font-semibold text-[#1E231D]">
                              <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                              <span>{service.avgRating} / 5</span>
                              <span className="text-[#8C9488] font-normal">({service.reviewCount} đánh giá)</span>
                            </span>
                          )}
                        </div>

                        <div>
                          <h2
                            className="text-2xl sm:text-3xl font-bold text-[#1E231D] leading-snug"
                            style={{ fontFamily: "'Playfair Display', serif" }}
                          >
                            {service.name}
                          </h2>
                          <p className="text-sm sm:text-base text-[#4F564D] mt-2.5 leading-relaxed line-clamp-2">
                            {service.description}
                          </p>
                        </div>

                        {/* 1 hàng tóm tắt ngắn gọn thay cho nhiều ô lặp */}
                        <div className="flex flex-wrap items-center gap-2 pt-1 text-xs font-medium text-[#4F564D]">
                          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#FAF9F5] border border-[#DDD8CC]">
                            <Clock className="w-3.5 h-3.5 text-[#3E5C3B]" />
                            <span>{service.duration}</span>
                          </span>
                          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#FAF9F5] border border-[#DDD8CC] text-[#3E5C3B] font-semibold">
                            <Sparkles className="w-3.5 h-3.5" />
                            <span>Tặng {service.includedRetouchCount ?? 10} ảnh chỉnh sửa</span>
                          </span>
                          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#FAF9F5] border border-[#DDD8CC]">
                            <Users className="w-3.5 h-3.5 text-[#3E5C3B]" />
                            <span>{meta.maxPeople}</span>
                          </span>
                        </div>
                      </div>

                      {/* Thanh giá & nút hành động */}
                      <div className="pt-5 border-t border-[#DDD8CC] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                        <div>
                          <span className="text-[11px] uppercase tracking-wider text-[#8C9488] block">
                            Giá gói cơ bản
                          </span>
                          <span className="text-2xl font-bold text-[#E07A5F]">
                            {formatVND(service.basePrice)}
                          </span>
                        </div>
                        <div className="flex flex-wrap sm:flex-nowrap gap-2.5">
                          <Link
                            to={serviceUrl(service)}
                            className="inline-flex items-center justify-center px-6 py-3 rounded-full border border-[#3E5C3B] text-[#3E5C3B] hover:bg-[#3E5C3B] hover:text-white active:scale-[0.98] text-xs sm:text-sm font-semibold whitespace-nowrap transition-all duration-200"
                          >
                            Chi tiết gói
                          </Link>
                          <Link
                            to={bookingUrl({ service })}
                            className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-full bg-[#E07A5F] hover:bg-[#C8644A] active:scale-[0.98] text-white text-xs sm:text-sm font-semibold whitespace-nowrap shadow-sm transition-all duration-200"
                          >
                            <Calendar className="w-4 h-4 shrink-0" />
                            <span>Đặt lịch gói này</span>
                          </Link>
                        </div>
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Bảng so sánh nhanh các gói chụp */}
      {!loading && services.length > 1 && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-16 lg:pb-20">
          <div className="bg-white rounded-2xl border border-[#DDD8CC] overflow-hidden">
            <div className="p-6 sm:p-8 border-b border-[#DDD8CC] flex flex-col sm:flex-row sm:items-end justify-between gap-3">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#8B9E7B] mb-1.5">
                  Đối Chiếu Nhanh
                </p>
                <h2
                  className="text-2xl sm:text-3xl font-bold text-[#1E231D]"
                  style={{ fontFamily: "'Playfair Display', serif" }}
                >
                  Bảng So Sánh Các Gói Chụp
                </h2>
              </div>
              <p className="text-xs text-[#4F564D]">
                Tất cả các gói đều bao gồm phòng chụp riêng tư &amp; giao 100% ảnh gốc qua Cổng duyệt ảnh.
              </p>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse min-w-[760px]">
                <thead>
                  <tr className="bg-[#FAF9F5] border-b border-[#DDD8CC] text-[11px] uppercase tracking-wider text-[#4F564D]">
                    <th className="py-4 px-6 font-semibold">Gói dịch vụ</th>
                    <th className="py-4 px-4 font-semibold">Phù hợp</th>
                    <th className="py-4 px-4 font-semibold">Thời lượng</th>
                    <th className="py-4 px-4 font-semibold">Tặng chỉnh sửa</th>
                    <th className="py-4 px-4 font-semibold">Giá gói</th>
                    <th className="py-4 px-4 font-semibold">Cọc 30%</th>
                    <th className="py-4 px-6 text-right font-semibold">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#DDD8CC]/70 text-sm">
                  {services.map((s) => {
                    const meta = getServiceRichMeta(s);
                    const deposit = calculateDeposit(Number(s.basePrice || 0));
                    return (
                      <tr key={s.id} className="hover:bg-[#FAF9F5]/80 transition-colors">
                        <td className="py-4 px-6">
                          <Link
                            to={serviceUrl(s)}
                            className="font-bold text-[#1E231D] hover:text-[#3E5C3B] block"
                          >
                            {s.name}
                          </Link>
                          <span className="text-xs text-[#8C9488]">
                            {(s.concepts || []).length} concept gợi ý
                          </span>
                        </td>
                        <td className="py-4 px-4 text-xs text-[#4F564D]">{meta.maxPeople}</td>
                        <td className="py-4 px-4 text-xs font-medium text-[#1E231D]">{s.duration}</td>
                        <td className="py-4 px-4">
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#F4F1EA] text-[#3E5C3B] text-xs font-semibold">
                            {s.includedRetouchCount ?? 10} ảnh
                          </span>
                        </td>
                        <td className="py-4 px-4 font-bold text-[#E07A5F]">{formatVND(s.basePrice)}</td>
                        <td className="py-4 px-4 text-xs font-semibold text-[#1E231D]">{formatVND(deposit)}</td>
                        <td className="py-4 px-6 text-right">
                          <Link
                            to={bookingUrl({ service: s })}
                            className="inline-flex items-center px-4 py-1.5 rounded-full bg-[#3E5C3B] hover:bg-[#2F462D] text-white text-xs font-semibold transition-colors"
                          >
                            Chọn gói
                          </Link>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      )}

      {/* Dịch vụ mở rộng & Phụ phí minh bạch */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-16 lg:pb-20">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#8B9E7B] mb-2">
              Tùy Chọn Linh Hoạt
            </p>
            <h2
              className="text-2xl sm:text-3xl lg:text-4xl font-bold text-[#1E231D]"
              style={{ fontFamily: "'Playfair Display', serif" }}
            >
              Dịch Vụ Mở Rộng &amp; Phụ Phí Minh Bạch
            </h2>
          </div>
          <p className="text-xs sm:text-sm text-[#4F564D] max-w-md">
            Chỉ tính phí khi bạn chủ động đăng ký thêm — mọi hạng mục đều có đơn giá niêm yết cố định trước buổi chụp.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {SERVICE_ADDONS.map((addon) => (
            <div
              key={addon.name}
              className="bg-white rounded-2xl p-6 border border-[#DDD8CC] flex flex-col justify-between gap-3 hover:border-[#8B9E7B] transition-colors"
            >
              <div className="space-y-2">
                <h3 className="font-bold text-base text-[#1E231D] leading-snug">{addon.name}</h3>
                <p className="text-xs sm:text-sm text-[#4F564D] leading-relaxed">{addon.note}</p>
              </div>
              <div className="pt-3 border-t border-[#DDD8CC]/70">
                <span className="text-sm font-bold text-[#E07A5F]">{addon.price}</span>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Chính sách Đổi lịch, Hủy lịch & Bảo lưu cọc */}
      <section className="bg-[#3E5C3B] text-white py-16 lg:py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-10">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#B8CABA] mb-2">
                An Tâm Đặt Lịch
              </p>
              <h2
                className="text-2xl sm:text-3xl lg:text-4xl font-bold text-white"
                style={{ fontFamily: "'Playfair Display', serif" }}
              >
                Chính Sách Đổi Lịch &amp; Bảo Lưu Tiền Cọc
              </h2>
            </div>
            <span className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white/10 border border-white/15 text-xs font-semibold text-[#FAF9F5] self-start md:self-auto">
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Thao tác đổi lịch trực tiếp trên web</span>
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {BOOKING_POLICIES.map((pol) => (
              <div key={pol.title} className="p-6 rounded-2xl bg-white/10 border border-white/15 space-y-3">
                <span className="inline-block px-3 py-1 rounded-full bg-[#FAF9F5] text-[#3E5C3B] text-[11px] font-bold uppercase tracking-wider">
                  {pol.badge}
                </span>
                <h3 className="text-lg font-bold text-white">{pol.title}</h3>
                <p className="text-sm text-[#FAF9F5]/85 leading-relaxed">{pol.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Form đăng ký tư vấn gói chụp */}
      <ConsultationSection
        services={services}
        sourcePage="Trang Dịch vụ"
        title="Cần Tư Vấn Chọn Gói Chụp Phù Hợp?"
        subtitle="Để lại số điện thoại và nhu cầu của bạn (số người, địa điểm, make-up) — nhân viên Bơ Studio sẽ gợi ý gói tối ưu chi phí nhất."
      />

      {/* Dải Chính Sách Minh Bạch */}
      <section className="bg-[#FAF9F5] border-t border-b border-[#DDD8CC] py-16 lg:py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-10 mb-10 border-b border-[#DDD8CC]">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#8B9E7B] mb-2">
                Chính Sách Minh Bạch
              </p>
              <h2
                className="text-3xl sm:text-4xl font-bold text-[#1E231D]"
                style={{ fontFamily: "'Playfair Display', serif" }}
              >
                Quy Trình Đặt Lịch &amp; Bàn Giao Ảnh
              </h2>
            </div>
            <span className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white border border-[#DDD8CC] text-xs font-semibold text-[#3E5C3B]">
              <ShieldCheck className="w-4 h-4 text-[#3E5C3B]" />
              <span>Không phát sinh chi phí ẩn ngoài bảng giá</span>
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8 lg:gap-10">
            {TRANSPARENCY_STEPS.map((item) => (
              <div key={item.step} className="space-y-2.5">
                <span className="inline-block text-xs font-mono font-bold tracking-widest text-[#3E5C3B]">
                  {item.step}
                </span>
                <h3 className="text-lg font-bold text-[#1E231D]">{item.title}</h3>
                <p className="text-sm text-[#4F564D] leading-relaxed">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
