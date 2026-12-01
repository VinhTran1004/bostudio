import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Star, Calendar, Camera, Sparkles, Check, Award, Clock, ShieldCheck, CalendarCheck2 } from "lucide-react";
import axiosClient from "../../api/axiosClient";
import { PHOTOGRAPHER_STANDARDS } from "../../data/studioShowcase";
import { bookingUrl } from "../../utils/routes";
import ConsultationSection from "../../components/common/ConsultationSection";

const TEAM_COMMITMENTS = [
  {
    Icon: Clock,
    badge: "5 khung giờ / ngày",
    title: "1 Nhiếp Ảnh Gia — 1 Ca Chụp Duy Nhất",
    desc: "Mỗi khung giờ từ 08:30 đến 20:00, một nhiếp ảnh gia chỉ phụ trách duy nhất một khách hàng/nhóm, tuyệt đối không nhận ghép show hay cắt ngắn thời lượng.",
  },
  {
    Icon: CalendarCheck2,
    badge: "Đồng bộ thời gian thực",
    title: "Lịch Nghỉ Phép & Thời Gian Đệm Ngoại Cảnh",
    desc: "Lịch nghỉ phép của từng nhiếp ảnh gia và khoảng thời gian đệm di chuyển sau các ca ngoại cảnh được đồng bộ trực tiếp lên trang đặt lịch để tránh trùng ca.",
  },
  {
    Icon: ShieldCheck,
    badge: "Cam kết dự phòng",
    title: "Đảm Bảo Nhân Sự Ngang Bậc Khi Bất Khả Kháng",
    desc: "Nếu phát sinh sự cố sức khỏe đột xuất, Bơ Studio thông báo sớm và bố trí nhiếp ảnh gia cùng phong cách — hoặc hỗ trợ bạn dời lịch miễn phí theo mong muốn.",
  },
];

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
      {/* Phần đầu trang Editorial */}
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

      {/* Lưới thẻ Nhiếp ảnh gia */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 lg:py-20">
        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 lg:gap-8 animate-pulse">
            {[1, 2, 3].map((i) => (
              <div key={i} className="bg-white rounded-2xl overflow-hidden border border-[#DDD8CC]">
                <div className="aspect-square bg-[#E5E0D5]" />
                <div className="p-6 space-y-3">
                  <div className="h-6 w-1/2 bg-[#E5E0D5] rounded" />
                  <div className="h-4 w-3/4 bg-[#E5E0D5] rounded" />
                  <div className="h-14 w-full bg-[#E5E0D5] rounded" />
                </div>
              </div>
            ))}
          </div>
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
                      </span>
                    )}
                  </div>

                  <p className="text-sm text-[#4F564D] mt-3 flex-1 leading-relaxed">{p.bio}</p>

                  <div className="mt-5 pt-4 border-t border-[#DDD8CC] flex items-center justify-between gap-3">
                    <span className="text-xs font-medium text-[#4F564D]">
                      Hướng dẫn tạo dáng 1:1
                    </span>
                    <Link
                      to={bookingUrl({ photographer: p })}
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

      {/* Quy chuẩn làm việc & đồng hành 1:1 */}
      <section className="bg-[#3E5C3B] text-white py-16 lg:py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-10">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#B8CABA] mb-2">
                Tiêu Chuẩn Tác Nghiệp
              </p>
              <h2
                className="text-2xl sm:text-3xl lg:text-4xl font-bold text-white"
                style={{ fontFamily: "'Playfair Display', serif" }}
              >
                Cách Đội Ngũ Bơ Studio Đồng Hành Trong Mỗi Ca Chụp
              </h2>
            </div>
            <span className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white/10 border border-white/15 text-xs font-semibold text-[#FAF9F5] self-start md:self-auto">
              <Award className="w-4 h-4 text-[#B8CABA]" />
              <span>100% nhiếp ảnh gia cơ hữu tại Studio</span>
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {PHOTOGRAPHER_STANDARDS.map((item) => (
              <div key={item.step} className="p-6 rounded-2xl bg-white/10 border border-white/15 space-y-2.5">
                <span className="text-xs font-mono font-bold tracking-widest text-[#B8CABA] block">
                  {item.step}
                </span>
                <h3 className="text-base font-bold text-white leading-snug">{item.title}</h3>
                <p className="text-xs sm:text-sm text-[#FAF9F5]/85 leading-relaxed">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Bảng gợi ý chọn nhiếp ảnh gia theo nhu cầu */}
      {!loading && photographers.length > 0 && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-20">
          <div className="bg-white rounded-2xl border border-[#DDD8CC] overflow-hidden">
            <div className="p-6 sm:p-8 border-b border-[#DDD8CC] flex flex-col sm:flex-row sm:items-end justify-between gap-3">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#8B9E7B] mb-1.5">
                  Chọn Đúng Gu Chụp
                </p>
                <h2
                  className="text-2xl sm:text-3xl font-bold text-[#1E231D]"
                  style={{ fontFamily: "'Playfair Display', serif" }}
                >
                  Gợi Ý Nhiếp Ảnh Gia Theo Phong Cách
                </h2>
              </div>
              <p className="text-xs text-[#4F564D]">
                Lịch rảnh và ngày nghỉ phép của từng nhiếp ảnh gia được cập nhật tự động khi bạn đặt lịch.
              </p>
            </div>

            <div className="divide-y divide-[#DDD8CC]/70">
              {photographers.map((p) => (
                <div
                  key={p.id}
                  className="p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4 hover:bg-[#FAF9F5]/80 transition-colors"
                >
                  <div className="flex items-center gap-4 min-w-0">
                    {p.avatarUrl ? (
                      <img
                        src={p.avatarUrl}
                        alt={p.fullName}
                        className="w-12 h-12 rounded-xl object-cover object-top border border-[#DDD8CC] shrink-0"
                        loading="lazy"
                      />
                    ) : (
                      <div className="w-12 h-12 rounded-xl bg-[#F4F1EA] flex items-center justify-center text-[#3E5C3B] shrink-0">
                        <Camera className="w-5 h-5" />
                      </div>
                    )}
                    <div className="min-w-0">
                      <h3 className="font-bold text-base text-[#1E231D]">{p.fullName}</h3>
                      <p className="text-xs text-[#4F564D] mt-0.5">{p.specialty}</p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-3 md:gap-5">
                    <span className="inline-flex items-center gap-1.5 text-xs text-[#4F564D]">
                      <Check className="w-3.5 h-3.5 text-[#3E5C3B]" />
                      <span>Đánh giá {p.avgRating || 5}/5 · Hướng dẫn 1:1</span>
                    </span>
                    <Link
                      to={bookingUrl({ photographer: p })}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-[#3E5C3B] text-[#3E5C3B] hover:bg-[#3E5C3B] hover:text-white text-xs font-semibold whitespace-nowrap transition-colors"
                    >
                      <Calendar className="w-3.5 h-3.5" />
                      <span>Đặt lịch với {p.fullName}</span>
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Lịch làm việc, Điều phối & Cam kết nhân sự */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-16 lg:pb-20">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#8B9E7B] mb-2">
              Nguyên Tắc Vận Hành Đội Ngũ
            </p>
            <h2
              className="text-2xl sm:text-3xl font-bold text-[#1E231D]"
              style={{ fontFamily: "'Playfair Display', serif" }}
            >
              Lịch Làm Việc &amp; Cam Kết Nhân Sự
            </h2>
          </div>
          <p className="text-xs sm:text-sm text-[#4F564D] max-w-md">
            Mọi ca chụp đều được hệ thống điều phối tự động kiểm tra lịch trống, lịch nghỉ phép và thời gian di chuyển.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {TEAM_COMMITMENTS.map((item) => {
            const Icon = item.Icon;
            return (
              <div
                key={item.title}
                className="bg-white rounded-2xl p-6 border border-[#DDD8CC] flex flex-col gap-3.5 hover:border-[#8B9E7B] transition-colors"
              >
                <div className="flex items-center justify-between gap-3">
                  <span className="px-3 py-1 rounded-full bg-[#F4F1EA] border border-[#DDD8CC] text-[#3E5C3B] text-[11px] font-semibold">
                    {item.badge}
                  </span>
                  <span className="w-9 h-9 rounded-xl bg-[#FAF9F5] border border-[#DDD8CC] text-[#3E5C3B] flex items-center justify-center shrink-0">
                    <Icon className="w-4 h-4" />
                  </span>
                </div>
                <h3 className="text-base sm:text-lg font-bold text-[#1E231D] leading-snug">
                  {item.title}
                </h3>
                <p className="text-xs sm:text-sm text-[#4F564D] leading-relaxed">
                  {item.desc}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Form đăng ký tư vấn chọn Nhiếp ảnh gia & lịch trống */}
      <ConsultationSection
        sourcePage="Trang Nhiếp ảnh gia"
        title="Nhờ Nhân Viên Gợi Ý Nhiếp Ảnh Gia Hợp Gu?"
        subtitle="Cho chúng tôi biết phong cách ảnh bạn thích và ngày dự kiến chụp — Bơ Studio sẽ kiểm tra lịch trống và kết nối nhiếp ảnh gia phù hợp nhất."
      />

      {/* Dải kết trang điều phối thông minh */}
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
          <div className="shrink-0">
            <Link
              to={bookingUrl({ autoPhotographer: true })}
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
