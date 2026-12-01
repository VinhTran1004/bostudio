/**
 * @file frontend/src/components/booking/BookingProgressStepper.jsx
 * @description Thanh tiến trình 6 bước trực quan cho đơn đặt lịch, giúp khách nắm rõ trạng thái và bước tiếp theo.
 */

import { Check } from "lucide-react";

const STEPS = [
  { key: "CHO_XAC_NHAN", label: "Giữ chỗ" },
  { key: "DA_COC", label: "Đã cọc" },
  { key: "DANG_CHUP", label: "Đang chụp" },
  { key: "CHO_DUYET_ANH", label: "Duyệt ảnh" },
  { key: "DANG_RETOUCH", label: "Hậu kỳ" },
  { key: "HOAN_THANH", label: "Hoàn tất" },
];

const NEXT_STEP_HINT = {
  CHO_XAC_NHAN: "Bước tiếp theo: Quét mã VietQR đặt cọc 30% trong vòng 30 phút để chốt lịch chính thức.",
  DA_COC: "Bước tiếp theo: Đến Studio trước giờ chụp 15 phút (hoặc chủ động đổi lịch miễn phí trước 24 giờ).",
  DANG_CHUP: "Buổi chụp đang diễn ra. Toàn bộ ảnh gốc sẽ được tải lên Cổng duyệt ảnh trong vòng 24 giờ.",
  CHO_DUYET_ANH: "Bước tiếp theo: Mở tab Bộ ảnh & Duyệt ảnh để chọn các tấm cần chỉnh sửa và để lại ghi chú.",
  DANG_RETOUCH: "Studio đang xử lý hậu kỳ. Khi ảnh hoàn thiện, bạn hãy nghiệm thu hài lòng để mở khóa tải ảnh HQ.",
  HOAN_THANH: "Bộ ảnh đã bàn giao hoàn tất. Bạn có thể tải file ảnh gốc HQ và để lại đánh giá trải nghiệm.",
};

export default function BookingProgressStepper({ status }) {
  if (status === "DA_HUY") return null;

  const currentIdx = Math.max(
    0,
    STEPS.findIndex((s) => s.key === status)
  );
  const hint = NEXT_STEP_HINT[status];

  return (
    <div className="mt-5 pt-4 border-t border-[#DDD8CC]/70 space-y-3">
      <div className="grid grid-cols-6 gap-1.5 sm:gap-2">
        {STEPS.map((step, idx) => {
          const isDone = idx < currentIdx || status === "HOAN_THANH";
          const isCurrent = idx === currentIdx && status !== "HOAN_THANH";
          return (
            <div key={step.key} className="flex flex-col items-center text-center gap-1.5">
              <div className="w-full flex items-center">
                <div
                  className={`h-0.5 flex-1 ${
                    idx === 0 ? "opacity-0" : idx <= currentIdx ? "bg-[#3E5C3B]" : "bg-[#DDD8CC]"
                  }`}
                />
                <span
                  className={`w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-bold shrink-0 transition-colors ${
                    isDone
                      ? "bg-[#3E5C3B] text-white"
                      : isCurrent
                      ? "bg-[#E07A5F] text-white ring-4 ring-[#E07A5F]/20"
                      : "bg-[#F4F1EA] text-[#8C9488] border border-[#DDD8CC]"
                  }`}
                >
                  {isDone ? <Check className="w-3.5 h-3.5" /> : idx + 1}
                </span>
                <div
                  className={`h-0.5 flex-1 ${
                    idx === STEPS.length - 1
                      ? "opacity-0"
                      : idx < currentIdx
                      ? "bg-[#3E5C3B]"
                      : "bg-[#DDD8CC]"
                  }`}
                />
              </div>
              <span
                className={`text-[10px] sm:text-[11px] leading-tight ${
                  isCurrent
                    ? "font-bold text-[#E07A5F]"
                    : isDone
                    ? "font-semibold text-[#3E5C3B]"
                    : "text-[#8C9488]"
                }`}
              >
                {step.label}
              </span>
            </div>
          );
        })}
      </div>

      {hint && (
        <p className="text-xs text-[#4F564D] bg-[#FAF9F5] border border-[#DDD8CC]/80 rounded-xl px-3.5 py-2 leading-relaxed">
          {hint}
        </p>
      )}
    </div>
  );
}
