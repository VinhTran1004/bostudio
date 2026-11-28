import { useState, useRef } from "react";
import { MoveHorizontal, Columns2, SlidersHorizontal } from "lucide-react";

/**
 * Bộ so sánh Trước / Sau (Before & After Comparison):
 * - Chế độ mặc định ("slider"): Thanh kéo trượt trực tiếp chồng khít 100% điểm ảnh bằng CSS clip-path
 *   (hỗ trợ kéo chuột trên Desktop, vuốt cảm ứng trên Mobile & điều hướng bàn phím).
 * - Chế độ phụ ("side"): Đặt song song 2 cột để quan sát tổng thể bố cục.
 */
export default function BeforeAfterSlider({
  beforeSrc,
  afterSrc,
  beforeLabel = "Ảnh gốc (Trước)",
  afterLabel = "Ảnh đã chỉnh sửa (Sau)",
  showWatermark = false,
}) {
  const [viewType, setViewType] = useState("slider"); // "slider" | "side"
  const [position, setPosition] = useState(50);
  const containerRef = useRef(null);
  const draggingRef = useRef(false);

  const updateFromClientX = (clientX) => {
    const el = containerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0) return;
    const pct = ((clientX - rect.left) / rect.width) * 100;
    setPosition(Math.min(100, Math.max(0, pct)));
  };

  const handlePointerDown = (e) => {
    draggingRef.current = true;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    updateFromClientX(e.clientX);
  };

  const handlePointerMove = (e) => {
    if (!draggingRef.current) return;
    updateFromClientX(e.clientX);
  };

  const handlePointerUp = () => {
    draggingRef.current = false;
  };

  return (
    <div className="w-full h-full flex flex-col items-center justify-center gap-3">
      {/* Thanh chuyển nhanh chế độ Kéo trượt / Song song 2 cột */}
      <div className="inline-flex items-center p-1 rounded-full bg-white/10 border border-white/15 shrink-0">
        <button
          type="button"
          onClick={() => setViewType("slider")}
          className={`inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
            viewType === "slider" ? "bg-[#E07A5F] text-white shadow" : "text-white/75 hover:text-white"
          }`}
        >
          <SlidersHorizontal className="w-3.5 h-3.5" />
          <span>Kéo trượt Trước / Sau</span>
        </button>
        <button
          type="button"
          onClick={() => setViewType("side")}
          className={`inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
            viewType === "side" ? "bg-[#3E5C3B] text-white shadow" : "text-white/75 hover:text-white"
          }`}
        >
          <Columns2 className="w-3.5 h-3.5" />
          <span>Song song 2 cột</span>
        </button>
      </div>

      {viewType === "slider" ? (
        <div className="flex flex-col items-center gap-2 max-w-full">
          <div
            ref={containerRef}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            className="relative inline-block max-h-[70vh] max-w-full rounded-2xl overflow-hidden border border-white/20 shadow-2xl select-none touch-none cursor-ew-resize bg-black/50"
          >
            {/* Ảnh nền: Bản đã chỉnh sửa (Sau hậu kỳ) định hình khung tỷ lệ chuẩn */}
            <img
              src={afterSrc}
              alt={afterLabel}
              draggable={false}
              className="block max-h-[70vh] max-w-full w-auto h-auto object-contain select-none pointer-events-none"
            />

            {/* Ảnh phủ trên: Bản gốc (Trước chỉnh sửa) cắt theo thanh kéo bằng clip-path không làm méo ảnh */}
            <img
              src={beforeSrc}
              alt={beforeLabel}
              draggable={false}
              style={{ clipPath: `inset(0 ${100 - position}% 0 0)` }}
              className="absolute inset-0 w-full h-full object-contain select-none pointer-events-none"
            />

            {showWatermark && (
              <div className="watermark-overlay absolute inset-0 pointer-events-none" />
            )}

            {/* Nhãn Trước / Sau */}
            <span className="absolute top-3 left-3 px-3 py-1 rounded-full bg-black/65 backdrop-blur-sm text-white text-[11px] font-semibold border border-white/15 pointer-events-none">
              {beforeLabel}
            </span>
            <span className="absolute top-3 right-3 px-3 py-1 rounded-full bg-[#3E5C3B]/90 backdrop-blur-sm text-white text-[11px] font-semibold border border-white/20 pointer-events-none">
              {afterLabel}
            </span>

            {/* Đường phân cách dọc & nút nắm kéo */}
            <div
              style={{ left: `${position}%` }}
              className="absolute inset-y-0 -translate-x-1/2 w-0.5 bg-white shadow-[0_0_10px_rgba(0,0,0,0.6)] pointer-events-none flex items-center justify-center"
            >
              <div className="w-9 h-9 rounded-full bg-white text-[#1E231D] shadow-xl border-2 border-[#3E5C3B] flex items-center justify-center">
                <MoveHorizontal className="w-4 h-4 text-[#3E5C3B]" />
              </div>
            </div>

            {/* Thanh trượt hỗ trợ bàn phím (Accessibility) */}
            <input
              type="range"
              min={0}
              max={100}
              value={Math.round(position)}
              onChange={(e) => setPosition(Number(e.target.value))}
              aria-label="Thanh kéo so sánh ảnh trước và sau chỉnh sửa"
              className="sr-only"
            />
          </div>
          <p className="text-[11px] text-white/65">
            Chạm và kéo sang trái / phải để đối chiếu chi tiết màu sắc và làn da
          </p>
        </div>
      ) : (
        <div className="w-full grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6 items-stretch">
          <div className="flex flex-col rounded-2xl overflow-hidden bg-white/5 border border-white/15 shadow-xl">
            <div className="px-4 py-2.5 bg-white/10 border-b border-white/10 flex items-center justify-between">
              <span className="text-xs font-semibold text-white/90">{beforeLabel}</span>
              <span className="text-[11px] text-white/60">Bản chụp ban đầu</span>
            </div>
            <div className="relative flex-1 flex items-center justify-center p-2 sm:p-3 bg-black/40 overflow-hidden">
              <img
                src={beforeSrc}
                alt={beforeLabel}
                draggable={false}
                className="max-h-[64vh] max-w-full w-auto h-auto object-contain select-none rounded-lg"
              />
              {showWatermark && (
                <div className="watermark-overlay absolute inset-0 pointer-events-none" />
              )}
            </div>
          </div>

          <div className="flex flex-col rounded-2xl overflow-hidden bg-white/5 border border-[#8B9E7B]/60 shadow-xl">
            <div className="px-4 py-2.5 bg-[#3E5C3B]/90 border-b border-white/15 flex items-center justify-between">
              <span className="text-xs font-semibold text-white">{afterLabel}</span>
              <span className="text-[11px] text-[#FAF9F5]/85">Bản hậu kỳ mới nhất</span>
            </div>
            <div className="relative flex-1 flex items-center justify-center p-2 sm:p-3 bg-black/40 overflow-hidden">
              <img
                src={afterSrc}
                alt={afterLabel}
                draggable={false}
                className="max-h-[64vh] max-w-full w-auto h-auto object-contain select-none rounded-lg"
              />
              {showWatermark && (
                <div className="watermark-overlay absolute inset-0 pointer-events-none" />
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
