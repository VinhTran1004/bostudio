import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  MapPin,
  Home,
  Calendar,
  ArrowLeft,
  ArrowRight,
  Layers,
  Sparkles,
  Clock,
  Check,
  Sun,
  Sliders,
  RefreshCw,
} from "lucide-react";
import axiosClient from "../../api/axiosClient";
import { formatVND, calculateDeposit } from "../../utils/format";
import { serviceUrl, conceptUrl, bookingUrl } from "../../utils/routes";
import ConsultationSection from "../../components/common/ConsultationSection";

function isOutdoorLocation(location) {
  if (!location) return false;
  const s = String(location).toLowerCase();
  return s.includes("ngoại cảnh") || s.includes("ngoai canh") || s.includes("outdoor") || s.includes("hà nội");
}

export default function ServiceConceptsPage() {
  const { id } = useParams();
  const [service, setService] = useState(null);
  const [loading, setLoading] = useState(true);
  const [locationFilter, setLocationFilter] = useState("ALL"); // "ALL" | "STUDIO" | "OUTDOOR"

  useEffect(() => {
    setLoading(true);
    axiosClient
      .get(`/api/services/${id}`)
      .then((res) => setService(res.data?.data || null))
      .catch(() => setService(null))
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) {
    return (
      <div className="min-h-screen bg-studio-bg py-12" aria-busy="true" aria-label="Đang tải danh sách concept">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 animate-pulse space-y-8">
          <div className="h-4 w-72 bg-studio-cream rounded" />
          <div className="h-12 w-1/2 bg-studio-cream rounded" />
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3].map((i) => (
              <div key={i} className="bg-studio-surface rounded-3xl overflow-hidden border border-studio-border">
                <div className="aspect-[4/5] bg-studio-cream-soft" />
                <div className="p-5 space-y-3">
                  <div className="h-6 w-2/3 bg-studio-cream rounded" />
                  <div className="h-4 w-full bg-studio-cream-soft rounded" />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (!service) {
    return (
      <div className="min-h-[60vh] bg-studio-bg flex flex-col items-center justify-center gap-4 px-4 text-center">
        <div className="w-14 h-14 rounded-2xl bg-studio-cream text-studio-dark flex items-center justify-center">
          <Layers className="w-7 h-7" aria-hidden="true" />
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

  const allConcepts = service.concepts || [];
  const filteredConcepts = allConcepts.filter((c) => {
    const outdoor = isOutdoorLocation(c.location);
    if (locationFilter === "OUTDOOR" && !outdoor) return false;
    if (locationFilter === "STUDIO" && outdoor) return false;
    return true;
  });

  return (
    <div className="min-h-screen bg-studio-bg text-studio-text">
      {/* Phần đầu trang: Breadcrumb 3 cấp + Tóm tắt gói cha + Bộ lọc */}
      <section className="bg-studio-cream border-b border-studio-border">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-end">
            <div className="lg:col-span-7 space-y-3 animate-fade-in-up">
              <Link
                to={serviceUrl(service)}
                className="inline-flex items-center gap-1.5 min-h-[44px] text-xs font-semibold uppercase tracking-[0.16em] text-studio-dark hover:text-studio-accent-dark transition-colors"
              >
                <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Quay lại chi tiết gói {service.name}</span>
              </Link>
              <h1 className="font-serif text-3xl sm:text-4xl lg:text-[48px] font-bold text-studio-text leading-[1.1]">
                Danh Sách Concept{" "}
                <span className="text-studio-dark italic font-normal">{service.name}</span>
              </h1>
              <p className="text-sm sm:text-base text-studio-muted leading-relaxed max-w-2xl">
                Chọn một concept bên dưới để xem chi tiết bối cảnh, ánh sáng, gợi ý trang phục và bộ ảnh mẫu riêng biệt của từng concept.
              </p>
            </div>

            {/* Tóm tắt thông số gói cha & lọc không gian */}
            <div className="lg:col-span-5 space-y-4 pt-4 lg:pt-0 border-t lg:border-t-0 border-studio-border">
              <div className="p-4 rounded-2xl bg-studio-surface border border-studio-border flex flex-wrap items-center justify-between gap-3 text-xs shadow-xs">
                <div>
                  <span className="text-studio-muted block">Giá gói cơ bản</span>
                  <span className="text-base font-bold text-studio-accent-dark tabular-nums">
                    {formatVND(service.basePrice)}
                  </span>
                </div>
                <div className="flex items-center gap-3 text-studio-muted">
                  <span className="inline-flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5 text-studio-dark" aria-hidden="true" />
                    <span>{service.duration}</span>
                  </span>
                  <span className="inline-flex items-center gap-1 text-studio-dark font-semibold">
                    <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{service.includedRetouchCount ?? 10} ảnh chỉnh sửa</span>
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap gap-2" role="group" aria-label="Lọc concept theo không gian">
                {[
                  { id: "ALL", label: `Tất cả (${allConcepts.length})` },
                  { id: "STUDIO", label: "Tại Studio" },
                  { id: "OUTDOOR", label: "Ngoại cảnh" },
                ].map((loc) => {
                  const active = locationFilter === loc.id;
                  return (
                    <button
                      key={loc.id}
                      type="button"
                      onClick={() => setLocationFilter(loc.id)}
                      aria-pressed={active}
                      className={`min-h-[44px] px-4 py-2 rounded-full text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                        active
                          ? "bg-studio-dark text-white shadow-xs"
                          : "bg-studio-surface border border-studio-border text-studio-text hover:border-studio-primary"
                      }`}
                    >
                      {loc.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Lưới Danh sách Concept thuộc gói */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 lg:py-20">
        {filteredConcepts.length === 0 ? (
          <div className="bg-studio-surface rounded-3xl p-12 border border-studio-border text-center space-y-4">
            <div className="w-14 h-14 rounded-2xl bg-studio-cream text-studio-dark flex items-center justify-center mx-auto">
              <Layers className="w-7 h-7" aria-hidden="true" />
            </div>
            <p className="text-sm text-studio-muted max-w-md mx-auto">
              {allConcepts.length === 0
                ? "Gói dịch vụ này hiện chưa có concept cố định — bạn có thể đặt lịch tự do để nhân viên tư vấn ý tưởng riêng."
                : "Không có concept nào thuộc bộ lọc địa điểm này."}
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3">
              {allConcepts.length > 0 && (
                <button
                  type="button"
                  onClick={() => setLocationFilter("ALL")}
                  className="inline-flex items-center justify-center min-h-[44px] px-5 py-2.5 rounded-full border border-studio-dark text-studio-dark hover:bg-studio-dark hover:text-white text-xs font-semibold cursor-pointer transition-colors"
                >
                  Xem tất cả concept của gói
                </button>
              )}
              <Link
                to={`/dat-lich?serviceId=${service.id}`}
                className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-5 py-2.5 rounded-full bg-studio-accent-dark hover:bg-studio-accent text-white text-xs font-semibold transition-colors"
              >
                <Calendar className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Đặt lịch gói này</span>
              </Link>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {filteredConcepts.map((concept) => {
              const outdoor = isOutdoorLocation(concept.location);
              const totalWithConcept = Number(service.basePrice || 0) + Number(concept.extraPrice || 0);

              return (
                <article
                  key={concept.id}
                  className="group bg-studio-surface rounded-3xl overflow-hidden border border-studio-border shadow-xs hover:shadow-md hover:border-studio-primary hover:-translate-y-0.5 transition-all duration-300 flex flex-col"
                >
                  <Link
                    to={conceptUrl(concept, service.slug)}
                    className="relative aspect-[4/3] bg-studio-cream-soft overflow-hidden shrink-0 block"
                  >
                    <img
                      src={concept.imageUrl}
                      alt={concept.name}
                      className="absolute inset-0 w-full h-full object-cover object-top group-hover:scale-[1.03] transition-transform duration-500"
                      loading="lazy"
                    />
                    <span
                      className={`absolute top-3 left-3 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold border backdrop-blur-sm shadow-xs ${
                        outdoor
                          ? "bg-studio-accent-dark text-white border-studio-accent-dark"
                          : "bg-studio-cream/95 text-studio-dark border-studio-border"
                      }`}
                    >
                      {outdoor ? (
                        <MapPin className="w-3 h-3" aria-hidden="true" />
                      ) : (
                        <Home className="w-3 h-3" aria-hidden="true" />
                      )}
                      <span>{outdoor ? "Ngoại cảnh" : "Tại Studio"}</span>
                    </span>
                  </Link>

                  <div className="p-4 sm:p-5 flex-1 flex flex-col">
                    <Link to={conceptUrl(concept, service.slug)}>
                      <h2 className="font-serif text-lg xl:text-xl font-bold text-studio-text group-hover:text-studio-dark transition-colors leading-snug line-clamp-2">
                        {concept.name}
                      </h2>
                    </Link>

                    <p className="text-xs text-studio-dark font-medium mt-1.5 inline-flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 text-studio-primary shrink-0" aria-hidden="true" />
                      <span className="truncate">{concept.location}</span>
                    </p>

                    <p className="text-xs sm:text-sm text-studio-muted mt-2.5 line-clamp-2 flex-1 leading-relaxed">
                      {concept.description}
                    </p>

                    <div className="mt-4 pt-3.5 border-t border-studio-border space-y-3">
                      <div className="flex items-baseline justify-between gap-2 text-xs">
                        <span className="text-studio-muted truncate">
                          Phụ thu:{" "}
                          <strong className="text-studio-accent-dark tabular-nums">
                            {concept.extraPrice > 0 ? `+${formatVND(concept.extraPrice)}` : "Miễn phí"}
                          </strong>
                        </span>
                        <span className="font-bold text-studio-text tabular-nums whitespace-nowrap">
                          {formatVND(totalWithConcept)}
                        </span>
                      </div>

                      <div className="flex items-center gap-2">
                        <Link
                          to={conceptUrl(concept, service.slug)}
                          className="flex-1 inline-flex items-center justify-center min-h-[40px] px-3 py-2 rounded-full border border-studio-dark text-studio-dark hover:bg-studio-dark hover:text-white text-xs font-semibold whitespace-nowrap transition-colors"
                        >
                          Chi tiết
                        </Link>
                        <Link
                          to={bookingUrl({ service, concept })}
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

      {/* Section 1: So sánh nhanh chụp Tại Studio vs Ngoại cảnh */}
      <section className="bg-studio-dark text-white py-16 lg:py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-10">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.22em] text-studio-primary-light mb-2">
                Gợi Ý Lựa Chọn Bối Cảnh
              </p>
              <h2 className="font-serif text-2xl sm:text-3xl lg:text-4xl font-bold text-white">
                Nên Chọn Concept Tại Studio Hay Ngoại Cảnh?
              </h2>
            </div>
            <p className="text-xs sm:text-sm text-studio-cream/90 max-w-md">
              Tùy vào phong cách bạn yêu thích và thời điểm chụp, mỗi không gian đều mang lại chất lượng ánh sáng và cảm xúc riêng.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="p-6 sm:p-8 rounded-3xl bg-white/10 border border-white/15 space-y-4">
              <div className="flex items-center gap-3">
                <span className="w-11 h-11 rounded-xl bg-studio-cream text-studio-dark flex items-center justify-center shrink-0">
                  <Home className="w-5 h-5" aria-hidden="true" />
                </span>
                <div>
                  <h3 className="font-serif text-xl font-bold text-white">Concept Tại Bơ Studio</h3>
                  <p className="text-xs text-studio-primary-light">3 phòng chụp độc lập · Set up linh hoạt</p>
                </div>
              </div>
              <ul className="space-y-2.5 text-sm text-studio-cream/95">
                <li className="flex items-start gap-2.5">
                  <Check className="w-4 h-4 text-studio-primary-light shrink-0 mt-0.5" aria-hidden="true" />
                  <span>Chủ động 100% ánh sáng và nhiệt độ điều hòa, không bị ảnh hưởng bởi nắng gắt hay mưa.</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <Check className="w-4 h-4 text-studio-primary-light shrink-0 mt-0.5" aria-hidden="true" />
                  <span>Không gian kín đáo, có phòng thay đồ và gương đèn riêng — thoải mái cho người lần đầu chụp.</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <Check className="w-4 h-4 text-studio-primary-light shrink-0 mt-0.5" aria-hidden="true" />
                  <span>Không tốn thời gian di chuyển, dễ thay đổi 2 – 3 bộ trang phục ngay trong ca chụp.</span>
                </li>
              </ul>
            </div>

            <div className="p-6 sm:p-8 rounded-3xl bg-white/10 border border-white/15 space-y-4">
              <div className="flex items-center gap-3">
                <span className="w-11 h-11 rounded-xl bg-studio-accent-dark text-white flex items-center justify-center shrink-0">
                  <Sun className="w-5 h-5" aria-hidden="true" />
                </span>
                <div>
                  <h3 className="font-serif text-xl font-bold text-white">Concept Ngoại Cảnh Hà Nội</h3>
                  <p className="text-xs text-studio-primary-light">Phố Cổ · Hồ Tây · Công viên &amp; Vườn hoa</p>
                </div>
              </div>
              <ul className="space-y-2.5 text-sm text-studio-cream/95">
                <li className="flex items-start gap-2.5">
                  <Check className="w-4 h-4 text-studio-primary-light shrink-0 mt-0.5" aria-hidden="true" />
                  <span>Không gian mở tự nhiên giàu chiều sâu, đặc biệt đẹp vào nắng sớm (08:30) hoặc hoàng hôn (15:30).</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <Check className="w-4 h-4 text-studio-primary-light shrink-0 mt-0.5" aria-hidden="true" />
                  <span>Dễ bắt những khoảnh khắc dạo bước, tương tác tự nhiên cho cặp đôi, áo dài và nhóm bạn.</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <Check className="w-4 h-4 text-studio-primary-light shrink-0 mt-0.5" aria-hidden="true" />
                  <span>Linh hoạt dời lịch miễn phí hoặc chuyển vào phòng Studio nếu thời tiết mưa lớn đột xuất.</span>
                </li>
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* Section 2: Bảng đối chiếu tổng chi phí theo từng Concept */}
      {allConcepts.length > 0 && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-20">
          <div className="bg-studio-surface rounded-3xl border border-studio-border overflow-hidden shadow-xs">
            <div className="p-6 sm:p-8 border-b border-studio-border flex flex-col sm:flex-row sm:items-end justify-between gap-3">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.22em] text-studio-dark mb-1.5">
                  Chi Phí Minh Bạch
                </p>
                <h2 className="font-serif text-2xl sm:text-3xl font-bold text-studio-text">
                  Bảng Tính Nhanh Chi Phí Từng Concept
                </h2>
              </div>
              <p className="text-xs sm:text-sm text-studio-muted">
                Đã cộng sẵn giá gói cơ bản ({formatVND(service.basePrice)}) + phụ thu từng concept.
              </p>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse min-w-[700px]">
                <thead>
                  <tr className="bg-studio-cream-soft border-b border-studio-border text-xs uppercase tracking-wider text-studio-dark">
                    <th className="py-4 px-6 font-semibold">Tên Concept</th>
                    <th className="py-4 px-4 font-semibold">Địa điểm</th>
                    <th className="py-4 px-4 font-semibold">Phụ thu Concept</th>
                    <th className="py-4 px-4 font-semibold">Tổng dự kiến</th>
                    <th className="py-4 px-4 font-semibold">Cọc giữ ca 30%</th>
                    <th className="py-4 px-6 text-right font-semibold">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-studio-border/80 text-sm">
                  {allConcepts.map((c) => {
                    const total = Number(service.basePrice || 0) + Number(c.extraPrice || 0);
                    const deposit = calculateDeposit(total);
                    return (
                      <tr key={c.id} className="hover:bg-studio-cream-soft/60 transition-colors">
                        <td className="py-4 px-6">
                          <Link
                            to={conceptUrl(c, service.slug)}
                            className="font-bold text-studio-text hover:text-studio-dark transition-colors"
                          >
                            {c.name}
                          </Link>
                        </td>
                        <td className="py-4 px-4 text-xs text-studio-muted">{c.location}</td>
                        <td className="py-4 px-4 text-xs font-semibold text-studio-accent-dark tabular-nums">
                          {c.extraPrice > 0 ? `+${formatVND(c.extraPrice)}` : "Miễn phí"}
                        </td>
                        <td className="py-4 px-4 font-bold text-studio-text tabular-nums">{formatVND(total)}</td>
                        <td className="py-4 px-4 text-xs font-semibold text-studio-dark tabular-nums">
                          {formatVND(deposit)}
                        </td>
                        <td className="py-4 px-6 text-right">
                          <Link
                            to={bookingUrl({ service, concept: c })}
                            className="inline-flex items-center justify-center gap-1 min-h-[40px] px-4 py-2 rounded-full bg-studio-dark hover:bg-studio-primary-hover text-white text-xs font-semibold transition-colors"
                          >
                            <span>Chọn concept</span>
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

      {/* Section 3: Quyền lợi tùy biến & linh hoạt đổi Concept */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-16 lg:pb-20">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="bg-studio-surface rounded-2xl p-6 border border-studio-border space-y-2.5">
            <span className="w-11 h-11 rounded-xl bg-studio-cream border border-studio-border text-studio-dark flex items-center justify-center">
              <Sparkles className="w-5 h-5" aria-hidden="true" />
            </span>
            <h3 className="text-base font-bold text-studio-text">Đạo cụ cơ bản miễn phí</h3>
            <p className="text-xs sm:text-sm text-studio-muted leading-relaxed">
              Hoa khô, ghế gỗ, phông giấy nhiều màu, gương đứng và phụ kiện tối giản tại Studio đều sẵn sàng phục vụ miễn phí cho concept bạn chọn.
            </p>
          </div>
          <div className="bg-studio-surface rounded-2xl p-6 border border-studio-border space-y-2.5">
            <span className="w-11 h-11 rounded-xl bg-studio-cream border border-studio-border text-studio-dark flex items-center justify-center">
              <Sliders className="w-5 h-5" aria-hidden="true" />
            </span>
            <h3 className="text-base font-bold text-studio-text">Tùy biến tone màu theo gu</h3>
            <p className="text-xs sm:text-sm text-studio-muted leading-relaxed">
              Bạn có thể gửi ảnh mẫu hoặc ghi chú mong muốn màu ảnh (trong trẻo, film ấm, tối giản) để nhiếp ảnh gia tinh chỉnh ánh sáng phù hợp.
            </p>
          </div>
          <div className="bg-studio-surface rounded-2xl p-6 border border-studio-border space-y-2.5">
            <span className="w-11 h-11 rounded-xl bg-studio-cream border border-studio-border text-studio-dark flex items-center justify-center">
              <RefreshCw className="w-5 h-5" aria-hidden="true" />
            </span>
            <h3 className="text-base font-bold text-studio-text">Linh hoạt đổi Concept trước 24h</h3>
            <p className="text-xs sm:text-sm text-studio-muted leading-relaxed">
              Nếu bạn đổi ý muốn chụp concept khác cùng gói trước giờ chụp 24 giờ, chỉ cần nhắn nhân viên để cập nhật bối cảnh phòng chụp kịp thời.
            </p>
          </div>
        </div>
      </section>

      {/* Form đăng ký tư vấn tự chọn sẵn gói và bung danh sách concept */}
      <ConsultationSection
        initialServiceId={service.id}
        sourcePage={`Danh sách Concept: ${service.name}`}
        title={`Chưa Biết Chọn Concept Nào Cho Gói ${service.name}?`}
        subtitle="Để lại thông tin bên dưới — nhân viên Bơ Studio sẽ giúp bạn chọn bối cảnh, ánh sáng và cách phối trang phục hợp gu nhất."
      />
    </div>
  );
}
