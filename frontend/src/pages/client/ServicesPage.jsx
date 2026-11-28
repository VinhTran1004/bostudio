import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Camera, Clock, Sparkles, Star, Calendar, ShieldCheck, Layers } from "lucide-react";
import axiosClient from "../../api/axiosClient";
import { formatVND } from "../../utils/format";

const TRANSPARENCY_STEPS = [
  {
    step: "01",
    title: "Cọc 30% giữ phòng chụp riêng",
    desc: "Xác nhận giữ chỗ tức thì qua mã VietQR tự động điền số tiền. Hệ thống điều phối tối đa 2 phòng chụp riêng biệt mỗi khung giờ, không ghép khách.",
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
      {/* Phần đầu trang Editorial: căn lề trái-phải cân đối, nêu rõ thông tin thực tế */}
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
                Chi phí niêm yết rõ ràng theo từng gói chụp — đã bao gồm thời lượng chụp riêng tư, định mức ảnh chỉnh sửa hậu kỳ và quyền truy cập Cổng duyệt ảnh trực tuyến.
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
          <div className="py-16 text-center text-sm text-[#8C9488]">Đang tải danh sách gói dịch vụ...</div>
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

              return (
                <article
                  key={service.id}
                  className="group bg-white rounded-2xl overflow-hidden border border-[#DDD8CC] hover:-translate-y-0.5 transition-all duration-200"
                >
                  <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch">
                    {/* Khung ảnh gói chụp */}
                    <div
                      className={`lg:col-span-5 relative aspect-[4/3] lg:aspect-auto lg:min-h-[380px] bg-[#FAF9F5] overflow-hidden ${
                        isReversed ? "lg:order-2" : "lg:order-1"
                      }`}
                    >
                      {service.imageUrl ? (
                        <img
                          src={service.imageUrl}
                          alt={service.name}
                          className="absolute inset-0 w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-500"
                          loading="lazy"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-[#8B9E7B]/50">
                          <Camera className="w-12 h-12" />
                        </div>
                      )}
                      <span className="absolute top-4 left-4 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FAF9F5]/95 text-[#3E5C3B] text-xs font-semibold border border-[#DDD8CC]">
                        <Clock className="w-3.5 h-3.5" />
                        <span>{service.duration}</span>
                      </span>
                    </div>

                    {/* Khung thông tin chi tiết & giá */}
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
                          <p className="text-sm sm:text-base text-[#4F564D] mt-2.5 leading-relaxed">
                            {service.description}
                          </p>
                        </div>

                        {/* Thông số quyền lợi thực tế từ CSDL */}
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
                          <div className="p-3.5 rounded-xl bg-[#FAF9F5] border border-[#DDD8CC]">
                            <span className="text-[11px] uppercase tracking-wider text-[#8C9488] block">
                              Thời lượng
                            </span>
                            <span className="text-sm font-semibold text-[#1E231D] mt-0.5 inline-flex items-center gap-1.5">
                              <Clock className="w-3.5 h-3.5 text-[#3E5C3B]" />
                              {service.duration}
                            </span>
                          </div>
                          <div className="p-3.5 rounded-xl bg-[#FAF9F5] border border-[#DDD8CC]">
                            <span className="text-[11px] uppercase tracking-wider text-[#8C9488] block">
                              Chỉnh sửa miễn phí
                            </span>
                            <span className="text-sm font-semibold text-[#3E5C3B] mt-0.5 inline-flex items-center gap-1.5">
                              <Sparkles className="w-3.5 h-3.5" />
                              {service.includedRetouchCount ?? 10} ảnh hậu kỳ
                            </span>
                          </div>
                          <div className="p-3.5 rounded-xl bg-[#FAF9F5] border border-[#DDD8CC]">
                            <span className="text-[11px] uppercase tracking-wider text-[#8C9488] block">
                              Chỉnh sửa thêm
                            </span>
                            <span className="text-sm font-semibold text-[#1E231D] mt-0.5 block">
                              +{formatVND(service.extraRetouchPrice ?? 50000)}/ảnh
                            </span>
                          </div>
                        </div>

                        {/* Danh sách Concept đi kèm */}
                        {concepts.length > 0 && (
                          <div className="pt-1">
                            <p className="text-xs font-semibold text-[#4F564D] mb-2 inline-flex items-center gap-1.5">
                              <Layers className="w-3.5 h-3.5 text-[#8B9E7B]" />
                              <span>{concepts.length} concept gợi ý trong gói:</span>
                            </p>
                            <div className="flex flex-wrap gap-2">
                              {concepts.slice(0, 4).map((c) => (
                                <Link
                                  key={c.id}
                                  to={`/dich-vu/${service.id}/concept/${c.id}`}
                                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#F4F1EA] hover:bg-[#8B9E7B]/20 border border-[#DDD8CC] text-xs font-medium text-[#1E231D] transition-colors"
                                >
                                  <span>{c.name}</span>
                                  {c.extraPrice > 0 && (
                                    <span className="text-[#E07A5F] font-semibold">+{formatVND(c.extraPrice)}</span>
                                  )}
                                </Link>
                              ))}
                            </div>
                          </div>
                        )}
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
                            to={`/dich-vu/${service.id}`}
                            className="inline-flex items-center justify-center px-6 py-3 rounded-full border border-[#3E5C3B] text-[#3E5C3B] hover:bg-[#3E5C3B] hover:text-white active:scale-[0.98] text-xs sm:text-sm font-semibold whitespace-nowrap transition-all duration-200"
                          >
                            Xem chi tiết
                          </Link>
                          <Link
                            to={`/dat-lich?serviceId=${service.id}`}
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

      {/* Dải Chính Sách Minh Bạch (nền kem #FAF9F5 phân tách rõ ràng với Footer xanh rêu #3E5C3B) */}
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
