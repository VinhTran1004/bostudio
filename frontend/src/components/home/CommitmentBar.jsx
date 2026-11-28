import { Leaf, Camera, Heart, ShieldCheck } from "lucide-react";

const COMMITMENTS = [
  {
    step: "01",
    Icon: Leaf,
    title: "Chỉnh màu theo từng bộ ảnh",
    desc: "Cân chỉnh ánh sáng và sắc độ riêng cho từng gương mặt, không áp bộ lọc công nghiệp.",
  },
  {
    step: "02",
    Icon: Camera,
    title: "Thiết bị quang học chuyên dụng",
    desc: "Hệ thống ống kính chân dung giữ trọn chi tiết làn da và độ chuyển sáng tự nhiên.",
  },
  {
    step: "03",
    Icon: Heart,
    title: "Hướng dẫn tạo dáng tự nhiên",
    desc: "Nhiếp ảnh gia đồng hành suốt buổi chụp, giúp bạn thoải mái kể cả khi lần đầu đứng trước máy.",
  },
  {
    step: "04",
    Icon: ShieldCheck,
    title: "Cổng duyệt ảnh trực tuyến",
    desc: "Xem toàn bộ ảnh gốc có watermark bảo mật, chọn ảnh hậu kỳ và góp ý chỉnh sửa ngay trên web.",
  },
];

export default function CommitmentBar() {
  return (
    <section className="bg-[#FAF9F5] border-b border-[#DDD8CC]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-20">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 pb-10 mb-10 border-b border-[#DDD8CC]">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#8B9E7B] mb-2">
              Tiêu Chuẩn Tại Bơ Studio
            </p>
            <h2
              className="text-3xl sm:text-4xl font-bold text-[#1E231D]"
              style={{ fontFamily: "'Playfair Display', serif" }}
            >
              Quy Trình Rõ Ràng Từ Lúc Đặt Lịch Đến Khi Nhận Ảnh
            </h2>
          </div>
          <p className="text-sm text-[#4F564D] max-w-md leading-relaxed">
            Hệ thống điều phối tối đa 2 phòng chụp độc lập trong mỗi khung giờ, tuyệt đối không ghép chung khách, đảm bảo sự riêng tư và tập trung trọn vẹn cho từng khung hình.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8 lg:gap-10">
          {COMMITMENTS.map((item) => {
            const Icon = item.Icon;
            return (
              <div key={item.step} className="flex flex-col">
                <div className="flex items-center justify-between mb-5">
                  <span className="text-xs font-semibold tracking-widest text-[#8B9E7B] font-mono">
                    {item.step}
                  </span>
                  <div className="w-10 h-10 rounded-xl bg-[#F4F1EA] border border-[#DDD8CC] text-[#3E5C3B] flex items-center justify-center">
                    <Icon className="w-5 h-5" />
                  </div>
                </div>
                <h3 className="font-semibold text-[#1E231D] text-base mb-2">{item.title}</h3>
                <p className="text-sm text-[#4F564D] leading-relaxed">{item.desc}</p>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
