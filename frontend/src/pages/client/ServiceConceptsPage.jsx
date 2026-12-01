import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { MapPin, Home, Calendar, ArrowLeft, Layers, Sparkles, Clock, Check, Sun, Sliders, RefreshCw } from "lucide-react";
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
      <div className="min-h-screen bg-[#F4F1EA] py-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 animate-pulse space-y-8">
          <div className="h-4 w-72 bg-[#E5E0D5] rounded" />
          <div className="h-12 w-1/2 bg-[#E5E0D5] rounded" />
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3].map((i) => (
              <div key={i} className="bg-white rounded-2xl overflow-hidden border border-[#DDD8CC]">
                <div className="aspect-[4/5] bg-[#E5E0D5]" />
                <div className="p-5 space-y-3">
                  <div className="h-6 w-2/3 bg-[#E5E0D5] rounded" />
                  <div className="h-4 w-full bg-[#E5E0D5] rounded" />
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

  const allConcepts = service.concepts || [];
  const filteredConcepts = allConcepts.filter((c) => {
    const outdoor = isOutdoorLocation(c.location);
    if (locationFilter === "OUTDOOR" && !outdoor) return false;
    if (locationFilter === "STUDIO" && outdoor) return false;
    return true;
  });

  return (
    <div className="min-h-screen bg-[#F4F1EA]">
      {/* Phần đầu trang: Breadcrumb 3 cấp + Tóm tắt gói cha + Bộ lọc */}
      <section className="bg-[#FAF9F5] border-b border-[#DDD8CC]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-end">
            <div className="lg:col-span-7 space-y-3 animate-fade-in-up">
              <Link
                to={serviceUrl(service)}
                className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.16em] text-[#3E5C3B] hover:text-[#E07A5F] transition-colors"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Quay lại chi tiết gói {service.name}</span>
              </Link>
              <h1
                className="text-3xl sm:text-4xl lg:text-[48px] font-bold text-[#1E231D] leading-[1.1]"
                style={{ fontFamily: "'Playfair Display', serif" }}
              >
                Danh Sách Concept{" "}
                <span className="text-[#3E5C3B] italic font-normal">{service.name}</span>
              </h1>
              <p className="text-sm sm:text-base text-[#4F564D] leading-relaxed max-w-2xl">
                Chọn một concept bên dưới để xem chi tiết bối cảnh, ánh sáng, gợi ý trang phục và bộ ảnh mẫu riêng biệt của từng concept.
              </p>
            </div>

            {/* Tóm tắt thông số gói cha & lọc không gian */}
            <div className="lg:col-span-5 space-y-4 pt-4 lg:pt-0 border-t lg:border-t-0 border-[#DDD8CC]">
              <div className="p-4 rounded-2xl bg-white border border-[#DDD8CC] flex flex-wrap items-center justify-between gap-3 text-xs">
                <div>
                  <span className="text-[#8C9488] block">Giá gói cơ bản</span>
                  <span className="text-base font-bold text-[#E07A5F]">{formatVND(service.basePrice)}</span>
                </div>
                <div className="flex items-center gap-3 text-[#4F564D]">
                  <span className="inline-flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5 text-[#3E5C3B]" />
                    <span>{service.duration}</span>
                  </span>
                  <span className="inline-flex items-center gap-1 text-[#3E5C3B] font-semibold">
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>{service.includedRetouchCount ?? 10} ảnh chỉnh sửa</span>
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                {[
                  { id: "ALL", label: `Tất cả (${allConcepts.length})` },
                  { id: "STUDIO", label: "Tại Studio" },
                  { id: "OUTDOOR", label: "Ngoại cảnh" },
                ].map((loc) => (
                  <button
                    key={loc.id}
                    type="button"
                    onClick={() => setLocationFilter(loc.id)}
                    className={`px-4 py-2 rounded-full text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                      locationFilter === loc.id
                        ? "bg-[#3E5C3B] text-white shadow-sm"
                        : "bg-white border border-[#DDD8CC] text-[#4F564D] hover:border-[#8B9E7B]"
                    }`}
                  >
                    {loc.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Lưới Danh sách Concept thuộc gói */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 lg:py-20">
        {filteredConcepts.length === 0 ? (
          <div className="bg-white rounded-2xl p-12 border border-[#DDD8CC] text-center space-y-4">
            <Layers className="w-8 h-8 text-[#8B9E7B] mx-auto" />
            <p className="text-sm text-[#4F564D]">
              {allConcepts.length === 0
                ? "Gói dịch vụ này hiện chưa có concept cố định — bạn có thể đặt lịch tự do để nhân viên tư vấn ý tưởng riêng."
                : "Không có concept nào thuộc bộ lọc địa điểm này."}
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3">
              {allConcepts.length > 0 && (
                <button
                  type="button"
                  onClick={() => setLocationFilter("ALL")}
                  className="px-5 py-2.5 rounded-full border border-[#3E5C3B] text-[#3E5C3B] hover:bg-[#3E5C3B] hover:text-white text-xs font-semibold cursor-pointer"
                >
                  Xem tất cả concept của gói
                </button>
              )}
              <Link
                to={`/dat-lich?serviceId=${service.id}`}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-[#E07A5F] hover:bg-[#C8644A] text-white text-xs font-semibold"
              >
                <Calendar className="w-3.5 h-3.5" />
                <span>Đặt lịch gói này</span>
              </Link>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 lg:gap-8">
            {filteredConcepts.map((concept) => {
              const outdoor = isOutdoorLocation(concept.location);
              const totalWithConcept = Number(service.basePrice || 0) + Number(concept.extraPrice || 0);

              return (
                <article
                  key={concept.id}
                  className="group bg-white rounded-2xl overflow-hidden border border-[#DDD8CC] hover:-translate-y-0.5 transition-all duration-200 flex flex-col"
                >
                  <Link
                    to={conceptUrl(concept, service.slug)}
                    className="relative aspect-[4/5] bg-[#FAF9F5] overflow-hidden shrink-0 block"
                  >
                    <img
                      src={concept.imageUrl}
                      alt={concept.name}
                      className="absolute inset-0 w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-500"
                      loading="lazy"
                    />
                    <span
                      className={`absolute top-3.5 left-3.5 inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-semibold border backdrop-blur-sm ${
                        outdoor
                          ? "bg-[#E07A5F]/90 text-white border-[#E07A5F]"
                          : "bg-[#FAF9F5]/95 text-[#3E5C3B] border-[#DDD8CC]"
                      }`}
                    >
                      {outdoor ? <MapPin className="w-3 h-3" /> : <Home className="w-3 h-3" />}
                      <span>{outdoor ? "Ngoại cảnh" : "Tại Studio"}</span>
                    </span>
                  </Link>

                  <div className="p-6 flex-1 flex flex-col">
                    <Link to={conceptUrl(concept, service.slug)}>
                      <h2
                        className="text-2xl font-bold text-[#1E231D] group-hover:text-[#3E5C3B] transition-colors leading-snug"
                        style={{ fontFamily: "'Playfair Display', serif" }}
                      >
                        {concept.name}
                      </h2>
                    </Link>

                    <p className="text-xs text-[#3E5C3B] font-medium mt-1.5 inline-flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 text-[#8B9E7B] shrink-0" />
                      <span>{concept.location}</span>
                    </p>

                    <p className="text-sm text-[#4F564D] mt-3 line-clamp-3 flex-1 leading-relaxed">
                      {concept.description}
                    </p>

                    <div className="mt-5 pt-4 border-t border-[#DDD8CC] space-y-3">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-[#8C9488]">
                          Phụ thu:{" "}
                          <strong className="text-[#E07A5F]">
                            {concept.extraPrice > 0 ? `+${formatVND(concept.extraPrice)}` : "Miễn phí"}
                          </strong>
                        </span>
                        <span className="text-[#4F564D]">
                          Tổng dự kiến: <strong className="text-[#1E231D]">{formatVND(totalWithConcept)}</strong>
                        </span>
                      </div>

                      <div className="flex items-center gap-2">
                        <Link
                          to={conceptUrl(concept, service.slug)}
                          className="flex-1 text-center px-4 py-2.5 rounded-full border border-[#3E5C3B] text-[#3E5C3B] hover:bg-[#3E5C3B] hover:text-white text-xs font-semibold whitespace-nowrap transition-colors"
                        >
                          Xem chi tiết concept
                        </Link>
                        <Link
                          to={bookingUrl({ service, concept })}
                          className="inline-flex items-center justify-center gap-1 px-4 py-2.5 rounded-full bg-[#E07A5F] hover:bg-[#C8644A] text-white text-xs font-semibold whitespace-nowrap transition-colors"
                        >
                          <Calendar className="w-3.5 h-3.5" />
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
      <section className="bg-[#3E5C3B] text-white py-16 lg:py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-10">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#B8CABA] mb-2">
                Gợi Ý Lựa Chọn Bối Cảnh
              </p>
              <h2
                className="text-2xl sm:text-3xl lg:text-4xl font-bold text-white"
                style={{ fontFamily: "'Playfair Display', serif" }}
              >
                Nên Chọn Concept Tại Studio Hay Ngoại Cảnh?
              </h2>
            </div>
            <p className="text-xs sm:text-sm text-[#FAF9F5]/80 max-w-md">
              Tùy vào phong cách bạn yêu thích và thời điểm chụp, mỗi không gian đều mang lại chất lượng ánh sáng và cảm xúc riêng.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="p-6 sm:p-8 rounded-2xl bg-white/10 border border-white/15 space-y-4">
              <div className="flex items-center gap-3">
                <span className="w-10 h-10 rounded-xl bg-[#FAF9F5] text-[#3E5C3B] flex items-center justify-center shrink-0">
                  <Home className="w-5 h-5" />
                </span>
                <div>
                  <h3
                    className="text-xl font-bold text-white"
                    style={{ fontFamily: "'Playfair Display', serif" }}
                  >
                    Concept Tại Bơ Studio
                  </h3>
                  <p className="text-xs text-[#B8CABA]">3 phòng chụp độc lập · Set up linh hoạt</p>
                </div>
              </div>
              <ul className="space-y-2.5 text-sm text-[#FAF9F5]/90">
                <li className="flex items-start gap-2.5">
                  <Check className="w-4 h-4 text-[#B8CABA] shrink-0 mt-0.5" />
                  <span>Chủ động 100% ánh sáng và nhiệt độ điều hòa, không bị ảnh hưởng bởi nắng gắt hay mưa.</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <Check className="w-4 h-4 text-[#B8CABA] shrink-0 mt-0.5" />
                  <span>Không gian kín đáo, có phòng thay đồ và gương đèn riêng — thoải mái cho người lần đầu chụp.</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <Check className="w-4 h-4 text-[#B8CABA] shrink-0 mt-0.5" />
                  <span>Không tốn thời gian di chuyển, dễ thay đổi 2 – 3 bộ trang phục ngay trong ca chụp.</span>
                </li>
              </ul>
            </div>

            <div className="p-6 sm:p-8 rounded-2xl bg-white/10 border border-white/15 space-y-4">
              <div className="flex items-center gap-3">
                <span className="w-10 h-10 rounded-xl bg-[#E07A5F] text-white flex items-center justify-center shrink-0">
                  <Sun className="w-5 h-5" />
                </span>
                <div>
                  <h3
                    className="text-xl font-bold text-white"
                    style={{ fontFamily: "'Playfair Display', serif" }}
                  >
                    Concept Ngoại Cảnh Hà Nội
                  </h3>
                  <p className="text-xs text-[#B8CABA]">Phố Cổ · Hồ Tây · Công viên &amp; Vườn hoa</p>
                </div>
              </div>
              <ul className="space-y-2.5 text-sm text-[#FAF9F5]/90">
                <li className="flex items-start gap-2.5">
                  <Check className="w-4 h-4 text-[#E07A5F] shrink-0 mt-0.5" />
                  <span>Không gian mở tự nhiên giàu chiều sâu, đặc biệt đẹp vào nắng sớm (08:30) hoặc hoàng hôn (15:30).</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <Check className="w-4 h-4 text-[#E07A5F] shrink-0 mt-0.5" />
                  <span>Dễ bắt những khoảnh khắc dạo bước, tương tác tự nhiên cho cặp đôi, áo dài và nhóm bạn.</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <Check className="w-4 h-4 text-[#E07A5F] shrink-0 mt-0.5" />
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
          <div className="bg-white rounded-2xl border border-[#DDD8CC] overflow-hidden">
            <div className="p-6 sm:p-8 border-b border-[#DDD8CC] flex flex-col sm:flex-row sm:items-end justify-between gap-3">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#8B9E7B] mb-1.5">
                  Chi Phí Minh Bạch
                </p>
                <h2
                  className="text-2xl sm:text-3xl font-bold text-[#1E231D]"
                  style={{ fontFamily: "'Playfair Display', serif" }}
                >
                  Bảng Tính Nhanh Chi Phí Từng Concept
                </h2>
              </div>
              <p className="text-xs text-[#4F564D]">
                Đã cộng sẵn giá gói cơ bản ({formatVND(service.basePrice)}) + phụ thu từng concept.
              </p>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse min-w-[700px]">
                <thead>
                  <tr className="bg-[#FAF9F5] border-b border-[#DDD8CC] text-[11px] uppercase tracking-wider text-[#4F564D]">
                    <th className="py-4 px-6 font-semibold">Tên Concept</th>
                    <th className="py-4 px-4 font-semibold">Địa điểm</th>
                    <th className="py-4 px-4 font-semibold">Phụ thu Concept</th>
                    <th className="py-4 px-4 font-semibold">Tổng dự kiến</th>
                    <th className="py-4 px-4 font-semibold">Cọc giữ ca 30%</th>
                    <th className="py-4 px-6 text-right font-semibold">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#DDD8CC]/70 text-sm">
                  {allConcepts.map((c) => {
                    const total = Number(service.basePrice || 0) + Number(c.extraPrice || 0);
                    const deposit = calculateDeposit(total);
                    return (
                      <tr key={c.id} className="hover:bg-[#FAF9F5]/80 transition-colors">
                        <td className="py-4 px-6">
                          <Link
                            to={conceptUrl(c, service.slug)}
                            className="font-bold text-[#1E231D] hover:text-[#3E5C3B]"
                          >
                            {c.name}
                          </Link>
                        </td>
                        <td className="py-4 px-4 text-xs text-[#4F564D]">{c.location}</td>
                        <td className="py-4 px-4 text-xs font-semibold text-[#E07A5F]">
                          {c.extraPrice > 0 ? `+${formatVND(c.extraPrice)}` : "Miễn phí"}
                        </td>
                        <td className="py-4 px-4 font-bold text-[#1E231D]">{formatVND(total)}</td>
                        <td className="py-4 px-4 text-xs font-semibold text-[#3E5C3B]">{formatVND(deposit)}</td>
                        <td className="py-4 px-6 text-right">
                          <Link
                            to={bookingUrl({ service, concept: c })}
                            className="inline-flex items-center px-4 py-1.5 rounded-full bg-[#3E5C3B] hover:bg-[#2F462D] text-white text-xs font-semibold transition-colors"
                          >
                            Chọn concept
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
          <div className="bg-white rounded-2xl p-6 border border-[#DDD8CC] space-y-2.5">
            <span className="w-10 h-10 rounded-xl bg-[#F4F1EA] border border-[#DDD8CC] text-[#3E5C3B] flex items-center justify-center">
              <Sparkles className="w-5 h-5" />
            </span>
            <h3 className="text-base font-bold text-[#1E231D]">Đạo cụ cơ bản miễn phí</h3>
            <p className="text-xs sm:text-sm text-[#4F564D] leading-relaxed">
              Hoa khô, ghế gỗ, phông giấy nhiều màu, gương đứng và phụ kiện tối giản tại Studio đều sẵn sàng phục vụ miễn phí cho concept bạn chọn.
            </p>
          </div>
          <div className="bg-white rounded-2xl p-6 border border-[#DDD8CC] space-y-2.5">
            <span className="w-10 h-10 rounded-xl bg-[#F4F1EA] border border-[#DDD8CC] text-[#3E5C3B] flex items-center justify-center">
              <Sliders className="w-5 h-5" />
            </span>
            <h3 className="text-base font-bold text-[#1E231D]">Tùy biến tone màu theo gu</h3>
            <p className="text-xs sm:text-sm text-[#4F564D] leading-relaxed">
              Bạn có thể gửi ảnh mẫu hoặc ghi chú mong muốn màu ảnh (trong trẻo, film ấm, tối giản) để nhiếp ảnh gia tinh chỉnh ánh sáng phù hợp.
            </p>
          </div>
          <div className="bg-white rounded-2xl p-6 border border-[#DDD8CC] space-y-2.5">
            <span className="w-10 h-10 rounded-xl bg-[#F4F1EA] border border-[#DDD8CC] text-[#3E5C3B] flex items-center justify-center">
              <RefreshCw className="w-5 h-5" />
            </span>
            <h3 className="text-base font-bold text-[#1E231D]">Linh hoạt đổi Concept trước 24h</h3>
            <p className="text-xs sm:text-sm text-[#4F564D] leading-relaxed">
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
