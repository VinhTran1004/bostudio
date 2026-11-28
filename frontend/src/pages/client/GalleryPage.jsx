import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Link } from "react-router-dom";
import axiosClient from "../../api/axiosClient";
import { formatVND } from "../../utils/format";
import { X, MapPin, Home, Calendar, Camera } from "lucide-react";

function isOutdoorLocation(location) {
  if (!location) return false;
  const s = String(location).toLowerCase();
  return s.includes("ngoại cảnh") || s.includes("ngoai canh") || s.includes("outdoor");
}

export default function GalleryPage() {
  const [concepts, setConcepts] = useState([]);
  const [services, setServices] = useState([]);
  const [selectedServiceId, setSelectedServiceId] = useState("ALL");
  const [locationFilter, setLocationFilter] = useState("ALL"); // "ALL" | "STUDIO" | "OUTDOOR"
  const [loading, setLoading] = useState(true);
  const [lightboxConcept, setLightboxConcept] = useState(null);

  useEffect(() => {
    Promise.all([axiosClient.get("/api/concepts"), axiosClient.get("/api/services")])
      .then(([conRes, svcRes]) => {
        setConcepts(conRes.data?.data || []);
        setServices(svcRes.data?.data || []);
      })
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (!lightboxConcept) return undefined;
    const onKey = (e) => {
      if (e.key === "Escape") setLightboxConcept(null);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [lightboxConcept]);

  const filtered = concepts.filter((c) => {
    if (selectedServiceId !== "ALL" && c.serviceId !== selectedServiceId) return false;
    if (locationFilter === "OUTDOOR" && !isOutdoorLocation(c.location)) return false;
    if (locationFilter === "STUDIO" && isOutdoorLocation(c.location)) return false;
    return true;
  });

  return (
    <div className="min-h-screen bg-[#F4F1EA]">
      {/* Phần đầu trang Editorial: đồng bộ ngôn ngữ thiết kế với Trang chủ & Trang Dịch vụ */}
      <section className="bg-[#FAF9F5] border-b border-[#DDD8CC]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 lg:py-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-end">
            <div className="lg:col-span-7 animate-fade-in-up">
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#3E5C3B] mb-4">
                Bộ Sưu Tập Ý Tưởng
              </p>
              <h1
                className="text-4xl sm:text-5xl lg:text-[54px] font-bold text-[#1E231D] leading-[1.08] tracking-[-0.02em]"
                style={{ fontFamily: "'Playfair Display', serif" }}
              >
                Thư Viện Concept{" "}
                <span className="text-[#3E5C3B] italic font-normal">Bơ Studio</span>
              </h1>
              <p className="text-[#4F564D] mt-5 text-base sm:text-lg leading-relaxed max-w-2xl">
                Tuyển chọn các bối cảnh ánh sáng tự nhiên tại Studio và ngoại cảnh Hà Nội. Bấm vào từng khung hình để xem chi tiết địa điểm, phụ thu và đặt lịch trực tiếp.
              </p>
            </div>

            <div className="lg:col-span-5 flex flex-col gap-3 pt-4 lg:pt-0 border-t lg:border-t-0 border-[#DDD8CC]">
              <span className="text-[11px] font-semibold uppercase tracking-widest text-[#8C9488]">
                Lọc theo bối cảnh ({filtered.length} concept)
              </span>
              <div className="flex flex-wrap gap-2">
                {[
                  { id: "ALL", label: "Tất cả địa điểm" },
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

          {/* Thanh lọc theo Gói dịch vụ */}
          <div className="mt-8 pt-6 border-t border-[#DDD8CC] flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setSelectedServiceId("ALL")}
              className={`px-5 py-2.5 rounded-full text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                selectedServiceId === "ALL"
                  ? "bg-[#E07A5F] text-white shadow-sm"
                  : "bg-white border border-[#DDD8CC] text-[#4F564D] hover:border-[#8B9E7B]"
              }`}
            >
              Tất cả gói ({concepts.length})
            </button>
            {services.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setSelectedServiceId(s.id)}
                className={`px-5 py-2.5 rounded-full text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                  selectedServiceId === s.id
                    ? "bg-[#E07A5F] text-white shadow-sm"
                    : "bg-white border border-[#DDD8CC] text-[#4F564D] hover:border-[#8B9E7B]"
                }`}
              >
                {s.name}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Lưới ảnh Editorial thẳng hàng chuẩn tỷ lệ 4:5 */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 lg:py-20">
        {loading ? (
          <div className="py-16 text-center text-sm text-[#8C9488]">Đang tải thư viện concept...</div>
        ) : filtered.length === 0 ? (
          <div className="bg-white rounded-2xl p-12 border border-[#DDD8CC] text-center space-y-3">
            <Camera className="w-8 h-8 text-[#8B9E7B] mx-auto" />
            <p className="text-sm text-[#4F564D]">Không tìm thấy concept nào khớp với bộ lọc hiện tại.</p>
            <button
              type="button"
              onClick={() => {
                setSelectedServiceId("ALL");
                setLocationFilter("ALL");
              }}
              className="px-5 py-2.5 rounded-full border border-[#3E5C3B] text-[#3E5C3B] hover:bg-[#3E5C3B] hover:text-white text-xs font-semibold transition-colors cursor-pointer"
            >
              Xem lại toàn bộ bộ sưu tập
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 lg:gap-8">
            {filtered.map((c) => {
              const outdoor = isOutdoorLocation(c.location);
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setLightboxConcept(c)}
                  className="group text-left bg-white rounded-2xl overflow-hidden border border-[#DDD8CC] hover:-translate-y-0.5 transition-all duration-200 flex flex-col cursor-pointer"
                >
                  <div className="relative w-full aspect-[4/5] bg-[#FAF9F5] overflow-hidden shrink-0">
                    <img
                      src={c.imageUrl}
                      alt={c.name}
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
                  </div>

                  <div className="p-5 flex-1 flex flex-col justify-between gap-3 w-full">
                    <div>
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-[#8B9E7B] block mb-1">
                        {c.serviceName}
                      </span>
                      <h2
                        className="text-xl font-bold text-[#1E231D] group-hover:text-[#3E5C3B] transition-colors leading-snug"
                        style={{ fontFamily: "'Playfair Display', serif" }}
                      >
                        {c.name}
                      </h2>
                    </div>

                    <div className="pt-3 border-t border-[#DDD8CC] flex items-center justify-between gap-2 text-xs">
                      <span className="text-[#4F564D] truncate">{c.location}</span>
                      <span className="font-bold text-[#E07A5F] whitespace-nowrap">
                        {c.extraPrice > 0 ? `+${formatVND(c.extraPrice)}` : "Miễn phí"}
                      </span>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* Dải kết trang nền kem #FAF9F5 phân tách rõ ràng với Footer #3E5C3B */}
      <section className="bg-[#FAF9F5] border-t border-b border-[#DDD8CC] py-14 lg:py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="max-w-xl">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#8B9E7B] mb-2">
              Tư Vấn Ý Tưởng Riêng
            </p>
            <h2
              className="text-2xl sm:text-3xl font-bold text-[#1E231D]"
              style={{ fontFamily: "'Playfair Display', serif" }}
            >
              Muốn Chụp Theo Ý Tưởng Của Riêng Bạn?
            </h2>
            <p className="text-sm text-[#4F564D] mt-2 leading-relaxed">
              Bạn có thể chọn chế độ tư vấn concept tự do khi đặt lịch để nhiếp ảnh gia lên bố cục ánh sáng và trang phục riêng theo cá tính của bạn.
            </p>
          </div>
          <div className="flex flex-wrap sm:flex-nowrap gap-3 shrink-0">
            <Link
              to="/dich-vu"
              className="inline-flex items-center justify-center px-6 py-3 rounded-full border border-[#3E5C3B] text-[#3E5C3B] hover:bg-[#3E5C3B] hover:text-white active:scale-[0.98] text-sm font-semibold whitespace-nowrap transition-all duration-200"
            >
              Xem bảng giá
            </Link>
            <Link
              to="/dat-lich"
              className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-full bg-[#E07A5F] hover:bg-[#C8644A] active:scale-[0.98] text-white text-sm font-semibold whitespace-nowrap shadow-sm transition-all duration-200"
            >
              <Calendar className="w-4 h-4 shrink-0" />
              <span>Đặt lịch chụp ngay</span>
            </Link>
          </div>
        </div>
      </section>

      {/* Lightbox Portal z-[9999] không bị Navbar che */}
      {lightboxConcept &&
        createPortal(
          <div
            className="fixed inset-0 z-[9999] bg-black/85 backdrop-blur-sm flex items-center justify-center p-4"
            onClick={() => setLightboxConcept(null)}
            role="dialog"
            aria-modal="true"
          >
            <div
              className="bg-white rounded-3xl max-w-4xl w-full overflow-hidden grid grid-cols-1 md:grid-cols-12 shadow-2xl border border-[#DDD8CC]"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="md:col-span-6 relative aspect-[4/5] md:aspect-auto md:min-h-[460px] bg-[#FAF9F5]">
                <img
                  src={lightboxConcept.imageUrl}
                  alt={lightboxConcept.name}
                  className="absolute inset-0 w-full h-full object-cover"
                />
              </div>

              <div className="md:col-span-6 p-6 sm:p-8 flex flex-col justify-between gap-6">
                <div className="space-y-4">
                  <div className="flex items-start justify-between gap-3">
                    <span className="text-xs font-semibold uppercase tracking-wider text-[#8B9E7B]">
                      {lightboxConcept.serviceName}
                    </span>
                    <button
                      type="button"
                      onClick={() => setLightboxConcept(null)}
                      className="w-8 h-8 rounded-full hover:bg-[#F4F1EA] flex items-center justify-center text-[#4F564D] cursor-pointer"
                      aria-label="Đóng xem trước"
                    >
                      <X className="w-5 h-5" />
                    </button>
                  </div>

                  <h3
                    className="text-2xl sm:text-3xl font-bold text-[#1E231D] leading-snug"
                    style={{ fontFamily: "'Playfair Display', serif" }}
                  >
                    {lightboxConcept.name}
                  </h3>

                  <p className="text-xs font-semibold text-[#3E5C3B] inline-flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-[#8B9E7B]" />
                    <span>{lightboxConcept.location}</span>
                  </p>

                  <p className="text-sm text-[#4F564D] leading-relaxed">{lightboxConcept.description}</p>

                  <div className="p-4 rounded-2xl bg-[#FAF9F5] border border-[#DDD8CC] flex items-center justify-between text-sm">
                    <span className="text-[#4F564D]">Phụ thu concept:</span>
                    <span className="font-bold text-[#E07A5F]">
                      {lightboxConcept.extraPrice > 0
                        ? `+${formatVND(lightboxConcept.extraPrice)}`
                        : "Đã bao gồm trong gói"}
                    </span>
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row gap-2.5 pt-2">
                  <Link
                    to={`/dich-vu/${lightboxConcept.serviceId}/concept/${lightboxConcept.id}`}
                    className="flex-1 py-3 px-5 rounded-full border border-[#3E5C3B] text-[#3E5C3B] hover:bg-[#3E5C3B] hover:text-white text-xs sm:text-sm font-semibold text-center whitespace-nowrap transition-colors"
                  >
                    Xem chi tiết
                  </Link>
                  <Link
                    to={`/dat-lich?serviceId=${lightboxConcept.serviceId}&conceptId=${lightboxConcept.id}`}
                    className="flex-1 py-3 px-5 rounded-full bg-[#E07A5F] hover:bg-[#C8644A] text-white text-xs sm:text-sm font-semibold text-center whitespace-nowrap transition-colors"
                  >
                    Đặt lịch Concept này
                  </Link>
                </div>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
