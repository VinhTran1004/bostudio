import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import {
  CheckCircle2,
  XCircle,
  Loader2,
  ArrowRight,
  RotateCcw,
  ShieldCheck,
  CreditCard,
  ReceiptText,
  AlertCircle,
} from "lucide-react";
import axiosClient from "../../api/axiosClient";
import { formatVND } from "../../utils/format";

function formatVnpPayDate(payDate) {
  const s = String(payDate || "");
  if (s.length !== 14) return "--";
  const y = s.slice(0, 4);
  const m = s.slice(4, 6);
  const d = s.slice(6, 8);
  const hh = s.slice(8, 10);
  const mm = s.slice(10, 12);
  const ss = s.slice(12, 14);
  return `${hh}:${mm}:${ss} · ${d}/${m}/${y}`;
}

export default function VnpayReturnPage() {
  const location = useLocation();
  const [loading, setLoading] = useState(true);
  const [result, setResult] = useState(null);
  const [retrying, setRetrying] = useState(false);
  const [retryError, setRetryError] = useState("");

  useEffect(() => {
    let cancelled = false;

    async function verifyReturn() {
      if (!location.search) {
        setResult({
          success: false,
          verified: false,
          message: "Không tìm thấy thông tin giao dịch VNPay trong đường dẫn.",
        });
        setLoading(false);
        return;
      }

      try {
        const res = await axiosClient.get(`/api/payments/vnpay/return${location.search}`);
        if (!cancelled) {
          setResult(res.data);
          try {
            sessionStorage.removeItem("bo_studio_pending_qr");
          } catch {
            // ignore
          }
        }
      } catch (err) {
        if (!cancelled) {
          setResult({
            success: false,
            verified: false,
            message: err?.response?.data?.message || "Không thể xác thực giao dịch VNPay lúc này.",
          });
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    verifyReturn();
    return () => {
      cancelled = true;
    };
  }, [location.search]);

  const handleRetryPayment = async () => {
    if (!result?.bookingId) return;
    setRetryError("");
    setRetrying(true);
    try {
      const res = await axiosClient.post("/api/payments/vnpay/create-url", {
        bookingId: result.bookingId,
        paymentType: result.paymentType || "DEPOSIT",
      });
      if (res.data?.success && res.data.paymentUrl) {
        window.location.href = res.data.paymentUrl;
      } else {
        setRetryError(res.data?.error || "Không thể khởi tạo lại liên kết VNPay.");
      }
    } catch (err) {
      setRetryError(
        err?.response?.data?.error ||
          "Không thể tạo giao dịch VNPay mới. Vui lòng thử lại trong Trang tài khoản."
      );
    } finally {
      setRetrying(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-[70vh] bg-studio-bg flex items-center justify-center px-4 py-16">
        <div
          role="status"
          aria-live="polite"
          className="bg-studio-surface rounded-3xl border border-studio-border p-10 max-w-md w-full text-center space-y-4 shadow-sm"
        >
          <div className="w-16 h-16 rounded-2xl bg-studio-cream text-studio-dark flex items-center justify-center mx-auto border border-studio-border">
            <Loader2 className="w-8 h-8 animate-spin" aria-hidden="true" />
          </div>
          <h1 className="font-serif text-2xl font-bold text-studio-text">
            Đang Xác Thực Giao Dịch VNPay...
          </h1>
          <p className="text-sm text-studio-muted leading-relaxed">
            Hệ thống đang đối soát chữ ký bảo mật HMAC-SHA512 và cập nhật trạng thái lịch chụp của bạn.
          </p>
        </div>
      </div>
    );
  }

  const isSuccess = Boolean(result?.success);
  const shortCode = result?.bookingId ? String(result.bookingId).slice(0, 8).toUpperCase() : "--";

  return (
    <div className="min-h-[75vh] bg-studio-bg flex items-center justify-center px-4 py-12 lg:py-16">
      <div className="bg-studio-surface rounded-3xl border border-studio-border overflow-hidden max-w-xl w-full shadow-sm animate-fade-in">
        {/* Header Trạng thái */}
        <div
          className={`px-6 sm:px-10 py-8 text-center space-y-3 border-b ${
            isSuccess
              ? "bg-emerald-50/70 border-emerald-200/80"
              : "bg-rose-50/70 border-rose-200/80"
          }`}
        >
          <div
            className={`w-16 h-16 rounded-2xl mx-auto flex items-center justify-center shadow-2xs ${
              isSuccess
                ? "bg-emerald-700 text-white"
                : "bg-rose-700 text-white"
            }`}
          >
            {isSuccess ? (
              <CheckCircle2 className="w-9 h-9" aria-hidden="true" />
            ) : (
              <XCircle className="w-9 h-9" aria-hidden="true" />
            )}
          </div>

          <div className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full text-xs font-bold border bg-studio-surface/90">
            {isSuccess ? (
              <span className="text-emerald-800">Giao dịch thành công · VNPay</span>
            ) : (
              <span className="text-rose-800">Giao dịch chưa hoàn tất · VNPay</span>
            )}
          </div>

          <h1 className="font-serif text-2xl sm:text-3xl font-bold text-studio-text">
            {isSuccess
              ? result?.paymentType === "REMAINING"
                ? "Quyết Toán 100% Thành Công!"
                : "Thanh Toán Đặt Cọc Thành Công!"
              : "Thanh Toán Chưa Hoàn Tất"}
          </h1>
          <p className="text-sm text-studio-muted leading-relaxed max-w-md mx-auto">
            {result?.message}
          </p>
        </div>

        {/* Chi tiết biên lai */}
        <div className="p-6 sm:p-10 space-y-6">
          <div className="rounded-2xl bg-studio-cream-soft border border-studio-border p-5 space-y-3 text-sm">
            <div className="flex items-center gap-2 pb-2.5 border-b border-studio-border text-xs font-bold uppercase tracking-wider text-studio-dark">
              <ReceiptText className="w-4 h-4" aria-hidden="true" />
              <span>Chi tiết biên lai giao dịch</span>
            </div>

            <div className="flex justify-between gap-4">
              <span className="text-studio-muted">Mã đơn đặt lịch</span>
              <span className="font-bold text-studio-text font-mono tabular-nums">#{shortCode}</span>
            </div>
            <div className="flex justify-between gap-4">
              <span className="text-studio-muted">Loại thanh toán</span>
              <span className="font-semibold text-studio-dark text-right">
                {result?.paymentType === "REMAINING"
                  ? "Quyết toán phần còn lại"
                  : "Đặt cọc giữ chỗ (30%)"}
              </span>
            </div>
            {Number(result?.amount) > 0 && (
              <div className="flex justify-between gap-4 pt-1 border-t border-studio-border/60">
                <span className="text-studio-muted font-medium">Số tiền giao dịch</span>
                <span className="font-bold text-base text-studio-accent-dark tabular-nums">
                  {formatVND(result.amount)}
                </span>
              </div>
            )}
            {result?.bankCode && (
              <div className="flex justify-between gap-4">
                <span className="text-studio-muted">Ngân hàng</span>
                <span className="font-semibold text-studio-text">{result.bankCode}</span>
              </div>
            )}
            {result?.transactionNo && result.transactionNo !== "0" && (
              <div className="flex justify-between gap-4">
                <span className="text-studio-muted">Mã giao dịch VNPay</span>
                <span className="font-mono font-semibold text-studio-text tabular-nums">
                  {result.transactionNo}
                </span>
              </div>
            )}
            {result?.payDate && (
              <div className="flex justify-between gap-4">
                <span className="text-studio-muted">Thời gian</span>
                <span className="font-medium text-studio-text tabular-nums">
                  {formatVnpPayDate(result.payDate)}
                </span>
              </div>
            )}
          </div>

          <div className="flex items-center justify-center gap-2.5 text-xs text-studio-dark bg-studio-cream/70 border border-studio-border rounded-2xl px-4 py-3 font-medium">
            <ShieldCheck className="w-4 h-4 shrink-0 text-studio-dark" aria-hidden="true" />
            <span>Giao dịch được bảo vệ &amp; đối soát tự động bằng chữ ký số HMAC-SHA512</span>
          </div>

          {retryError && (
            <div
              role="alert"
              className="p-3.5 rounded-2xl bg-red-50 border border-red-200 text-red-800 text-xs font-medium flex items-start gap-2"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{retryError}</span>
            </div>
          )}

          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-1">
            {!isSuccess && result?.bookingId && (
              <button
                type="button"
                onClick={handleRetryPayment}
                disabled={retrying}
                className="w-full sm:flex-1 min-h-[48px] inline-flex items-center justify-center gap-2 px-6 py-3 rounded-full bg-studio-dark hover:bg-studio-primary-hover disabled:opacity-50 text-white text-sm font-semibold shadow-sm cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-studio-dark focus-visible:ring-offset-2"
              >
                {retrying ? (
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                ) : (
                  <CreditCard className="w-4 h-4" aria-hidden="true" />
                )}
                <span>{retrying ? "Đang chuyển hướng..." : "Thanh toán lại qua VNPay"}</span>
              </button>
            )}
            <Link
              to="/tai-khoan?tab=bookings"
              className="w-full sm:flex-1 min-h-[48px] inline-flex items-center justify-center gap-2 px-6 py-3 rounded-full bg-studio-accent-dark hover:bg-studio-dark text-white text-sm font-semibold shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-studio-dark focus-visible:ring-offset-2"
            >
              <span>Xem lịch chụp của tôi</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </Link>
            <Link
              to="/"
              className="w-full sm:w-auto min-h-[48px] inline-flex items-center justify-center gap-1.5 px-5 py-3 rounded-full border border-studio-border text-studio-text hover:bg-studio-cream-soft hover:border-studio-dark/40 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-studio-dark focus-visible:ring-offset-2"
            >
              <RotateCcw className="w-4 h-4" aria-hidden="true" />
              <span>Trang chủ</span>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
