import { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  CreditCard,
  ShieldCheck,
  CheckCircle2,
  Clock,
  Lock,
  Sparkles,
  Info,
  RotateCcw,
  ExternalLink,
  AlertCircle,
  Calendar,
  UserCheck,
  FileText,
  Check,
  Loader2,
  X,
} from "lucide-react";
import axiosClient from "../../api/axiosClient";
import { formatVND, calculateDeposit } from "../../utils/format";

const DRAFT_KEY = "bo_studio_booking_draft";
const PENDING_QR_KEY = "bo_studio_pending_qr";

function readStorageJson(key) {
  try {
    const raw = sessionStorage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

const TIME_SLOTS = [
  "08:30 - 10:30",
  "10:30 - 12:30",
  "13:30 - 15:30",
  "15:30 - 17:30",
  "18:00 - 20:00",
];

export default function BookingForm({
  services = [],
  photographers = [],
  user = null,
  initialServiceId = "",
  initialConceptId = "",
  initialPhotographerId = "",
}) {
  const navigate = useNavigate();
  const savedDraft = readStorageJson(DRAFT_KEY);
  const savedPendingQr = readStorageJson(PENDING_QR_KEY);
  const hasValidPendingQr =
    Boolean(user?.role === "CUSTOMER" && savedPendingQr?.bookingId) &&
    (!savedPendingQr.expiresAt || new Date(savedPendingQr.expiresAt).getTime() > Date.now());

  const [selectedServiceId, setSelectedServiceId] = useState(
    initialServiceId || savedDraft?.selectedServiceId || ""
  );
  const [selectedConceptId, setSelectedConceptId] = useState(
    initialConceptId || (initialServiceId ? "" : savedDraft?.selectedConceptId || "")
  );
  const [selectedPhotographerId, setSelectedPhotographerId] = useState(
    initialPhotographerId || savedDraft?.selectedPhotographerId || ""
  );
  const [bookingDate, setBookingDate] = useState(savedDraft?.bookingDate || "");
  const [selectedTimeSlot, setSelectedTimeSlot] = useState(savedDraft?.selectedTimeSlot || "");
  const [bookedSlots, setBookedSlots] = useState([]);
  const paymentMethod = "VNPAY";
  const [clientNote, setClientNote] = useState(savedDraft?.clientNote || "");
  const [policyAccepted, setPolicyAccepted] = useState(false);
  const [availableCredits, setAvailableCredits] = useState([]);
  const [selectedCreditId, setSelectedCreditId] = useState("");
  const [restoredFromDraft, setRestoredFromDraft] = useState(Boolean(savedDraft && user?.role === "CUSTOMER"));
  const [isLoading, setIsLoading] = useState(false);
  const [redirectingVnpay, setRedirectingVnpay] = useState(false);
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [successBookingId, setSuccessBookingId] = useState(hasValidPendingQr ? savedPendingQr.bookingId : "");
  const [successDepositAmount, setSuccessDepositAmount] = useState(
    hasValidPendingQr ? Number(savedPendingQr.depositAmount || 0) : 0
  );
  const [successExpiresAt, setSuccessExpiresAt] = useState(
    hasValidPendingQr ? savedPendingQr.expiresAt : undefined
  );
  const [isDepositPaid, setIsDepositPaid] = useState(false);
  const [onLeavePhotographerIds, setOnLeavePhotographerIds] = useState([]);

  const selectedService = services.find((s) => s.id === selectedServiceId);
  const selectedConcept = selectedService?.concepts?.find((c) => c.id === selectedConceptId);
  const selectedPhotographer = photographers.find((p) => p.id === selectedPhotographerId);

  const clearFieldError = (field) => {
    setFieldErrors((prev) => (prev[field] ? { ...prev, [field]: "" } : prev));
  };

  // Đóng modal đăng nhập bằng phím Escape
  useEffect(() => {
    if (!showAuthModal) return undefined;
    const handleKeyDown = (e) => {
      if (e.key === "Escape") setShowAuthModal(false);
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [showAuthModal]);

  // Tự động tải các khoản cọc bảo lưu (BAO_LUU) còn hạn khi khách hàng đã đăng nhập
  useEffect(() => {
    if (user?.role !== "CUSTOMER") {
      setAvailableCredits([]);
      setSelectedCreditId("");
      return;
    }
    let cancelled = false;
    axiosClient
      .get("/api/bookings/my-credits")
      .then((res) => {
        if (!cancelled) {
          setAvailableCredits(res.data?.data || []);
        }
      })
      .catch(() => {
        if (!cancelled) setAvailableCredits([]);
      });
    return () => {
      cancelled = true;
    };
  }, [user?.role, user?.userId]);

  const basePrice = selectedService ? Number(selectedService.basePrice) : 0;
  const extraPrice = selectedConcept ? Number(selectedConcept.extraPrice) : 0;
  const totalPrice = basePrice + extraPrice;
  const depositAmount = calculateDeposit(totalPrice);

  const selectedCredit = availableCredits.find((c) => c.bookingId === selectedCreditId) || null;
  const appliedCreditAmount = selectedCredit ? Math.min(Number(selectedCredit.creditAmount || 0), totalPrice) : 0;
  const amountDueNow = Math.max(0, depositAmount - appliedCreditAmount);

  // Luôn đảm bảo Concept đang chọn thuộc đúng Gói dịch vụ hiện tại (chống lỗi 400 khi đổi gói)
  useEffect(() => {
    if (!selectedServiceId || services.length === 0) return;
    const svc = services.find((s) => s.id === selectedServiceId);
    const belongsToService = Boolean(svc?.concepts?.some((c) => c.id === selectedConceptId));
    if (selectedConceptId && !belongsToService) {
      setSelectedConceptId("");
    }
  }, [selectedServiceId, selectedConceptId, services]);

  // Kiểm tra lịch nghỉ phép chỉ khi đổi ngày chụp (có AbortController chống race condition)
  useEffect(() => {
    if (!bookingDate) {
      setOnLeavePhotographerIds([]);
      return undefined;
    }
    const controller = new AbortController();
    const fetchOnLeave = async () => {
      try {
        const res = await axiosClient.get("/api/photographers/leaves", {
          params: { date: bookingDate },
          signal: controller.signal,
        });
        const leaveIds = res.data?.photographerIds || [];
        setOnLeavePhotographerIds(leaveIds);
        setSelectedPhotographerId((prev) => (leaveIds.includes(prev) ? "" : prev));
      } catch (err) {
        if (err?.name !== "CanceledError" && err?.code !== "ERR_CANCELED") {
          setOnLeavePhotographerIds([]);
        }
      }
    };
    fetchOnLeave();
    return () => controller.abort();
  }, [bookingDate]);

  // Kiểm tra khung giờ trống chỉ khi đổi thợ / ngày / concept (có AbortController chống race condition)
  useEffect(() => {
    if (!selectedPhotographerId || !bookingDate) {
      setBookedSlots([]);
      return undefined;
    }
    const controller = new AbortController();
    const fetchSlots = async () => {
      try {
        const res = await axiosClient.get("/api/bookings/booked-slots", {
          params: {
            photographerId: selectedPhotographerId,
            date: bookingDate,
            conceptId: selectedConceptId || undefined,
          },
          signal: controller.signal,
        });
        const slots = res.data?.data || [];
        setBookedSlots(slots);
        setSelectedTimeSlot((prev) => (slots.includes(prev) ? "" : prev));
      } catch (err) {
        if (err?.name !== "CanceledError" && err?.code !== "ERR_CANCELED") {
          setBookedSlots([]);
        }
      }
    };
    fetchSlots();
    return () => controller.abort();
  }, [selectedPhotographerId, bookingDate, selectedConceptId]);

  const saveDraftAndNavigateAuth = (authPath) => {
    try {
      sessionStorage.setItem(
        DRAFT_KEY,
        JSON.stringify({
          selectedServiceId,
          selectedConceptId,
          selectedPhotographerId,
          bookingDate,
          selectedTimeSlot,
          clientNote,
        })
      );
    } catch {
      // Bỏ qua nếu trình duyệt chặn sessionStorage
    }
    navigate(`${authPath}?redirect=${encodeURIComponent("/dat-lich")}`);
  };

  const handleResetPendingQr = () => {
    try {
      sessionStorage.removeItem(PENDING_QR_KEY);
    } catch {
      // ignore
    }
    setSuccessBookingId("");
    setSuccessDepositAmount(0);
    setSuccessExpiresAt(undefined);
    setIsDepositPaid(false);
  };

  const minDate = new Date(Date.now() + 7 * 60 * 60 * 1000 + 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

  const redirectToVnpay = async (targetBookingId) => {
    setError("");
    setRedirectingVnpay(true);
    try {
      const payRes = await axiosClient.post("/api/payments/vnpay/create-url", {
        bookingId: targetBookingId,
        paymentType: "DEPOSIT",
      });
      if (payRes.data?.success && payRes.data.paymentUrl) {
        window.location.href = payRes.data.paymentUrl;
        return true;
      }
      setError(payRes.data?.error || "Không thể khởi tạo phiên thanh toán VNPay.");
      return false;
    } catch (payErr) {
      setError(payErr?.response?.data?.error || "Không thể kết nối Cổng thanh toán VNPay.");
      return false;
    } finally {
      setRedirectingVnpay(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    if (!user) {
      setShowAuthModal(true);
      return;
    }
    if (user.role !== "CUSTOMER") {
      setError("Tài khoản nhân sự không dùng để tự đặt lịch. Vui lòng chuyển sang cổng quản trị tương ứng.");
      return;
    }

    const nextErrors = {};
    if (!selectedServiceId) nextErrors.service = "Vui lòng chọn một gói dịch vụ chụp ảnh.";
    if (!bookingDate) nextErrors.bookingDate = "Vui lòng chọn ngày chụp mong muốn.";
    if (!selectedPhotographerId) nextErrors.photographer = "Vui lòng chọn nhiếp ảnh gia hoặc để Studio tự sắp xếp.";
    if (!selectedTimeSlot) nextErrors.timeSlot = "Vui lòng chọn khung giờ chụp còn trống.";
    if (!policyAccepted) {
      nextErrors.policy =
        "Vui lòng đánh dấu đồng ý với Chính sách đặt cọc và hủy/đổi lịch của Bơ Studio trước khi tiếp tục.";
    }

    setFieldErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      const firstError =
        nextErrors.service ||
        nextErrors.bookingDate ||
        nextErrors.photographer ||
        nextErrors.timeSlot ||
        nextErrors.policy;
      setError(firstError);
      return;
    }

    setIsLoading(true);
    try {
      const res = await axiosClient.post("/api/bookings", {
        serviceId: selectedServiceId,
        conceptId: selectedConceptId || undefined,
        photographerId: selectedPhotographerId,
        bookingDate,
        timeSlot: selectedTimeSlot,
        paymentMethod,
        clientNote,
        policyAccepted: true,
        creditBookingId: selectedCreditId || undefined,
      });
      if (res.data?.success && res.data.bookingId) {
        const coveredByCredit = Boolean(res.data.depositCoveredByCredit);
        const dueNow = Number(res.data.amountDueNow ?? amountDueNow);
        try {
          sessionStorage.removeItem(DRAFT_KEY);
          if (coveredByCredit) {
            sessionStorage.removeItem(PENDING_QR_KEY);
          } else {
            sessionStorage.setItem(
              PENDING_QR_KEY,
              JSON.stringify({
                bookingId: res.data.bookingId,
                depositAmount: dueNow,
                expiresAt: res.data.expiresAt,
              })
            );
          }
        } catch {
          // ignore
        }
        setRestoredFromDraft(false);
        setSuccessBookingId(res.data.bookingId);
        setSuccessDepositAmount(dueNow);
        setSuccessExpiresAt(res.data.expiresAt);

        if (coveredByCredit || dueNow <= 0) {
          // Tiền cọc bảo lưu đã đủ (hoặc lớn hơn) cọc 30% -> Chốt lịch DA_COC ngay không cần qua VNPay
          setIsDepositPaid(true);
          setAvailableCredits((prev) => prev.filter((c) => c.bookingId !== selectedCreditId));
          setSelectedCreditId("");
        } else {
          // Chuyển hướng sang VNPay để thanh toán cọc (hoặc phần cọc bù chênh lệch)
          await redirectToVnpay(res.data.bookingId);
        }
      } else {
        setError(res.data?.error || "Đã xảy ra lỗi. Vui lòng thử lại.");
      }
    } catch (err) {
      setError(err?.response?.data?.error || "Đã xảy ra lỗi khi đặt lịch.");
    } finally {
      setIsLoading(false);
    }
  };

  // Chặn nhầm vai trò: Admin / Nhiếp ảnh gia không tự đặt lịch trên cổng khách
  if (user && user.role !== "CUSTOMER") {
    const isAdmin = user.role === "ADMIN";
    return (
      <div className="max-w-2xl mx-auto bg-studio-surface rounded-3xl p-8 sm:p-10 border border-studio-border text-center space-y-5 shadow-sm">
        <div className="w-14 h-14 rounded-2xl bg-studio-cream text-studio-dark border border-studio-border flex items-center justify-center mx-auto">
          <Info className="w-7 h-7" aria-hidden="true" />
        </div>
        <h2 className="font-serif text-2xl font-bold text-studio-text">
          Bạn Đang Đăng Nhập Với Vai Trò {isAdmin ? "Quản Trị Viên" : "Nhiếp Ảnh Gia"}
        </h2>
        <p className="text-sm text-studio-muted leading-relaxed max-w-lg mx-auto">
          {isAdmin
            ? "Để tạo đơn đặt lịch hộ khách hàng từ tư vấn hoặc tại quầy, vui lòng sử dụng nút 'Tạo đơn từ tư vấn / Tại quầy' trong mục Quản lý Đơn đặt lịch."
            : "Trang đặt lịch chỉ dành cho tài khoản Khách hàng. Bạn có thể quay lại Cổng Nhiếp Ảnh Gia để theo dõi lịch chụp được phân công và tải ảnh cho khách."}
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <Link
            to={isAdmin ? "/admin/bookings" : "/photographer"}
            className="min-h-[44px] inline-flex items-center justify-center px-6 py-2.5 rounded-full bg-studio-dark hover:bg-studio-primary-hover text-white text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-studio-dark focus-visible:ring-offset-2"
          >
            {isAdmin ? "Đi tới Quản lý đơn đặt lịch" : "Về Cổng Nhiếp Ảnh Gia"}
          </Link>
          <Link
            to="/"
            className="min-h-[44px] inline-flex items-center justify-center px-6 py-2.5 rounded-full border border-studio-border text-studio-text hover:bg-studio-cream-soft text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-studio-dark focus-visible:ring-offset-2"
          >
            Về trang chủ
          </Link>
        </div>
      </div>
    );
  }

  if (successBookingId) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-8 sm:py-12 animate-fade-in">
        <div className="text-center mb-8 space-y-3">
          <div
            className={`w-16 h-16 rounded-2xl mx-auto flex items-center justify-center shadow-xs ${
              isDepositPaid
                ? "bg-emerald-700 text-white"
                : "bg-studio-cream text-studio-dark border border-studio-border"
            }`}
          >
            {isDepositPaid ? (
              <CheckCircle2 className="w-8 h-8" aria-hidden="true" />
            ) : (
              <Clock className="w-8 h-8" aria-hidden="true" />
            )}
          </div>
          <h2 className="font-serif text-2xl sm:text-3xl text-studio-text font-bold">
            {isDepositPaid ? "Xác Nhận Đặt Cọc Thành Công!" : "Yêu Cầu Giữ Chỗ Đã Được Tiếp Nhận"}
          </h2>
          <div
            className={`inline-flex items-center gap-2 px-4 py-1.5 rounded-full text-xs font-bold shadow-2xs ${
              isDepositPaid
                ? "bg-emerald-50 text-emerald-900 border border-emerald-300"
                : "bg-amber-50 text-amber-950 border border-amber-300"
            }`}
          >
            {isDepositPaid ? (
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700 shrink-0" aria-hidden="true" />
            ) : (
              <Clock className="w-3.5 h-3.5 text-amber-700 shrink-0" aria-hidden="true" />
            )}
            <span>
              {isDepositPaid
                ? "Trạng thái: ĐÃ CỌC (Lịch chụp đã được chốt chính thức)"
                : "Trạng thái: TẠM GIỮ CHỖ (Chưa chốt lịch — Chờ thanh toán cọc)"}
            </span>
          </div>
        </div>

        {isDepositPaid ? (
          <div className="bg-studio-surface rounded-3xl border border-emerald-200 p-6 sm:p-8 shadow-sm space-y-4 mb-8">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-emerald-100">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-2xl bg-emerald-700 text-white flex items-center justify-center shrink-0">
                  <CheckCircle2 className="w-5 h-5" aria-hidden="true" />
                </div>
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-emerald-800">
                    Chốt Lịch Thành Công Bằng Cọc Bảo Lưu
                  </p>
                  <p className="text-sm font-bold text-studio-text font-mono tabular-nums">
                    Mã đơn chụp: #{String(successBookingId).slice(0, 8).toUpperCase()}
                  </p>
                </div>
              </div>
              <div className="text-right">
                <p className="text-xs text-studio-muted">Cần thanh toán thêm</p>
                <p className="text-xl font-bold text-emerald-800 tabular-nums">{formatVND(0)}</p>
              </div>
            </div>
            <p className="text-sm text-studio-muted leading-relaxed">
              Tiền cọc bảo lưu của bạn đã được khấu trừ tự động để chốt lịch chụp chính thức. Phòng chụp và nhiếp ảnh gia đã được khóa lịch riêng — bạn không cần thanh toán thêm qua VNPay.
            </p>
          </div>
        ) : (
          <div className="bg-studio-surface rounded-3xl border border-studio-border p-6 sm:p-8 shadow-sm space-y-5 mb-8">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-studio-border">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-2xl bg-studio-dark text-white flex items-center justify-center shrink-0">
                  <CreditCard className="w-5 h-5" aria-hidden="true" />
                </div>
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-studio-dark">
                    Cổng Thanh Toán Trực Tuyến VNPay
                  </p>
                  <p className="text-sm font-bold text-studio-text font-mono tabular-nums">
                    Mã đơn giữ chỗ: #{String(successBookingId).slice(0, 8).toUpperCase()}
                  </p>
                </div>
              </div>
              <div className="text-right">
                <p className="text-xs text-studio-muted">Số tiền cọc cần đóng</p>
                <p className="text-xl font-bold text-studio-accent-dark tabular-nums">
                  {formatVND(successDepositAmount ?? depositAmount)}
                </p>
              </div>
            </div>

            <p className="text-sm text-studio-muted leading-relaxed">
              Lịch chụp của bạn đang được tạm giữ trong <strong className="text-studio-text">15 phút</strong>. Bấm nút bên dưới để chuyển sang cổng thanh toán bảo mật <strong className="text-studio-text">VNPay</strong> (hỗ trợ Thẻ ATM nội địa, VNPay-QR, Visa/Mastercard) và chốt lịch tự động ngay lập tức.
            </p>

            {error && (
              <div
                role="alert"
                className="p-3.5 rounded-2xl bg-red-50 border border-red-200 text-red-800 text-xs font-medium flex items-start gap-2"
              >
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{error}</span>
              </div>
            )}

            <button
              type="button"
              disabled={redirectingVnpay}
              onClick={() => redirectToVnpay(successBookingId)}
              className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 py-3.5 px-6 rounded-full bg-studio-dark hover:bg-studio-primary-hover disabled:opacity-50 text-white font-semibold text-sm shadow-sm transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-studio-dark focus-visible:ring-offset-2"
            >
              {redirectingVnpay ? (
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              ) : (
                <ExternalLink className="w-4 h-4" aria-hidden="true" />
              )}
              <span>
                {redirectingVnpay
                  ? "Đang chuyển hướng sang cổng VNPay..."
                  : `Thanh toán cọc ${formatVND(successDepositAmount ?? depositAmount)} qua VNPay`}
              </span>
            </button>
          </div>
        )}

        <div className="flex flex-col sm:flex-row items-center justify-center gap-3 max-w-lg mx-auto">
          <Link
            to="/tai-khoan?tab=bookings"
            onClick={() => {
              try {
                sessionStorage.removeItem(PENDING_QR_KEY);
              } catch {
                // ignore
              }
            }}
            className="w-full sm:flex-1 min-h-[48px] inline-flex items-center justify-center py-3 px-6 rounded-full bg-studio-accent-dark hover:bg-studio-dark text-white font-semibold text-sm text-center transition-colors shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-studio-dark focus-visible:ring-offset-2"
          >
            Xem lịch chụp của tôi
          </Link>
          <button
            type="button"
            onClick={handleResetPendingQr}
            className="w-full sm:w-auto min-h-[48px] inline-flex items-center justify-center gap-1.5 px-5 py-3 rounded-full border border-studio-border bg-studio-surface text-studio-dark hover:bg-studio-cream-soft font-semibold text-sm transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-studio-dark focus-visible:ring-offset-2"
          >
            <RotateCcw className="w-4 h-4" aria-hidden="true" />
            <span>Đặt thêm lịch khác</span>
          </button>
        </div>
      </div>
    );
  }

  // Trạng thái hoàn thành trực quan cho thanh tiến trình 3 bước
  const step1Done = Boolean(selectedServiceId);
  const step2Done = Boolean(bookingDate && selectedPhotographerId && selectedTimeSlot);
  const step3Done = Boolean(policyAccepted);

  const formSteps = [
    { num: 1, title: "Chọn Gói & Concept", done: step1Done },
    { num: 2, title: "Ngày, Thợ & Giờ", done: step2Done },
    { num: 3, title: "Thanh Toán & Xác Nhận", done: step3Done },
  ];

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-6">
      {/* Thanh tiến trình đặt lịch 3 bước */}
      <nav aria-label="Các bước đặt lịch" className="bg-studio-surface rounded-2xl border border-studio-border px-4 sm:px-6 py-4 shadow-2xs">
        <ol className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
          {formSteps.map((s, idx) => {
            const isActive =
              (idx === 0 && !step1Done) ||
              (idx === 1 && step1Done && !step2Done) ||
              (idx === 2 && step1Done && step2Done);
            return (
              <li
                key={s.num}
                aria-current={isActive ? "step" : undefined}
                className={`flex items-center gap-3 px-3.5 py-2.5 rounded-xl border transition-colors ${
                  s.done
                    ? "bg-studio-cream/70 border-studio-primary/50"
                    : isActive
                    ? "bg-studio-cream-soft border-studio-dark/40"
                    : "bg-studio-bg/60 border-studio-border/60"
                }`}
              >
                <span
                  className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold shrink-0 tabular-nums ${
                    s.done
                      ? "bg-studio-dark text-white"
                      : isActive
                      ? "bg-studio-accent-dark text-white"
                      : "bg-studio-surface text-studio-muted border border-studio-border"
                  }`}
                >
                  {s.done ? <Check className="w-4 h-4" aria-hidden="true" /> : s.num}
                </span>
                <div className="min-w-0">
                  <p className="text-[11px] font-medium text-studio-muted">Bước {s.num}/3</p>
                  <p className="text-xs sm:text-sm font-bold text-studio-text truncate">{s.title}</p>
                </div>
              </li>
            );
          })}
        </ol>
      </nav>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Cột trái: Các bước chọn thông tin */}
        <div className="lg:col-span-8 space-y-6">
          {restoredFromDraft && (
            <div
              role="status"
              className="p-4 rounded-2xl bg-studio-cream border border-studio-primary/50 text-studio-dark text-xs sm:text-sm font-medium flex items-center gap-2.5"
            >
              <CheckCircle2 className="w-4 h-4 shrink-0 text-studio-dark" aria-hidden="true" />
              <span>
                Đã tự động khôi phục các lựa chọn đặt lịch trước đó của bạn. Bạn chỉ cần kiểm tra lại và bấm xác nhận!
              </span>
            </div>
          )}

          {!user && (
            <div className="p-4 sm:p-5 rounded-2xl bg-studio-cream-soft border border-studio-border text-xs sm:text-sm text-studio-text flex flex-wrap items-center justify-between gap-3">
              <span className="inline-flex items-start sm:items-center gap-2.5 flex-1 min-w-[220px]">
                <Lock className="w-4 h-4 text-studio-dark shrink-0 mt-0.5 sm:mt-0" aria-hidden="true" />
                <span className="leading-relaxed">
                  Bạn có thể chọn trước gói chụp &amp; khung giờ — hệ thống sẽ tự lưu nháp khi bạn đăng nhập để xác nhận đơn.
                </span>
              </span>
              <button
                type="button"
                onClick={() => saveDraftAndNavigateAuth("/dang-nhap")}
                className="min-h-[44px] px-5 py-2 rounded-full bg-studio-dark hover:bg-studio-primary-hover text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-studio-dark focus-visible:ring-offset-2"
              >
                Đăng nhập ngay
              </button>
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="p-4 rounded-2xl bg-red-50 border border-red-200 text-red-800 text-sm font-medium flex items-start gap-2.5"
            >
              <AlertCircle className="w-5 h-5 shrink-0 text-red-700 mt-0.5" aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}

          {/* Bước 1: Chọn gói dịch vụ & Concept */}
          <section
            aria-labelledby="step-1-heading"
            className="bg-studio-surface rounded-3xl p-6 sm:p-8 border border-studio-border shadow-2xs space-y-5"
          >
            <div className="flex items-center justify-between gap-3 pb-3 border-b border-studio-border/70">
              <div className="flex items-center gap-3">
                <span className="w-8 h-8 rounded-full bg-studio-cream text-studio-dark font-bold text-sm flex items-center justify-center border border-studio-border">
                  1
                </span>
                <div>
                  <h2 id="step-1-heading" className="font-serif text-xl font-bold text-studio-text">
                    Chọn Gói Dịch Vụ &amp; Concept
                  </h2>
                  <p className="text-xs text-studio-muted">Chọn gói chụp phù hợp với nhu cầu của bạn *</p>
                </div>
              </div>
              {selectedService && (
                <span className="hidden sm:inline-flex items-center gap-1 px-3 py-1 rounded-full bg-studio-cream text-studio-dark text-xs font-semibold">
                  <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Đã chọn</span>
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4" role="radiogroup" aria-label="Gói dịch vụ chụp ảnh">
              {services.map((svc) => {
                const isSelected = selectedServiceId === svc.id;
                return (
                  <button
                    type="button"
                    role="radio"
                    aria-checked={isSelected}
                    key={svc.id}
                    onClick={() => {
                      setSelectedServiceId(svc.id);
                      clearFieldError("service");
                    }}
                    className={`min-h-[84px] p-4 rounded-2xl border-2 text-left transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-studio-dark focus-visible:ring-offset-2 ${
                      isSelected
                        ? "border-studio-dark bg-studio-cream/60 shadow-xs"
                        : "border-studio-border bg-studio-surface hover:border-studio-primary hover:bg-studio-cream-soft/60"
                    }`}
                  >
                    <div className="flex justify-between items-start gap-2">
                      <p className="font-bold text-sm text-studio-text leading-snug">{svc.name}</p>
                      <span className="text-xs font-bold text-studio-accent-dark whitespace-nowrap tabular-nums">
                        {formatVND(svc.basePrice)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2 mt-2">
                      <p className="text-xs text-studio-muted inline-flex items-center gap-1.5">
                        <Clock className="w-3.5 h-3.5 text-studio-dark shrink-0" aria-hidden="true" />
                        <span>{svc.duration}</span>
                      </p>
                      {isSelected && (
                        <CheckCircle2 className="w-4 h-4 text-studio-dark shrink-0" aria-hidden="true" />
                      )}
                    </div>
                  </button>
                );
              })}
            </div>

            {fieldErrors.service && (
              <p role="alert" className="text-xs font-medium text-red-700 flex items-center gap-1.5">
                <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>{fieldErrors.service}</span>
              </p>
            )}

            {/* Concept đi kèm */}
            {selectedService?.concepts?.length > 0 && (
              <div className="pt-5 border-t border-studio-border/80 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-semibold text-studio-text">Chọn Concept đi kèm (Tuỳ chọn)</p>
                  <span className="text-xs text-studio-muted">{selectedService.concepts.length} concept khả dụng</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setSelectedConceptId("")}
                    className={`min-h-[56px] p-3.5 rounded-2xl border-2 text-left text-xs transition-all cursor-pointer flex items-center justify-between gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-studio-dark ${
                      !selectedConceptId
                        ? "border-studio-dark bg-studio-cream/60 font-semibold text-studio-text"
                        : "border-studio-border bg-studio-cream-soft/50 text-studio-muted hover:border-studio-primary"
                    }`}
                  >
                    <span>Tư vấn Concept tự do tại Studio (+0 VNĐ)</span>
                    {!selectedConceptId && (
                      <CheckCircle2 className="w-4 h-4 text-studio-dark shrink-0" aria-hidden="true" />
                    )}
                  </button>
                  {selectedService.concepts.map((c) => {
                    const isSelected = selectedConceptId === c.id;
                    return (
                      <button
                        type="button"
                        key={c.id}
                        onClick={() => setSelectedConceptId(c.id)}
                        className={`min-h-[56px] p-3 rounded-2xl border-2 text-left text-xs flex items-center gap-3 transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-studio-dark ${
                          isSelected
                            ? "border-studio-dark bg-studio-cream/60"
                            : "border-studio-border bg-studio-surface hover:border-studio-primary"
                        }`}
                      >
                        <img
                          src={c.imageUrl}
                          alt={c.name}
                          loading="lazy"
                          className="w-11 h-11 rounded-xl object-cover shrink-0 border border-studio-border/60"
                        />
                        <div className="min-w-0 flex-1">
                          <p className="font-semibold text-studio-text truncate">{c.name}</p>
                          <p className="text-xs font-semibold text-studio-accent-dark tabular-nums mt-0.5">
                            {c.extraPrice > 0 ? `+${formatVND(c.extraPrice)}` : "Miễn phí"}
                          </p>
                        </div>
                        {isSelected && (
                          <CheckCircle2 className="w-4 h-4 text-studio-dark shrink-0" aria-hidden="true" />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </section>

          {/* Bước 2: Chọn ngày, Nhiếp ảnh gia & Khung giờ */}
          <section
            aria-labelledby="step-2-heading"
            className="bg-studio-surface rounded-3xl p-6 sm:p-8 border border-studio-border shadow-2xs space-y-6"
          >
            <div className="flex items-center gap-3 pb-3 border-b border-studio-border/70">
              <span className="w-8 h-8 rounded-full bg-studio-cream text-studio-dark font-bold text-sm flex items-center justify-center border border-studio-border">
                2
              </span>
              <div>
                <h2 id="step-2-heading" className="font-serif text-xl font-bold text-studio-text">
                  Chọn Ngày, Nhiếp Ảnh Gia &amp; Khung Giờ
                </h2>
                <p className="text-xs text-studio-muted">Lịch trống được cập nhật trực tiếp theo thời gian thực</p>
              </div>
            </div>

            {/* Ngày chụp */}
            <div>
              <label
                htmlFor="booking-date"
                className="flex items-center gap-1.5 text-xs font-semibold text-studio-text mb-2"
              >
                <Calendar className="w-3.5 h-3.5 text-studio-dark" aria-hidden="true" />
                <span>Ngày chụp *</span>
              </label>
              <input
                id="booking-date"
                type="date"
                min={minDate}
                value={bookingDate}
                aria-invalid={Boolean(fieldErrors.bookingDate)}
                aria-describedby={fieldErrors.bookingDate ? "booking-date-error" : "booking-date-hint"}
                onChange={(e) => {
                  setBookingDate(e.target.value);
                  clearFieldError("bookingDate");
                }}
                className={`w-full sm:w-72 min-h-[46px] px-4 py-2.5 rounded-xl border bg-studio-cream-soft focus:bg-studio-surface text-sm text-studio-text font-medium tabular-nums focus:outline-none focus-visible:ring-2 focus-visible:ring-studio-dark transition-colors ${
                  fieldErrors.bookingDate
                    ? "border-red-500 focus:border-red-600"
                    : "border-studio-border focus:border-studio-dark"
                }`}
                required
              />
              <p id="booking-date-hint" className="mt-1.5 text-xs text-studio-muted">
                Vui lòng đặt trước tối thiểu 1 ngày để Studio chuẩn bị bối cảnh chu đáo nhất.
              </p>
              {fieldErrors.bookingDate && (
                <p id="booking-date-error" role="alert" className="mt-1.5 text-xs font-medium text-red-700 flex items-center gap-1.5">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>{fieldErrors.bookingDate}</span>
                </p>
              )}
            </div>

            {/* Nhiếp ảnh gia */}
            <div>
              <p className="flex items-center gap-1.5 text-xs font-semibold text-studio-text mb-2.5">
                <UserCheck className="w-3.5 h-3.5 text-studio-dark" aria-hidden="true" />
                <span>Chọn Nhiếp ảnh gia *</span>
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3" role="radiogroup" aria-label="Chọn nhiếp ảnh gia">
                <button
                  type="button"
                  role="radio"
                  aria-checked={selectedPhotographerId === "auto"}
                  onClick={() => {
                    setSelectedPhotographerId("auto");
                    clearFieldError("photographer");
                  }}
                  className={`min-h-[68px] p-3.5 rounded-2xl border-2 text-left transition-all cursor-pointer flex items-center justify-between gap-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-studio-dark ${
                    selectedPhotographerId === "auto"
                      ? "border-studio-dark bg-studio-cream/60"
                      : "border-studio-border bg-studio-surface hover:border-studio-primary"
                  }`}
                >
                  <div>
                    <p className="font-bold text-sm text-studio-text flex items-center gap-1.5">
                      <Sparkles className="w-4 h-4 text-studio-dark shrink-0" aria-hidden="true" />
                      <span>Studio tự sắp xếp</span>
                    </p>
                    <p className="text-xs text-studio-muted mt-0.5">
                      Hệ thống tự chọn thợ ảnh trống lịch phù hợp nhất
                    </p>
                  </div>
                  {selectedPhotographerId === "auto" && (
                    <CheckCircle2 className="w-4 h-4 text-studio-dark shrink-0" aria-hidden="true" />
                  )}
                </button>

                {photographers.map((p) => {
                  const isLeave = onLeavePhotographerIds.includes(p.id);
                  const isSelected = selectedPhotographerId === p.id;
                  return (
                    <button
                      type="button"
                      role="radio"
                      aria-checked={isSelected}
                      key={p.id}
                      disabled={isLeave}
                      onClick={() => {
                        setSelectedPhotographerId(p.id);
                        clearFieldError("photographer");
                      }}
                      className={`min-h-[68px] p-3.5 rounded-2xl border-2 text-left flex items-center gap-3 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-studio-dark ${
                        isLeave
                          ? "opacity-55 cursor-not-allowed bg-studio-bg border-studio-border"
                          : isSelected
                          ? "border-studio-dark bg-studio-cream/60 cursor-pointer"
                          : "border-studio-border bg-studio-surface hover:border-studio-primary cursor-pointer"
                      }`}
                    >
                      <img
                        src={p.avatarUrl}
                        alt={p.fullName}
                        loading="lazy"
                        className="w-11 h-11 rounded-full object-cover shrink-0 border border-studio-border"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="font-bold text-sm text-studio-text truncate">{p.fullName}</p>
                        <p className={`text-xs truncate ${isLeave ? "text-red-700 font-medium" : "text-studio-muted"}`}>
                          {isLeave ? "Đang nghỉ phép ngày này" : p.specialty}
                        </p>
                      </div>
                      {isSelected && !isLeave && (
                        <CheckCircle2 className="w-4 h-4 text-studio-dark shrink-0" aria-hidden="true" />
                      )}
                    </button>
                  );
                })}
              </div>
              {fieldErrors.photographer && (
                <p role="alert" className="mt-2 text-xs font-medium text-red-700 flex items-center gap-1.5">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>{fieldErrors.photographer}</span>
                </p>
              )}
            </div>

            {/* Khung giờ */}
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
                <p className="flex items-center gap-1.5 text-xs font-semibold text-studio-text">
                  <Clock className="w-3.5 h-3.5 text-studio-dark" aria-hidden="true" />
                  <span>Chọn Khung giờ *</span>
                </p>
                <span className="text-xs text-studio-muted">Mỗi ca chụp kéo dài 2 giờ riêng tư</span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3" role="radiogroup" aria-label="Chọn khung giờ chụp">
                {TIME_SLOTS.map((slot) => {
                  const isBooked = bookedSlots.includes(slot);
                  const isSelected = selectedTimeSlot === slot;
                  return (
                    <button
                      type="button"
                      role="radio"
                      aria-checked={isSelected}
                      key={slot}
                      disabled={isBooked}
                      onClick={() => {
                        setSelectedTimeSlot(slot);
                        clearFieldError("timeSlot");
                      }}
                      className={`min-h-[46px] py-2.5 px-3 rounded-xl border text-xs sm:text-sm font-semibold tabular-nums transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-studio-dark ${
                        isBooked
                          ? "bg-studio-bg text-studio-muted/70 border-studio-border line-through cursor-not-allowed"
                          : isSelected
                          ? "bg-studio-dark text-white border-studio-dark shadow-xs cursor-pointer"
                          : "bg-studio-cream-soft text-studio-text border-studio-border hover:border-studio-dark hover:bg-studio-cream/70 cursor-pointer"
                      }`}
                    >
                      <span>{slot}</span>
                      {isBooked && <span className="block text-[10px] no-underline font-normal">Đã kín</span>}
                    </button>
                  );
                })}
              </div>
              {fieldErrors.timeSlot && (
                <p role="alert" className="mt-2 text-xs font-medium text-red-700 flex items-center gap-1.5">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>{fieldErrors.timeSlot}</span>
                </p>
              )}
            </div>
          </section>

          {/* Bước 3: Phương thức thanh toán VNPay & Ghi chú */}
          <section
            aria-labelledby="step-3-heading"
            className="bg-studio-surface rounded-3xl p-6 sm:p-8 border border-studio-border shadow-2xs space-y-5"
          >
            <div className="flex items-center gap-3 pb-3 border-b border-studio-border/70">
              <span className="w-8 h-8 rounded-full bg-studio-cream text-studio-dark font-bold text-sm flex items-center justify-center border border-studio-border">
                3
              </span>
              <div>
                <h2 id="step-3-heading" className="font-serif text-xl font-bold text-studio-text">
                  Thanh Toán Cọc &amp; Ghi Chú Cho Studio
                </h2>
                <p className="text-xs text-studio-muted">Thanh toán bảo mật qua cổng VNPay, chốt lịch tự động</p>
              </div>
            </div>

            <div className="p-4 sm:p-5 rounded-2xl border-2 border-studio-primary bg-studio-cream-soft flex items-start gap-3.5">
              <div className="w-11 h-11 rounded-xl bg-studio-dark text-white flex items-center justify-center shrink-0">
                <CreditCard className="w-5 h-5" aria-hidden="true" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-sm font-bold text-studio-text">
                    Cổng thanh toán trực tuyến VNPay
                  </p>
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-studio-surface border border-studio-border text-xs font-semibold text-studio-dark">
                    <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Xác nhận tức thì</span>
                  </span>
                </div>
                <p className="text-xs text-studio-muted mt-1.5 leading-relaxed">
                  Hỗ trợ thanh toán cọc 30% qua Thẻ ATM / Tài khoản ngân hàng nội địa, VNPay-QR và Thẻ quốc tế — hệ thống tự động xác nhận lịch chụp ngay khi giao dịch hoàn tất.
                </p>
              </div>
            </div>

            <div>
              <label
                htmlFor="booking-note"
                className="flex items-center gap-1.5 text-xs font-semibold text-studio-text mb-2"
              >
                <FileText className="w-3.5 h-3.5 text-studio-dark" aria-hidden="true" />
                <span>Ghi chú cho Studio (Tuỳ chọn)</span>
              </label>
              <textarea
                id="booking-note"
                rows={3}
                value={clientNote}
                onChange={(e) => setClientNote(e.target.value)}
                placeholder="Ví dụ: Mong muốn chụp tone màu film ấm, cần hỗ trợ trang phục hoặc đạo cụ..."
                className="w-full p-4 rounded-2xl border border-studio-border bg-studio-cream-soft focus:bg-studio-surface text-sm text-studio-text placeholder:text-studio-muted/70 focus:outline-none focus-visible:ring-2 focus-visible:ring-studio-dark focus:border-studio-dark resize-none transition-colors"
              />
            </div>
          </section>
        </div>

        {/* Cột phải: Tóm tắt đơn sticky */}
        <aside className="lg:col-span-4 lg:sticky lg:top-24">
          <div className="bg-studio-surface rounded-3xl border border-studio-border shadow-sm overflow-hidden">
            <div className="bg-studio-cream/80 px-6 py-4 border-b border-studio-border">
              <h3 className="font-serif text-xl font-bold text-studio-text">Tóm Tắt Đơn Chụp</h3>
              <p className="text-xs text-studio-muted mt-0.5">Kiểm tra lại lựa chọn trước khi đặt cọc</p>
            </div>

            <div className="p-6 space-y-5">
              <dl className="space-y-3 text-sm">
                <div className="flex justify-between gap-3">
                  <dt className="text-studio-muted shrink-0">Gói dịch vụ</dt>
                  <dd className="font-semibold text-studio-text text-right">
                    {selectedService?.name || "Chưa chọn"}
                  </dd>
                </div>
                {selectedConcept && (
                  <div className="flex justify-between gap-3">
                    <dt className="text-studio-muted shrink-0">Concept</dt>
                    <dd className="font-semibold text-studio-dark text-right">{selectedConcept.name}</dd>
                  </div>
                )}
                <div className="flex justify-between gap-3">
                  <dt className="text-studio-muted shrink-0">Nhiếp ảnh gia</dt>
                  <dd className="font-semibold text-studio-text text-right">
                    {selectedPhotographerId === "auto"
                      ? "Studio tự sắp xếp"
                      : selectedPhotographer?.fullName || "Chưa chọn"}
                  </dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-studio-muted shrink-0">Ngày &amp; Giờ</dt>
                  <dd className="font-semibold text-studio-text text-right tabular-nums">
                    {bookingDate || "--"} {selectedTimeSlot ? `(${selectedTimeSlot})` : ""}
                  </dd>
                </div>
              </dl>

              <div className="pt-4 border-t border-studio-border space-y-2.5">
                <div className="flex justify-between items-baseline text-sm">
                  <span className="text-studio-muted">Tổng chi phí</span>
                  <span className="font-bold text-lg text-studio-text tabular-nums">
                    {formatVND(totalPrice)}
                  </span>
                </div>
                <div className="flex justify-between items-center text-sm bg-studio-cream-soft p-3.5 rounded-2xl border border-studio-border">
                  <span className="font-semibold text-studio-dark">Tiền cọc giữ lịch (30%)</span>
                  <span className="font-bold text-lg text-studio-accent-dark tabular-nums">
                    {formatVND(depositAmount)}
                  </span>
                </div>

                {/* Tùy chọn áp dụng Tiền cọc Bảo lưu (Booking Credit) nếu khách đang có */}
                {availableCredits.length > 0 && (
                  <div className="rounded-2xl bg-studio-cream/70 border border-studio-primary/60 p-4 space-y-2.5 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <label htmlFor="booking-credit-select" className="font-bold text-studio-dark">
                        Áp dụng tiền cọc bảo lưu
                      </label>
                      <span className="px-2 py-0.5 rounded-full bg-studio-surface text-studio-dark font-semibold border border-studio-border">
                        Có {availableCredits.length} khoản
                      </span>
                    </div>
                    <select
                      id="booking-credit-select"
                      value={selectedCreditId}
                      onChange={(e) => setSelectedCreditId(e.target.value)}
                      className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-studio-border bg-studio-surface text-xs text-studio-text focus:outline-none focus-visible:ring-2 focus-visible:ring-studio-dark"
                    >
                      <option value="">— Không sử dụng cọc bảo lưu —</option>
                      {availableCredits.map((c) => (
                        <option key={c.bookingId} value={c.bookingId}>
                          #{c.shortCode} · {formatVND(c.creditAmount)} (Hạn {c.creditExpiresAt || "30 ngày"})
                        </option>
                      ))}
                    </select>
                    {selectedCredit && (
                      <div className="space-y-1.5 pt-2 border-t border-studio-border text-studio-text">
                        <div className="flex justify-between">
                          <span className="text-studio-muted">Khấu trừ cọc bảo lưu:</span>
                          <strong className="text-emerald-800 tabular-nums">
                            -{formatVND(appliedCreditAmount)}
                          </strong>
                        </div>
                        <div className="flex justify-between text-sm font-bold">
                          <span>Cần thanh toán ngay:</span>
                          <span
                            className={`tabular-nums ${
                              amountDueNow === 0 ? "text-emerald-800" : "text-studio-accent-dark"
                            }`}
                          >
                            {formatVND(amountDueNow)}
                          </span>
                        </div>
                        {appliedCreditAmount > depositAmount && (
                          <p className="text-xs text-emerald-800 leading-snug">
                            Phần cọc bảo lưu dư ({formatVND(appliedCreditAmount - depositAmount)}) sẽ tự động trừ thẳng vào phần quyết toán cuối cùng!
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Tóm tắt chính sách cọc & Checkbox xác nhận bắt buộc */}
              <div
                className={`rounded-2xl bg-studio-cream-soft border p-4 space-y-2.5 text-xs text-studio-muted transition-colors ${
                  fieldErrors.policy ? "border-red-400" : "border-studio-border"
                }`}
              >
                <p className="font-semibold text-studio-text">Chính sách đặt cọc &amp; hủy/đổi lịch:</p>
                <ul className="space-y-1 list-disc pl-4 leading-relaxed">
                  <li>
                    Giữ chỗ tạm <strong className="text-studio-text">15 phút</strong> để hoàn tất cọc 30% qua VNPay.
                  </li>
                  <li>
                    Hủy trước <strong className="text-studio-text">&gt;72 giờ</strong>: hoàn 100% hoặc bảo lưu 100% cọc (30 ngày).
                  </li>
                  <li>
                    Hủy từ <strong className="text-studio-text">24–72 giờ</strong>: bảo lưu/đổi lịch miễn phí 100%, hoặc hoàn 50% cọc.
                  </li>
                  <li>
                    Hủy <strong className="text-studio-text">&lt;24 giờ</strong> hoặc không đến: mất cọc (trừ bất khả kháng có minh chứng hoặc lỗi từ Studio).
                  </li>
                </ul>
                <label
                  htmlFor="booking-policy-checkbox"
                  className="flex items-start gap-2.5 pt-2.5 min-h-[44px] border-t border-studio-border/80 cursor-pointer select-none"
                >
                  <input
                    id="booking-policy-checkbox"
                    type="checkbox"
                    checked={policyAccepted}
                    aria-invalid={Boolean(fieldErrors.policy)}
                    aria-describedby={fieldErrors.policy ? "booking-policy-error" : undefined}
                    onChange={(e) => {
                      setPolicyAccepted(e.target.checked);
                      if (e.target.checked) {
                        clearFieldError("policy");
                        if (error) setError("");
                      }
                    }}
                    className="mt-0.5 w-5 h-5 rounded border-studio-primary text-studio-dark focus-visible:ring-2 focus-visible:ring-studio-dark cursor-pointer shrink-0 accent-studio-dark"
                  />
                  <span className="text-xs text-studio-text leading-snug">
                    Tôi đã đọc và đồng ý với <strong>Chính sách đặt cọc, đổi lịch &amp; hủy lịch</strong> của Bơ Studio.
                  </span>
                </label>
                {fieldErrors.policy && (
                  <p id="booking-policy-error" role="alert" className="text-xs font-medium text-red-700 flex items-start gap-1.5">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" aria-hidden="true" />
                    <span>{fieldErrors.policy}</span>
                  </p>
                )}
              </div>

              <button
                type="submit"
                disabled={isLoading || redirectingVnpay}
                className="w-full min-h-[48px] py-3.5 px-5 rounded-full bg-studio-accent-dark hover:bg-studio-dark active:scale-[0.99] disabled:opacity-50 text-white font-semibold text-sm shadow-sm transition-all cursor-pointer inline-flex items-center justify-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-studio-dark focus-visible:ring-offset-2"
              >
                {(isLoading || redirectingVnpay) && (
                  <Loader2 className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" />
                )}
                <span>
                  {isLoading || redirectingVnpay
                    ? amountDueNow === 0
                      ? "Đang chốt lịch bằng cọc bảo lưu..."
                      : "Đang chuyển sang cổng VNPay..."
                    : selectedCredit && amountDueNow === 0
                    ? "Xác nhận đặt lịch bằng cọc bảo lưu (0 VNĐ)"
                    : selectedCredit && amountDueNow > 0
                    ? `Thanh toán cọc bù ${formatVND(amountDueNow)} qua VNPay`
                    : "Xác nhận đặt lịch & Thanh toán VNPay"}
                </span>
              </button>
            </div>
          </div>
        </aside>
      </div>

      {/* Modal yêu cầu đăng nhập */}
      {showAuthModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="auth-modal-title"
          className="fixed inset-0 z-50 bg-studio-text/60 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="relative bg-studio-surface rounded-3xl border border-studio-border max-w-md w-full p-6 sm:p-7 text-center space-y-4 shadow-2xl animate-fade-in">
            <button
              type="button"
              onClick={() => setShowAuthModal(false)}
              aria-label="Đóng thông báo"
              className="absolute top-4 right-4 w-10 h-10 rounded-full inline-flex items-center justify-center text-studio-muted hover:bg-studio-cream-soft hover:text-studio-text transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-studio-dark"
            >
              <X className="w-5 h-5" aria-hidden="true" />
            </button>
            <div className="w-14 h-14 rounded-2xl bg-studio-cream text-studio-dark border border-studio-border flex items-center justify-center mx-auto">
              <Lock className="w-7 h-7" aria-hidden="true" />
            </div>
            <h4 id="auth-modal-title" className="font-serif text-xl font-bold text-studio-text">
              Vui lòng đăng nhập để đặt lịch
            </h4>
            <p className="text-sm text-studio-muted leading-relaxed">
              Toàn bộ gói chụp, concept, ngày và khung giờ bạn vừa chọn sẽ được tự động lưu giữ để bạn không phải điền lại sau khi đăng nhập.
            </p>
            <div className="flex flex-col sm:flex-row gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => saveDraftAndNavigateAuth("/dang-nhap")}
                className="flex-1 min-h-[44px] py-2.5 px-4 rounded-full bg-studio-accent-dark hover:bg-studio-dark text-white text-sm font-semibold cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-studio-dark focus-visible:ring-offset-2"
              >
                Đăng nhập ngay
              </button>
              <button
                type="button"
                onClick={() => saveDraftAndNavigateAuth("/dang-ky")}
                className="flex-1 min-h-[44px] py-2.5 px-4 rounded-full border border-studio-dark text-studio-dark hover:bg-studio-dark hover:text-white text-sm font-semibold cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-studio-dark focus-visible:ring-offset-2"
              >
                Tạo tài khoản mới
              </button>
            </div>
            <button
              type="button"
              onClick={() => setShowAuthModal(false)}
              className="min-h-[40px] px-4 text-xs font-medium text-studio-muted hover:text-studio-text cursor-pointer transition-colors"
            >
              Để sau, tiếp tục xem
            </button>
          </div>
        </div>
      )}
    </form>
  );
}
