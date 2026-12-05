import { useState, useRef } from "react";
import { MoveHorizontal, Columns2, SlidersHorizontal } from "lucide-react";

/**
 * Bộ so sánh Trước / Sau (Before & After Comparison):
 * - Chế độ mặc định ("slider"): Thanh kéo trượt trực tiếp chồng khít 100% điểm ảnh bằng CSS clip-path
 *   (hỗ trợ kéo chuột trên Desktop, vuốt cảm ứng trên Mobile & điều hướng bàn phím mượt mà).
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
  const [isDragging, setIsDragging] = useState(false);
  const containerRef = useRef(null);
  const draggingRef = useRef(false);

  const clampPosition = (value) => Math.min(100, Math.max(0, value));

  const updateFromClientX = (clientX) => {
    const el = containerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0) return;
    const pct = ((clientX - rect.left) / rect.width) * 100;
    setPosition(clampPosition(pct));
  };

  const handlePointerDown = (e) => {
    draggingRef.current = true;
    setIsDragging(true);
    e.currentTarget.setPointerCapture?.(e.pointerId);
    updateFromClientX(e.clientX);
  };

  const handlePointerMove = (e) => {
    if (!draggingRef.current) return;
    updateFromClientX(e.clientX);
  };

  const handlePointerUp = () => {
    draggingRef.current = false;
    setIsDragging(false);
  };

  const handleKeyDown = (e) => {
    const step = e.shiftKey ? 1 : 5;
    if (e.key === "ArrowLeft") {
      e.preventDefault();
      setPosition((prev) => clampPosition(prev - step));
    } else if (e.key === "ArrowRight") {
      e.preventDefault();
      setPosition((prev) => clampPosition(prev + step));
    } else if (e.key === "Home") {
      e.preventDefault();
      setPosition(0);
    } else if (e.key === "End") {
      e.preventDefault();
      setPosition(100);
    }
  };

  return (
    <div className="w-full h-full flex flex-col items-center justify-center gap-3.5">
      {/* Thanh chuyển nhanh chế độ Kéo trượt / Song song 2 cột */}
      <div
        role="group"
        aria-label="Chế độ so sánh ảnh"
        className="inline-flex items-center p-1 rounded-full bg-white/10 border border-white/20 shrink-0"
      >
        <button
          type="button"
          aria-pressed={viewType === "slider"}
          onClick={() => setViewType("slider")}
          className={`inline-flex items-center gap-1.5 min-h-[44px] px-4 py-2 rounded-full text-xs sm:text-sm font-semibold transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-studio-cream ${
            viewType === "slider"
              ? "bg-studio-accent-dark text-white shadow-sm"
              : "text-white/80 hover:text-white"
          }`}
        >
          <SlidersHorizontal className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>Kéo trượt Trước / Sau</span>
        </button>
        <button
          type="button"
          aria-pressed={viewType === "side"}
          onClick={() => setViewType("side")}
          className={`inline-flex items-center gap-1.5 min-h-[44px] px-4 py-2 rounded-full text-xs sm:text-sm font-semibold transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-studio-cream ${
            viewType === "side"
              ? "bg-studio-dark text-white shadow-sm"
              : "text-white/80 hover:text-white"
          }`}
        >
          <Columns2 className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>Song song 2 cột</span>
        </button>
      </div>

      {viewType === "slider" ? (
        <div className="flex flex-col items-center gap-3 max-w-full">
          <div
            ref={containerRef}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            className="relative inline-block max-h-[68vh] max-w-full rounded-2xl overflow-hidden border border-white/20 shadow-2xl select-none touch-none cursor-ew-resize bg-black/50"
          >
            {/* Ảnh nền: Bản đã chỉnh sửa (Sau hậu kỳ) định hình khung tỷ lệ chuẩn */}
            <img
              src={afterSrc}
              alt={afterLabel}
              draggable={false}
              className="block max-h-[68vh] max-w-full w-auto h-auto object-contain select-none pointer-events-none"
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
            <span className="absolute top-3 left-3 px-3 py-1 rounded-full bg-black/75 backdrop-blur-sm text-white text-xs font-semibold border border-white/15 pointer-events-none">
              {beforeLabel}
            </span>
            <span className="absolute top-3 right-3 px-3 py-1 rounded-full bg-studio-dark/95 backdrop-blur-sm text-white text-xs font-semibold border border-studio-primary-light/30 pointer-events-none">
              {afterLabel}
            </span>

            {/* Đường phân cách dọc & nút nắm kéo hỗ trợ chuột, cảm ứng & bàn phím */}
            <div
              style={{ left: `${position}%` }}
              className="absolute inset-y-0 -translate-x-1/2 w-0.5 bg-white shadow-[0_0_12px_rgba(0,0,0,0.65)] pointer-events-none flex items-center justify-center"
            >
              <button
                type="button"
                role="slider"
                tabIndex={0}
                aria-label="Thanh kéo so sánh ảnh trước và sau chỉnh sửa"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={Math.round(position)}
                aria-valuetext={`${Math.round(position)}% ảnh gốc`}
                onKeyDown={handleKeyDown}
                onPointerDown={(e) => {
                  e.stopPropagation();
                  handlePointerDown(e);
                }}
                className={`pointer-events-auto w-11 h-11 rounded-full bg-studio-surface text-studio-dark shadow-xl border-2 border-studio-dark flex items-center justify-center cursor-ew-resize transition-transform focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-studio-cream ${
                  isDragging ? "scale-110" : "hover:scale-105"
                }`}
              >
                <MoveHorizontal className="w-5 h-5 text-studio-dark" aria-hidden="true" />
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3 text-xs text-white/80">
            <span>
              Kéo chuột, vuốt cảm ứng hoặc dùng phím mũi tên trái/phải để đối chiếu
            </span>
            <span className="px-2.5 py-0.5 rounded-full bg-white/10 border border-white/15 font-semibold text-studio-cream tabular-nums">
              {Math.round(position)}% Trước · {Math.round(100 - position)}% Sau
            </span>
          </div>
        </div>
      ) : (
        <div className="w-full grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6 items-stretch">
          <div className="flex flex-col rounded-2xl overflow-hidden bg-white/5 border border-white/20 shadow-xl">
            <div className="px-4 py-3 bg-white/10 border-b border-white/10 flex items-center justify-between gap-2">
              <span className="text-xs sm:text-sm font-semibold text-white">
                {beforeLabel}
              </span>
              <span className="text-xs text-white/75">Bản chụp ban đầu</span>
            </div>
            <div className="relative flex-1 flex items-center justify-center p-2.5 sm:p-3 bg-black/40 overflow-hidden">
              <img
                src={beforeSrc}
                alt={beforeLabel}
                draggable={false}
                className="max-h-[62vh] max-w-full w-auto h-auto object-contain select-none rounded-lg"
              />
              {showWatermark && (
                <div className="watermark-overlay absolute inset-0 pointer-events-none" />
              )}
            </div>
          </div>

          <div className="flex flex-col rounded-2xl overflow-hidden bg-white/5 border border-studio-primary/70 shadow-xl">
            <div className="px-4 py-3 bg-studio-dark border-b border-white/15 flex items-center justify-between gap-2">
              <span className="text-xs sm:text-sm font-semibold text-white">
                {afterLabel}
              </span>
              <span className="text-xs text-studio-cream">Bản hậu kỳ mới nhất</span>
            </div>
            <div className="relative flex-1 flex items-center justify-center p-2.5 sm:p-3 bg-black/40 overflow-hidden">
              <img
                src={afterSrc}
                alt={afterLabel}
                draggable={false}
                className="max-h-[62vh] max-w-full w-auto h-auto object-contain select-none rounded-lg"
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
