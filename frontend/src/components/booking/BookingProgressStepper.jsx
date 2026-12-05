/**
 * @file frontend/src/components/booking/BookingProgressStepper.jsx
 * @description Thanh tiến trình 6 bước trực quan cho đơn đặt lịch, giúp khách nắm rõ trạng thái và bước tiếp theo.
 */

import { Check, Info } from "lucide-react";

const STEPS = [
  { key: "CHO_XAC_NHAN", label: "Giữ chỗ" },
  { key: "DA_COC", label: "Đã cọc" },
  { key: "DANG_CHUP", label: "Đang chụp" },
  { key: "CHO_DUYET_ANH", label: "Duyệt ảnh" },
  { key: "DANG_RETOUCH", label: "Hậu kỳ" },
  { key: "HOAN_THANH", label: "Hoàn tất" },
];

const NEXT_STEP_HINT = {
  CHO_XAC_NHAN: "Bước tiếp theo: Thanh toán đặt cọc 30% qua VNPay trong vòng 15 phút để chốt lịch chính thức.",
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
    <div
      className="mt-5 pt-4 border-t border-studio-border/80 space-y-3"
      aria-label="Tiến trình đơn đặt lịch"
    >
      <ol className="grid grid-cols-6 gap-1 sm:gap-2">
        {STEPS.map((step, idx) => {
          const isDone = idx < currentIdx || status === "HOAN_THANH";
          const isCurrent = idx === currentIdx && status !== "HOAN_THANH";
          return (
            <li
              key={step.key}
              aria-current={isCurrent ? "step" : undefined}
              className="flex flex-col items-center text-center gap-1.5"
            >
              <div className="w-full flex items-center">
                <div
                  className={`h-0.5 flex-1 transition-colors ${
                    idx === 0
                      ? "opacity-0"
                      : idx <= currentIdx
                      ? "bg-studio-dark"
                      : "bg-studio-border"
                  }`}
                />
                <span
                  className={`w-7 h-7 rounded-full flex items-center justify-center text-[11px] font-bold shrink-0 transition-all tabular-nums ${
                    isDone
                      ? "bg-studio-dark text-white shadow-2xs"
                      : isCurrent
                      ? "bg-studio-accent-dark text-white ring-4 ring-studio-accent/20 shadow-xs"
                      : "bg-studio-cream-soft text-studio-muted border border-studio-border"
                  }`}
                >
                  {isDone ? <Check className="w-3.5 h-3.5" aria-hidden="true" /> : idx + 1}
                </span>
                <div
                  className={`h-0.5 flex-1 transition-colors ${
                    idx === STEPS.length - 1
                      ? "opacity-0"
                      : idx < currentIdx
                      ? "bg-studio-dark"
                      : "bg-studio-border"
                  }`}
                />
              </div>
              <span
                className={`text-[11px] sm:text-xs leading-tight ${
                  isCurrent
                    ? "font-bold text-studio-accent-dark"
                    : isDone
                    ? "font-semibold text-studio-dark"
                    : "font-medium text-studio-muted"
                }`}
              >
                {step.label}
              </span>
            </li>
          );
        })}
      </ol>

      {hint && (
        <div className="flex items-start gap-2.5 text-xs text-studio-text bg-studio-cream-soft border border-studio-border rounded-2xl px-3.5 py-2.5 leading-relaxed">
          <Info className="w-4 h-4 text-studio-dark shrink-0 mt-0.5" aria-hidden="true" />
          <p>{hint}</p>
        </div>
      )}
    </div>
  );
}
