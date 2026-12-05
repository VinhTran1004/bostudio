import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  Camera,
  Clock,
  Sparkles,
  Star,
  Calendar,
  ShieldCheck,
  Users,
  RefreshCw,
  ArrowRight,
  Layers,
} from "lucide-react";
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
    <div className="min-h-screen bg-studio-bg text-studio-text">
      {/* Phần đầu trang Editorial */}
      <section className="bg-studio-cream border-b border-studio-border">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 lg:py-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-end">
            <div className="lg:col-span-7 animate-fade-in-up">
              <p className="text-xs font-semibold uppercase tracking-[0.22em] text-studio-dark mb-4">
                Bảng Giá &amp; Quyền Lợi Gói Chụp
              </p>
              <h1 className="font-serif text-4xl sm:text-5xl lg:text-[54px] font-bold text-studio-text leading-[1.08] tracking-[-0.02em]">
                Dịch Vụ Chụp Ảnh{" "}
                <span className="text-studio-dark italic font-normal">Tại Bơ Studio</span>
              </h1>
              <p className="text-studio-muted mt-5 text-base sm:text-lg leading-relaxed max-w-2xl">
                Chi phí niêm yết rõ ràng theo từng gói chụp — đã bao gồm thời lượng phòng chụp riêng tư, định mức ảnh chỉnh sửa hậu kỳ và quyền truy cập Cổng duyệt ảnh trực tuyến.
              </p>
            </div>

            <div className="lg:col-span-5 grid grid-cols-3 gap-3 pt-4 lg:pt-0 border-t lg:border-t-0 border-studio-border">
              <div className="p-4 rounded-2xl bg-studio-surface border border-studio-border shadow-xs">
                <span className="block font-serif text-2xl font-bold text-studio-dark tabular-nums">30%</span>
                <span className="text-xs text-studio-muted mt-1 block leading-snug">Cọc giữ chỗ qua VietQR</span>
              </div>
              <div className="p-4 rounded-2xl bg-studio-surface border border-studio-border shadow-xs">
                <span className="block font-serif text-2xl font-bold text-studio-dark tabular-nums">100%</span>
                <span className="text-xs text-studio-muted mt-1 block leading-snug">Nghiệm thu hài lòng trước</span>
              </div>
              <div className="p-4 rounded-2xl bg-studio-surface border border-studio-border shadow-xs">
                <span className="block font-serif text-2xl font-bold text-studio-dark tabular-nums">5 ca</span>
                <span className="text-xs text-studio-muted mt-1 block leading-snug">Khung giờ riêng mỗi ngày</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Danh sách Gói Dịch Vụ dạng Lưới Editorial 3 cột */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 lg:py-20">
        {loading ? (
          <div
            className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 lg:gap-7 animate-pulse"
            aria-busy="true"
            aria-label="Đang tải danh sách gói dịch vụ"
          >
            {[1, 2, 3, 4, 5, 6].map((i) => (
              <div
                key={i}
                className="bg-studio-surface rounded-3xl overflow-hidden border border-studio-border flex flex-col"
              >
                <div className="aspect-[4/3] bg-studio-cream-soft" />
                <div className="p-6 space-y-4">
                  <div className="h-6 w-3/4 bg-studio-cream rounded" />
                  <div className="h-10 w-full bg-studio-cream-soft rounded" />
                  <div className="flex gap-2">
                    <div className="h-7 w-28 bg-studio-cream rounded-full" />
                    <div className="h-7 w-24 bg-studio-cream-soft rounded-full" />
                  </div>
                  <div className="pt-4 border-t border-studio-border flex items-center justify-between gap-2">
                    <div className="h-8 w-28 bg-studio-cream rounded" />
                    <div className="h-10 w-36 bg-studio-cream-soft rounded-full" />
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : services.length === 0 ? (
          <div className="bg-studio-surface rounded-3xl p-12 border border-studio-border text-center space-y-4">
            <div className="w-14 h-14 rounded-2xl bg-studio-cream text-studio-dark flex items-center justify-center mx-auto">
              <Camera className="w-7 h-7" aria-hidden="true" />
            </div>
            <div className="space-y-1">
              <h2 className="font-serif text-xl font-bold text-studio-text">
                Hiện chưa có gói dịch vụ nào được mở bán
              </h2>
              <p className="text-sm text-studio-muted max-w-md mx-auto">
                Vui lòng quay lại sau hoặc để lại thông tin tư vấn bên dưới để đội ngũ Bơ Studio hỗ trợ bạn.
              </p>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 lg:gap-7">
            {services.map((service, index) => {
              const stepNumber = String(index + 1).padStart(2, "0");
              const concepts = service.concepts || [];
              const meta = getServiceRichMeta(service);
              const deposit = calculateDeposit(Number(service.basePrice || 0));

              return (
                <article
                  key={service.id}
                  className="group bg-studio-surface rounded-3xl overflow-hidden border border-studio-border shadow-xs hover:shadow-lg hover:border-studio-primary hover:-translate-y-1 transition-all duration-300 flex flex-col"
                >
                  {/* Khung ảnh 4:3 Editorial */}
                  <Link
                    to={serviceUrl(service)}
                    className="relative aspect-[4/3] bg-studio-cream-soft overflow-hidden shrink-0 block"
                    aria-label={`Xem chi tiết gói ${service.name}`}
                  >
                    {service.imageUrl ? (
                      <img
                        src={service.imageUrl}
                        alt={service.name}
                        className="absolute inset-0 w-full h-full object-cover object-top group-hover:scale-[1.04] transition-transform duration-500 ease-out"
                        loading="lazy"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-studio-primary/60">
                        <Camera className="w-12 h-12" aria-hidden="true" />
                      </div>
                    )}

                    {/* Badge số thứ tự + số concept góc trái trên */}
                    <span className="absolute top-3.5 left-3.5 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-studio-text/80 backdrop-blur-sm text-white text-[11px] font-semibold tracking-wider uppercase">
                      <span className="font-mono text-studio-cream">{stepNumber}</span>
                      {concepts.length > 0 && (
                        <>
                          <span aria-hidden="true" className="text-studio-cream/50">·</span>
                          <Layers className="w-3 h-3 text-studio-cream" aria-hidden="true" />
                          <span>{concepts.length} concept</span>
                        </>
                      )}
                    </span>

                    {/* Badge thời lượng góc phải trên */}
                    <span className="absolute top-3.5 right-3.5 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-studio-cream/95 backdrop-blur-sm border border-studio-border text-xs font-semibold text-studio-dark shadow-xs">
                      <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{service.duration}</span>
                    </span>
                  </Link>

                  {/* Nội dung gói chụp */}
                  <div className="p-6 flex-1 flex flex-col">
                    <div className="flex items-start justify-between gap-2.5 mb-2">
                      <h2 className="font-serif text-xl font-bold text-studio-text leading-snug">
                        <Link
                          to={serviceUrl(service)}
                          className="hover:text-studio-dark transition-colors focus-visible:outline-none focus-visible:underline"
                        >
                          {service.name}
                        </Link>
                      </h2>
                      {service.reviewCount > 0 && (
                        <span
                          className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-studio-cream-soft border border-studio-border text-xs font-semibold text-studio-text shrink-0 mt-0.5 tabular-nums"
                          aria-label={`Đánh giá ${service.avgRating} trên 5 sao`}
                        >
                          <Star className="w-3.5 h-3.5 fill-amber-500 text-amber-500" aria-hidden="true" />
                          <span>{service.avgRating}</span>
                        </span>
                      )}
                    </div>

                    <p className="text-sm text-studio-muted line-clamp-2 mb-4 flex-1 leading-relaxed">
                      {service.description}
                    </p>

                    {/* Quyền lợi cốt lõi */}
                    <div className="flex flex-wrap items-center gap-2 mb-5 text-xs font-medium">
                      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-studio-cream border border-studio-border text-studio-dark font-semibold">
                        <Sparkles className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        <span>Tặng {service.includedRetouchCount ?? 10} ảnh chỉnh sửa</span>
                      </span>
                      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-studio-cream-soft border border-studio-border text-studio-text">
                        <Users className="w-3.5 h-3.5 text-studio-dark shrink-0" aria-hidden="true" />
                        <span>{meta.maxPeople}</span>
                      </span>
                    </div>

                    {/* Giá & 2 nút hành động ngang hàng */}
                    <div className="pt-4 border-t border-studio-border flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <span className="text-[11px] font-medium text-studio-muted block leading-tight truncate">
                          Cọc 30%: {formatVND(deposit)}
                        </span>
                        <span className="text-base xl:text-[17px] font-bold text-studio-accent-dark whitespace-nowrap tabular-nums">
                          {formatVND(service.basePrice)}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <Link
                          to={serviceUrl(service)}
                          className="inline-flex items-center justify-center min-h-[40px] px-3 py-2 rounded-full border border-studio-dark text-studio-dark hover:bg-studio-cream text-xs font-semibold whitespace-nowrap transition-colors"
                        >
                          Chi tiết
                        </Link>
                        <Link
                          to={bookingUrl({ service })}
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
        )}
      </section>

      {/* Bảng so sánh nhanh các gói chụp */}
      {!loading && services.length > 1 && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-16 lg:pb-20">
          <div className="bg-studio-surface rounded-3xl border border-studio-border overflow-hidden shadow-xs">
            <div className="p-6 sm:p-8 border-b border-studio-border flex flex-col sm:flex-row sm:items-end justify-between gap-3">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.22em] text-studio-dark mb-1.5">
                  Đối Chiếu Nhanh
                </p>
                <h2 className="font-serif text-2xl sm:text-3xl font-bold text-studio-text">
                  Bảng So Sánh Các Gói Chụp
                </h2>
              </div>
              <p className="text-xs sm:text-sm text-studio-muted">
                Tất cả các gói đều bao gồm phòng chụp riêng tư &amp; giao 100% ảnh gốc qua Cổng duyệt ảnh.
              </p>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse min-w-[760px]">
                <thead>
                  <tr className="bg-studio-cream-soft border-b border-studio-border text-xs uppercase tracking-wider text-studio-dark">
                    <th className="py-4 px-6 font-semibold">Gói dịch vụ</th>
                    <th className="py-4 px-4 font-semibold">Phù hợp</th>
                    <th className="py-4 px-4 font-semibold">Thời lượng</th>
                    <th className="py-4 px-4 font-semibold">Tặng chỉnh sửa</th>
                    <th className="py-4 px-4 font-semibold">Giá gói</th>
                    <th className="py-4 px-4 font-semibold">Cọc 30%</th>
                    <th className="py-4 px-6 text-right font-semibold">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-studio-border/80 text-sm">
                  {services.map((s) => {
                    const meta = getServiceRichMeta(s);
                    const deposit = calculateDeposit(Number(s.basePrice || 0));
                    return (
                      <tr key={s.id} className="hover:bg-studio-cream-soft/60 transition-colors">
                        <td className="py-4 px-6">
                          <Link
                            to={serviceUrl(s)}
                            className="font-bold text-studio-text hover:text-studio-dark block transition-colors"
                          >
                            {s.name}
                          </Link>
                          <span className="text-xs text-studio-muted">
                            {(s.concepts || []).length} concept gợi ý
                          </span>
                        </td>
                        <td className="py-4 px-4 text-xs text-studio-muted">{meta.maxPeople}</td>
                        <td className="py-4 px-4 text-xs font-medium text-studio-text">{s.duration}</td>
                        <td className="py-4 px-4">
                          <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-studio-cream text-studio-dark text-xs font-semibold">
                            {s.includedRetouchCount ?? 10} ảnh
                          </span>
                        </td>
                        <td className="py-4 px-4 font-bold text-studio-accent-dark tabular-nums">
                          {formatVND(s.basePrice)}
                        </td>
                        <td className="py-4 px-4 text-xs font-semibold text-studio-text tabular-nums">
                          {formatVND(deposit)}
                        </td>
                        <td className="py-4 px-6 text-right">
                          <Link
                            to={bookingUrl({ service: s })}
                            className="inline-flex items-center justify-center gap-1 min-h-[40px] px-4 py-2 rounded-full bg-studio-dark hover:bg-studio-primary-hover text-white text-xs font-semibold transition-colors"
                          >
                            <span>Chọn gói</span>
                            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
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
            <p className="text-xs font-semibold uppercase tracking-[0.22em] text-studio-dark mb-2">
              Tùy Chọn Linh Hoạt
            </p>
            <h2 className="font-serif text-2xl sm:text-3xl lg:text-4xl font-bold text-studio-text">
              Dịch Vụ Mở Rộng &amp; Phụ Phí Minh Bạch
            </h2>
          </div>
          <p className="text-xs sm:text-sm text-studio-muted max-w-md">
            Chỉ tính phí khi bạn chủ động đăng ký thêm — mọi hạng mục đều có đơn giá niêm yết cố định trước buổi chụp.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {SERVICE_ADDONS.map((addon) => (
            <div
              key={addon.name}
              className="bg-studio-surface rounded-2xl p-6 border border-studio-border flex flex-col justify-between gap-3 hover:border-studio-primary transition-colors"
            >
              <div className="space-y-2">
                <h3 className="font-bold text-base text-studio-text leading-snug">{addon.name}</h3>
                <p className="text-xs sm:text-sm text-studio-muted leading-relaxed">{addon.note}</p>
              </div>
              <div className="pt-3 border-t border-studio-border/80">
                <span className="text-sm font-bold text-studio-accent-dark tabular-nums">{addon.price}</span>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Chính sách Đổi lịch, Hủy lịch & Bảo lưu cọc */}
      <section className="bg-studio-dark text-white py-16 lg:py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-10">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.22em] text-studio-primary-light mb-2">
                An Tâm Đặt Lịch
              </p>
              <h2 className="font-serif text-2xl sm:text-3xl lg:text-4xl font-bold text-white">
                Chính Sách Đổi Lịch &amp; Bảo Lưu Tiền Cọc
              </h2>
            </div>
            <span className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white/10 border border-white/20 text-xs font-semibold text-studio-cream self-start md:self-auto">
              <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Thao tác đổi lịch trực tiếp trên web</span>
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {BOOKING_POLICIES.map((pol) => (
              <div key={pol.title} className="p-6 rounded-2xl bg-white/10 border border-white/15 space-y-3">
                <span className="inline-block px-3 py-1 rounded-full bg-studio-cream text-studio-dark text-xs font-bold uppercase tracking-wider">
                  {pol.badge}
                </span>
                <h3 className="text-lg font-bold text-white">{pol.title}</h3>
                <p className="text-sm text-studio-cream/90 leading-relaxed">{pol.desc}</p>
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
      <section className="bg-studio-cream border-t border-b border-studio-border py-16 lg:py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-10 mb-10 border-b border-studio-border">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.22em] text-studio-dark mb-2">
                Chính Sách Minh Bạch
              </p>
              <h2 className="font-serif text-3xl sm:text-4xl font-bold text-studio-text">
                Quy Trình Đặt Lịch &amp; Bàn Giao Ảnh
              </h2>
            </div>
            <span className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-studio-surface border border-studio-border text-xs font-semibold text-studio-dark">
              <ShieldCheck className="w-4 h-4 text-studio-dark" aria-hidden="true" />
              <span>Không phát sinh chi phí ẩn ngoài bảng giá</span>
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8 lg:gap-10">
            {TRANSPARENCY_STEPS.map((item) => (
              <div key={item.step} className="bg-studio-surface rounded-2xl p-6 border border-studio-border space-y-2.5">
                <span className="inline-block text-xs font-mono font-bold tracking-widest text-studio-dark">
                  {item.step}
                </span>
                <h3 className="text-lg font-bold text-studio-text">{item.title}</h3>
                <p className="text-sm text-studio-muted leading-relaxed">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
