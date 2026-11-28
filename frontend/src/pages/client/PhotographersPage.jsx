import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Star, Calendar, Camera, Sparkles } from "lucide-react";
import axiosClient from "../../api/axiosClient";

export default function PhotographersPage() {
  const [photographers, setPhotographers] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    axiosClient
      .get("/api/photographers")
      .then((res) => setPhotographers(res.data?.data || []))
      .finally(() => setLoading(false));
  }, []);

  const totalExperience = photographers.reduce((sum, p) => sum + Number(p.experienceYears || 0), 0);

  return (
    <div className="min-h-screen bg-[#F4F1EA]">
      {/* Phần đầu trang Editorial đồng bộ với Trang chủ, Dịch vụ & Bộ sưu tập */}
      <section className="bg-[#FAF9F5] border-b border-[#DDD8CC]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 lg:py-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-end">
            <div className="lg:col-span-7 animate-fade-in-up">
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#3E5C3B] mb-4">
                Đội Ngũ Nghệ Sĩ
              </p>
              <h1
                className="text-4xl sm:text-5xl lg:text-[54px] font-bold text-[#1E231D] leading-[1.08] tracking-[-0.02em]"
                style={{ fontFamily: "'Playfair Display', serif" }}
              >
                Nhiếp Ảnh Gia{" "}
                <span className="text-[#3E5C3B] italic font-normal">Tại Bơ Studio</span>
              </h1>
              <p className="text-[#4F564D] mt-5 text-base sm:text-lg leading-relaxed max-w-2xl">
                Những người trực tiếp đồng hành cùng bạn trong từng khung giờ riêng tư — hướng dẫn tạo dáng tự nhiên, kiểm soát ánh sáng mềm và trực tiếp hậu kỳ bộ ảnh của bạn.
              </p>
            </div>

            <div className="lg:col-span-5 grid grid-cols-3 gap-3 pt-4 lg:pt-0 border-t lg:border-t-0 border-[#DDD8CC]">
              <div className="p-4 rounded-2xl bg-[#F4F1EA] border border-[#DDD8CC]">
                <span className="block font-serif text-2xl font-bold text-[#3E5C3B]">
                  {photographers.length || "--"}
                </span>
                <span className="text-xs text-[#4F564D] mt-1 block">Thợ ảnh cơ hữu</span>
              </div>
              <div className="p-4 rounded-2xl bg-[#F4F1EA] border border-[#DDD8CC]">
                <span className="block font-serif text-2xl font-bold text-[#3E5C3B]">
                  {totalExperience > 0 ? `${totalExperience}+` : "--"}
                </span>
                <span className="text-xs text-[#4F564D] mt-1 block">Tổng năm kinh nghiệm</span>
              </div>
              <div className="p-4 rounded-2xl bg-[#F4F1EA] border border-[#DDD8CC]">
                <span className="block font-serif text-2xl font-bold text-[#3E5C3B]">1:1</span>
                <span className="text-xs text-[#4F564D] mt-1 block">Hướng dẫn tạo dáng</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Lưới thẻ Nhiếp ảnh gia giữ chuẩn khung avatar vuông 1:1 (object-top) */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 lg:py-20">
        {loading ? (
          <div className="py-16 text-center text-sm text-[#8C9488]">Đang tải danh sách nhiếp ảnh gia...</div>
        ) : photographers.length === 0 ? (
          <div className="bg-white rounded-2xl p-12 border border-[#DDD8CC] text-center text-sm text-[#4F564D]">
            Hiện chưa có hồ sơ nhiếp ảnh gia nào.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 lg:gap-8">
            {photographers.map((p) => (
              <article
                key={p.id}
                className="group bg-white rounded-2xl overflow-hidden border border-[#DDD8CC] hover:-translate-y-0.5 transition-all duration-200 flex flex-col"
              >
                <div className="relative w-full aspect-square overflow-hidden bg-[#FAF9F5] shrink-0">
                  {p.avatarUrl ? (
                    <img
                      src={p.avatarUrl}
                      alt={p.fullName}
                      className="absolute inset-0 w-full h-full object-cover object-top group-hover:scale-[1.03] transition-transform duration-500"
                      loading="lazy"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-[#8B9E7B]/50">
                      <Camera className="w-12 h-12" />
                    </div>
                  )}
                  <span className="absolute top-3.5 left-3.5 px-3 py-1 rounded-full bg-[#FAF9F5]/95 text-[#3E5C3B] text-xs font-semibold border border-[#DDD8CC]">
                    {p.experienceYears} năm kinh nghiệm
                  </span>
                </div>

                <div className="p-6 flex-1 flex flex-col">
                  <div className="flex items-start justify-between gap-2">
                    <h2
                      className="text-2xl font-bold text-[#1E231D] leading-snug"
                      style={{ fontFamily: "'Playfair Display', serif" }}
                    >
                      {p.fullName}
                    </h2>
                    {p.reviewCount > 0 && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#FAF9F5] border border-[#DDD8CC] text-xs font-semibold text-[#1E231D] shrink-0">
                        <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                        <span>{p.avgRating}</span>
                        <span className="text-[#8C9488] font-normal">({p.reviewCount})</span>
                      </span>
                    )}
                  </div>

                  <p className="text-xs font-semibold text-[#E07A5F] mt-1.5">{p.specialty}</p>
                  <p className="text-sm text-[#4F564D] mt-3 flex-1 leading-relaxed">{p.bio}</p>

                  <div className="mt-5 pt-4 border-t border-[#DDD8CC] flex items-center justify-between gap-3">
                    <span className="text-xs text-[#8C9488]">
                      Đã phụ trách <strong className="text-[#1E231D]">{p.bookingsCount || 0}</strong> ca chụp
                    </span>
                    <Link
                      to={`/dat-lich?photographerId=${p.id}`}
                      className="inline-flex items-center justify-center gap-1.5 px-5 py-2.5 rounded-full bg-[#3E5C3B] hover:bg-[#2F462D] active:scale-[0.98] text-white text-xs font-semibold whitespace-nowrap transition-all duration-200"
                    >
                      <Calendar className="w-3.5 h-3.5 shrink-0" />
                      <span>Đặt lịch chụp</span>
                    </Link>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* Dải kết trang nền kem #FAF9F5 phân tách rõ ràng với Footer #3E5C3B */}
      <section className="bg-[#FAF9F5] border-t border-b border-[#DDD8CC] py-14 lg:py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="max-w-xl">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#8B9E7B] mb-2">
              Điều Phối Thông Minh
            </p>
            <h2
              className="text-2xl sm:text-3xl font-bold text-[#1E231D]"
              style={{ fontFamily: "'Playfair Display', serif" }}
            >
              Chưa Biết Chọn Nhiếp Ảnh Gia Nào Phù Hợp?
            </h2>
            <p className="text-sm text-[#4F564D] mt-2 leading-relaxed">
              Khi đặt lịch, bạn chỉ cần chọn chế độ <strong>Studio tự sắp xếp</strong> — hệ thống sẽ tự động phân công nhiếp ảnh gia trống lịch và phù hợp nhất với khung giờ của bạn.
            </p>
          </div>
          <div className="flex flex-wrap sm:flex-nowrap gap-3 shrink-0">
            <Link
              to="/gallery"
              className="inline-flex items-center justify-center px-6 py-3 rounded-full border border-[#3E5C3B] text-[#3E5C3B] hover:bg-[#3E5C3B] hover:text-white active:scale-[0.98] text-sm font-semibold whitespace-nowrap transition-all duration-200"
            >
              Xem bộ sưu tập
            </Link>
            <Link
              to="/dat-lich"
              className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-full bg-[#E07A5F] hover:bg-[#C8644A] active:scale-[0.98] text-white text-sm font-semibold whitespace-nowrap shadow-sm transition-all duration-200"
            >
              <Sparkles className="w-4 h-4 shrink-0" />
              <span>Để Studio tự sắp xếp</span>
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
