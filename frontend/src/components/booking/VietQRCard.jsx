import { useState, useEffect } from "react";
import axiosClient, { TOKEN_KEY } from "../../api/axiosClient";
import { formatVND } from "../../utils/format";
import {
  DEFAULT_BANK_CONFIG,
  generateVietQRUrl,
  generateTransferDescription,
} from "../../utils/vietqr";
import {
  Check,
  Copy,
  QrCode,
  Building2,
  ShieldCheck,
  Download,
  Loader2,
  CheckCircle2,
  Sparkles,
  Clock,
  AlertTriangle,
  FlaskConical,
} from "lucide-react";

export default function VietQRCard({
  bookingId,
  depositAmount,
  className = "",
  initialPaid = false,
  expiresAt,
  onPaymentSuccess,
}) {
  const [copiedField, setCopiedField] = useState(null);
  const [isPaid, setIsPaid] = useState(initialPaid);
  const [isSimulating, setIsSimulating] = useState(false);
  // Chỉ hiển thị nút giả lập thanh toán trong môi trường phát triển/demo cục bộ, tuyệt đối ẩn khi build production
  const isSandboxVisible = import.meta.env.DEV && import.meta.env.VITE_ENABLE_PAYMENT_SANDBOX !== "false";

  const [timeLeft, setTimeLeft] = useState(() => {
    if (!expiresAt) return 30 * 60;
    const target = new Date(expiresAt).getTime();
    return Math.max(0, Math.floor((target - Date.now()) / 1000));
  });

  useEffect(() => {
    if (isPaid || timeLeft <= 0) return;
    const interval = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          clearInterval(interval);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [isPaid, timeLeft]);

  // Tự động lắng nghe SSE bằng SSE Token ngắn hạn để cập nhật trạng thái ĐÃ CỌC ngay tức thì
  useEffect(() => {
    if (isPaid || !bookingId) return undefined;
    const token = localStorage.getItem(TOKEN_KEY);
    if (!token) return undefined;

    let cancelled = false;
    let es = null;

    const connectStream = async () => {
      try {
        const res = await axiosClient.post("/api/notifications/stream-token");
        const streamToken = res.data?.streamToken;
        if (cancelled || !streamToken) return;

        const shortCode = String(bookingId).replace(/-/g, "").slice(0, 8).toUpperCase();
        const apiBase = import.meta.env.VITE_API_URL || "";
        es = new EventSource(`${apiBase}/api/notifications/stream?token=${encodeURIComponent(streamToken)}`);

        es.addEventListener("notification", (event) => {
          try {
            const payload = JSON.parse(event.data);
            if (
              ["DEPOSIT_PAID", "DEPOSIT_CONFIRMED"].includes(payload?.type) &&
              String(payload?.message || "").toUpperCase().includes(shortCode)
            ) {
              setIsPaid(true);
              onPaymentSuccess?.(bookingId);
            }
          } catch {
            // Bỏ qua dữ liệu không hợp lệ
          }
        });
      } catch {
        // Bỏ qua nếu không thể mở SSE
      }
    };

    connectStream();

    return () => {
      cancelled = true;
      if (es) es.close();
    };
  }, [isPaid, bookingId, onPaymentSuccess]);

  const minutes = Math.floor(timeLeft / 60);
  const seconds = timeLeft % 60;
  const isExpired = !isPaid && timeLeft === 0;

  const transferContent = generateTransferDescription(bookingId);
  const qrUrl = generateVietQRUrl(depositAmount, transferContent);

  const handleCopy = (text, fieldKey) => {
    navigator.clipboard.writeText(text);
    setCopiedField(fieldKey);
    setTimeout(() =>setCopiedField(null), 2000);
  };

  const handleSimulatePayment = async () => {
    setIsSimulating(true);
    try {
      const res = await axiosClient.post("/api/webhooks/payment", {
        bookingId,
        amount: depositAmount,
        content: transferContent,
      });
      if (!res.data?.success) {
        throw new Error(res.data?.error || "Lỗi khi giả lập thanh toán.");
      }
      setIsPaid(true);
      onPaymentSuccess?.(bookingId);
    } catch (err) {
      alert(err?.response?.data?.error || err.message || "Lỗi khi giả lập thanh toán.");
    } finally {
      setIsSimulating(false);
    }
  };

  return (
    <div
      className={`bg-white rounded-3xl p-6 sm:p-7 border-2 ${
        isPaid ? "border-emerald-500 ring-2 ring-emerald-500/20" : "border-[#8B9E7B]/40"
      } shadow-xl space-y-6 ${className}`}
    >
      <div className="flex items-center justify-between pb-4 border-b border-[#DDD8CC]">
        <div className="flex items-center gap-3">
          <div
            className={`w-10 h-10 rounded-2xl ${
              isPaid ? "bg-emerald-100 text-emerald-700" : "bg-[#8B9E7B]/15 text-[#3E5C3B]"
            } flex items-center justify-center font-bold`}
          >
            {isPaid ? <CheckCircle2 className="w-5 h-5" /> : <QrCode className="w-5 h-5" />}
          </div>
          <div>
            <h3 className="font-serif font-bold text-base sm:text-lg text-[#1E231D]">
              {isPaid ? "Thanh Toán Cọc Đã Hoàn Tất" : "Thanh Toán Cọc Qua VietQR"}
            </h3>
            <p className="text-xs text-[#8C9488]">
              {isPaid
                ? "Lịch chụp đã được xác nhận giữ chỗ chính thức"
                : "Quét mã 24/7 bằng mọi ứng dụng ngân hàng"}
            </p>
          </div>
        </div>

        {isPaid ? (
          <span className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full text-xs font-bold bg-emerald-600 text-white shadow-sm">
            <Check className="w-3.5 h-3.5 stroke-[3]" />
            ĐÃ NHẬN TIỀN CỌC
          </span>
        ) : (
          <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-[11px] font-bold bg-amber-100 text-amber-900 border border-amber-300">
            <ShieldCheck className="w-3.5 h-3.5 text-amber-700" />
            Tự động điền tiền
          </span>
        )}
      </div>

      {isExpired ? (
        <div className="bg-rose-50 border-2 border-rose-300 text-rose-900 rounded-2xl p-4 flex items-start gap-3 shadow-sm animate-fade-in">
          <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
          <div className="text-xs sm:text-sm">
            <p className="font-bold text-rose-900 uppercase tracking-wide">ĐÃ HẾT HẠN TẠM GIỮ CHỖ (30 PHÚT)</p>
            <p className="mt-1 text-rose-700 leading-relaxed">
              Đơn đặt lịch này đã tự động bị hủy để giải phóng ca chụp cho khách hàng khác. Quý khách vui lòng tạo đơn mới.
            </p>
          </div>
        </div>
      ) : !isPaid ? (
        <div className="bg-amber-50/90 border border-amber-300 text-amber-950 rounded-2xl p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs sm:text-sm shadow-sm">
          <div className="flex items-center gap-2 font-medium">
            <Clock className="w-4 h-4 text-amber-600 animate-pulse" />
            <span>Thời gian giữ chỗ còn lại:</span>
          </div>
          <div className="flex items-center gap-2 self-end sm:self-auto">
            <div className="font-mono font-bold text-amber-900 bg-white px-3 py-1 rounded-xl border border-amber-300 shadow-sm text-sm">
              {String(minutes).padStart(2, "0")}:{String(seconds).padStart(2, "0")}
            </div>
            <span className="text-[11px] text-amber-700 font-normal">(Quá hạn sẽ tự hủy đơn)</span>
          </div>
        </div>
      ) : null}

      {isPaid ? (
        <div className="p-6 rounded-2xl bg-gradient-to-r from-emerald-50 via-emerald-50/60 to-[#FAF9F5] border-2 border-emerald-400 text-center space-y-3 animate-fade-in">
          <div className="w-14 h-14 rounded-full bg-emerald-600 text-white flex items-center justify-center mx-auto font-bold shadow-md">
            <Check className="w-7 h-7 stroke-[3]" />
          </div>
          <h4 className="font-serif font-bold text-lg text-emerald-950">XÁC NHẬN TIỀN CỌC THÀNH CÔNG!</h4>
          <p className="text-xs sm:text-sm text-emerald-800 max-w-lg mx-auto leading-relaxed">
            Studio đã ghi nhận khoản tiền cọc <strong>{formatVND(depositAmount)}</strong>cho đơn chụp{" "}
            <strong>#{String(bookingId).slice(0, 8).toUpperCase()}</strong>. Đơn đặt lịch đã chuyển sang trạng thái{" "}
            <span className="underline font-bold">ĐÃ CỌC</span>.
          </p>
        </div>
      ) : (
        <div className={`grid grid-cols-1 md:grid-cols-12 gap-6 items-center ${isExpired ? "opacity-40 grayscale pointer-events-none" : ""}`}>
          <div className="md:col-span-5 flex flex-col items-center text-center">
            <div className="relative w-56 h-72 sm:w-60 sm:h-80 bg-neutral-50 rounded-2xl p-2 border border-[#DDD8CC] shadow-inner flex items-center justify-center overflow-hidden">
              <img src={qrUrl} alt="Mã VietQR thanh toán cọc"className="w-full h-full object-contain p-1" />
            </div>
            <a
              href={qrUrl}
              target="_blank"
              rel="noreferrer"
              download={`VietQR_BoStudio_${String(bookingId).slice(0, 8)}.png`}
              className="mt-3 inline-flex items-center gap-1.5 text-xs text-[#3E5C3B] hover:text-[#2F462D] font-semibold hover:underline"
            >
              <Download className="w-3.5 h-3.5" />
              Tải ảnh mã QR về máy
            </a>
          </div>

          <div className="md:col-span-7 space-y-3 text-sm">
            <div className="p-3 rounded-2xl bg-[#FAF9F5] border border-[#DDD8CC]">
              <span className="text-[10px] text-[#8C9488] block">Ngân hàng thụ hưởng</span>
              <span className="font-semibold text-xs sm:text-sm text-[#1E231D] flex items-center gap-1.5 mt-0.5">
                <Building2 className="w-3.5 h-3.5 text-[#8B9E7B]" />
                {DEFAULT_BANK_CONFIG.bankName}
              </span>
            </div>

            <div className="p-3 rounded-2xl bg-[#FAF9F5] border border-[#DDD8CC] flex items-center justify-between">
              <div>
                <span className="text-[10px] text-[#8C9488] block">Số tài khoản</span>
                <span className="font-mono font-bold text-sm sm:text-base text-[#1E231D] tracking-wider block mt-0.5">
                  {DEFAULT_BANK_CONFIG.accountNo}
                </span>
              </div>
              <button
                type="button"
                onClick={() =>handleCopy(DEFAULT_BANK_CONFIG.accountNo, "acc")}
                className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-semibold bg-white hover:bg-neutral-100 text-[#3E5C3B] border border-[#DDD8CC] shadow-sm cursor-pointer"
              >
                {copiedField === "acc" ? <><Check className="w-3 h-3 text-emerald-600" />Đã chép</> : <><Copy className="w-3 h-3" />Sao chép</>}
              </button>
            </div>

            <div className="p-3 rounded-2xl bg-[#FAF9F5] border border-[#DDD8CC]">
              <span className="text-[10px] text-[#8C9488] block">Tên người nhận</span>
              <span className="font-bold text-xs sm:text-sm text-[#1E231D] uppercase block mt-0.5">
                {DEFAULT_BANK_CONFIG.accountName}
              </span>
            </div>

            <div className="p-3 rounded-2xl bg-gradient-to-r from-amber-50 to-[#FAF9F5] border-2 border-amber-300 flex items-center justify-between">
              <div>
                <span className="text-[10px] text-amber-800 font-medium block">Số tiền cọc cần chuyển</span>
                <span className="font-bold text-base sm:text-lg text-[#E07A5F] block mt-0.5">
                  {formatVND(depositAmount)}
                </span>
              </div>
              <button
                type="button"
                onClick={() =>handleCopy(String(depositAmount), "amount")}
                className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-semibold bg-white hover:bg-neutral-100 text-[#E07A5F] border border-amber-200 shadow-sm cursor-pointer"
              >
                {copiedField === "amount" ? <><Check className="w-3 h-3 text-emerald-600" />Đã chép</> : <><Copy className="w-3 h-3" />Sao chép</>}
              </button>
            </div>

            <div className="p-3 rounded-2xl bg-gradient-to-r from-emerald-50 to-[#FAF9F5] border-2 border-emerald-300 flex items-center justify-between">
              <div>
                <span className="text-[10px] text-emerald-800 font-medium block">Nội dung chuyển khoản</span>
                <span className="font-mono font-bold text-xs sm:text-sm text-emerald-950 block mt-0.5">
                  {transferContent}
                </span>
              </div>
              <button
                type="button"
                onClick={() =>handleCopy(transferContent, "desc")}
                className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-700 hover:bg-emerald-800 text-white shadow-sm cursor-pointer"
              >
                {copiedField === "desc" ? <><Check className="w-3 h-3" />Đã chép</> : <><Copy className="w-3 h-3" />Sao chép</>}
              </button>
            </div>
          </div>
        </div>
      )}

      {!isPaid && isSandboxVisible && (
        <div className="pt-3 border-t border-[#DDD8CC] flex flex-col sm:flex-row items-center justify-between gap-3 bg-amber-50/80 p-4 rounded-2xl border border-amber-300">
          <div className="text-xs text-amber-950 flex items-start gap-2.5">
            <FlaskConical className="w-5 h-5 text-amber-700 flex-shrink-0 mt-0.5" />
            <div>
              <p className="font-bold text-amber-900">Chế độ Thử Nghiệm &amp; Báo Cáo Đồ Án (Sandbox Mode):</p>
              <p className="text-[11px] text-amber-800 mt-0.5">
                Nhấn nút bên cạnh để kích hoạt Webhook giả lập ngân hàng vừa nhận được tiền cọc.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleSimulatePayment}
            disabled={isSimulating || isExpired}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold transition-all shadow-md disabled:opacity-50 whitespace-nowrap cursor-pointer"
          >
            {isSimulating ? (
              <><Loader2 className="w-3.5 h-3.5 animate-spin" /><span>Đang xử lý Webhook...</span></>
            ) : (
              <><Sparkles className="w-3.5 h-3.5" /><span>Giả lập đã chuyển cọc (Demo)</span></>
            )}
          </button>
        </div>
      )}
    </div>
  );
}
