import { Link } from "react-router-dom";
import { Check, Camera, Calendar } from "lucide-react";
import { STUDIO_ROOMS, STUDIO_GEAR, STUDIO_IMAGES } from "../../data/studioShowcase";

export default function StudioSpaceSection() {
  return (
    <section className="bg-[#FAF9F5] border-y border-[#DDD8CC] py-20 lg:py-24">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-12">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#8B9E7B] mb-2">
              Không Gian &amp; Trang Thiết Bị
            </p>
            <h2
              className="text-3xl sm:text-4xl lg:text-[42px] font-bold text-[#1E231D]"
              style={{ fontFamily: "'Playfair Display', serif" }}
            >
              Ba Phòng Chụp Độc Lập Tại Bơ Studio
            </h2>
          </div>
          <p className="text-sm text-[#4F564D] max-w-md leading-relaxed">
            Mỗi khung giờ chỉ nhận tối đa 3 ca chụp ở 3 phòng riêng biệt, set up linh hoạt mọi concept và tuyệt đối không ghép khách.
          </p>
        </div>

        {/* 3 Phòng chụp độc lập */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-10">
          {STUDIO_ROOMS.map((room) => (
            <article
              key={room.id}
              className="group bg-white rounded-2xl overflow-hidden border border-[#DDD8CC] flex flex-col"
            >
              <div className="relative aspect-[16/10] bg-[#F4F1EA] overflow-hidden shrink-0">
                <img
                  src={room.image}
                  alt={room.name}
                  className="absolute inset-0 w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-500"
                  loading="lazy"
                />
                <div className="absolute top-3.5 left-3.5 right-3.5 flex flex-wrap items-center gap-1.5">
                  <span className="px-3 py-1 rounded-full bg-[#1E231D]/85 backdrop-blur-sm text-white text-[11px] font-semibold whitespace-nowrap">
                    {room.code}
                  </span>
                  <span className="px-3 py-1 rounded-full bg-[#FAF9F5]/95 text-[#3E5C3B] text-[11px] font-semibold border border-[#DDD8CC] whitespace-nowrap">
                    {room.area}
                  </span>
                </div>
              </div>

              <div className="p-6 sm:p-7 flex-1 flex flex-col">
                <h3
                  className="text-xl sm:text-2xl font-bold text-[#1E231D] mb-2.5"
                  style={{ fontFamily: "'Playfair Display', serif" }}
                >
                  {room.name}
                </h3>
                <p className="text-sm text-[#4F564D] leading-relaxed mb-5">
                  {room.description}
                </p>

                <ul className="space-y-2.5 pt-4 border-t border-[#DDD8CC] mt-auto">
                  {room.highlights.map((item) => (
                    <li key={item} className="flex items-start gap-2.5 text-xs sm:text-sm text-[#1E231D]">
                      <span className="w-5 h-5 rounded-full bg-[#F4F1EA] text-[#3E5C3B] flex items-center justify-center shrink-0 mt-0.5">
                        <Check className="w-3 h-3" />
                      </span>
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </article>
          ))}
        </div>

        {/* Dải thiết bị quang học & đặt phòng */}
        <div className="bg-[#1E231D] text-white rounded-2xl overflow-hidden border border-[#1E231D]">
          <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch">
            <div className="lg:col-span-4 relative min-h-[220px] lg:min-h-full overflow-hidden">
              <img
                src={STUDIO_IMAGES.gearCamera}
                alt="Hệ thống máy ảnh và ống kính tại Bơ Studio"
                className="absolute inset-0 w-full h-full object-cover"
                loading="lazy"
              />
              <div className="absolute inset-0 bg-gradient-to-r from-transparent to-[#1E231D]/60 hidden lg:block" />
            </div>

            <div className="lg:col-span-8 p-6 sm:p-8 lg:p-10 flex flex-col justify-between gap-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.2em] text-[#B8CABA] mb-1.5">
                    <Camera className="w-3.5 h-3.5" />
                    <span>Tiêu Chuẩn Thiết Bị</span>
                  </span>
                  <h3
                    className="text-2xl font-bold text-white"
                    style={{ fontFamily: "'Playfair Display', serif" }}
                  >
                    Thiết Bị Quang Học &amp; Màn Hình Chuẩn Màu
                  </h3>
                </div>
                <Link
                  to="/dat-lich"
                  className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full bg-[#E07A5F] hover:bg-[#C8644A] text-white text-xs sm:text-sm font-semibold whitespace-nowrap self-start sm:self-auto transition-colors"
                >
                  <Calendar className="w-4 h-4" />
                  <span>Giữ ca phòng chụp</span>
                </Link>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
                {STUDIO_GEAR.map((g) => (
                  <div
                    key={g.label}
                    className="p-3.5 rounded-xl bg-white/5 border border-white/10"
                  >
                    <span className="block text-[11px] text-[#B8CABA] uppercase tracking-wider">
                      {g.label}
                    </span>
                    <span className="block text-xs sm:text-sm font-semibold text-white mt-1 leading-snug">
                      {g.value}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
