import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import axiosClient from "../../api/axiosClient";
import { formatVND } from "../../utils/format";
import { useToast } from "../../context/ToastContext";
import BookingProgressStepper from "../booking/BookingProgressStepper";
import {
  Calendar,
  Clock,
  ArrowRight,
  Camera,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  CreditCard,
  X,
  CalendarClock,
  XCircle,
  Star,
  BadgeCheck,
  Loader2,
  ShieldAlert,
  Image as ImageIcon,
} from "lucide-react";

const TIME_SLOTS = [
  "08:30 - 10:30",
  "10:30 - 12:30",
  "13:30 - 15:30",
  "15:30 - 17:30",
  "18:00 - 20:00",
];

const STATUS_CONFIG = {
  CHO_XAC_NHAN: {
    label: "Tạm giữ chỗ — Chờ chuyển cọc",
    bg: "bg-amber-50",
    text: "text-amber-900",
    border: "border-amber-300",
    icon: Clock,
  },
  DA_COC: {
    label: "Đã cọc — Chuẩn bị chụp",
    bg: "bg-sky-50",
    text: "text-sky-900",
    border: "border-sky-300",
    icon: CheckCircle2,
  },
  DANG_CHUP: {
    label: "Đang diễn ra buổi chụp",
    bg: "bg-purple-50",
    text: "text-purple-900",
    border: "border-purple-300",
    icon: Camera,
  },
  CHO_DUYET_ANH: {
    label: "Chờ bạn duyệt ảnh",
    bg: "bg-studio-accent/15",
    text: "text-studio-accent-dark",
    border: "border-studio-accent/40",
    icon: ImageIcon,
  },
  DANG_RETOUCH: {
    label: "Studio đang hậu kỳ ảnh",
    bg: "bg-studio-cream",
    text: "text-studio-dark",
    border: "border-studio-primary/50",
    icon: RefreshCw,
  },
  HOAN_THANH: {
    label: "Đã hoàn thành",
    bg: "bg-emerald-50",
    text: "text-emerald-900",
    border: "border-emerald-300",
    icon: CheckCircle2,
  },
  DA_HUY: {
    label: "Đã huỷ lịch",
    bg: "bg-neutral-100",
    text: "text-neutral-700",
    border: "border-neutral-300",
    icon: XCircle,
  },
};

const DEPOSIT_STATUS_META = {
  CHO_HOAN_TIEN: {
    label: "Chờ hoàn tiền cọc",
    cls: "bg-amber-50 text-amber-900 border-amber-300",
    icon: Clock,
  },
  DA_HOAN_TIEN: {
    label: "Đã hoàn tiền cọc",
    cls: "bg-emerald-50 text-emerald-900 border-emerald-300",
    icon: CheckCircle2,
  },
  BAO_LUU: {
    label: "Đang bảo lưu cọc",
    cls: "bg-sky-50 text-sky-900 border-sky-300",
    icon: CreditCard,
  },
  DA_SU_DUNG_BAO_LUU: {
    label: "Đã dùng cọc cho đơn mới",
    cls: "bg-emerald-50 text-emerald-900 border-emerald-300",
    icon: CheckCircle2,
  },
  HET_HAN_BAO_LUU: {
    label: "Hết hạn bảo lưu",
    cls: "bg-neutral-100 text-neutral-700 border-neutral-300",
    icon: AlertCircle,
  },
  MAT_COC: {
    label: "Không hoàn cọc (Mất cọc)",
    cls: "bg-red-50 text-red-800 border-red-300",
    icon: XCircle,
  },
};

function getHoursUntilBookingClient(bookingDate, timeSlot = "08:30 - 10:30") {
  let dateOnly = "";
  if (typeof bookingDate === "string" && /^\d{4}-\d{2}-\d{2}$/.test(bookingDate)) {
    dateOnly = bookingDate;
  } else {
    const parsed = new Date(bookingDate);
    if (!Number.isNaN(parsed.getTime())) {
      const y = parsed.getFullYear();
      const m = String(parsed.getMonth() + 1).padStart(2, "0");
      const d = String(parsed.getDate()).padStart(2, "0");
      dateOnly = `${y}-${m}-${d}`;
    }
  }
  const startMatch = String(timeSlot || "08:30").match(/^(\d{2}:\d{2})/);
  const startTime = startMatch ? startMatch[1] : "08:30";
  const target = new Date(`${dateOnly}T${startTime}:00+07:00`).getTime();
  if (Number.isNaN(target)) return 0;
  return (target - Date.now()) / (60 * 60 * 1000);
}

export default function BookingsTab({ bookings = [], onRefresh }) {
  const toast = useToast();
  const [payingBookingId, setPayingBookingId] = useState("");
  const [reschedulingBooking, setReschedulingBooking] = useState(null);
  const [newDate, setNewDate] = useState("");
  const [newTimeSlot, setNewTimeSlot] = useState("");
  const [rescheduleBookedSlots, setRescheduleBookedSlots] = useState([]);
  const [isPhotogOnLeaveDate, setIsPhotogOnLeaveDate] = useState(false);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Tự động kiểm tra lịch nghỉ phép & các khung giờ đã kín khi khách chọn ngày mới trong Modal Đổi lịch
  useEffect(() => {
    if (!reschedulingBooking || !newDate) {
      setRescheduleBookedSlots([]);
      setIsPhotogOnLeaveDate(false);
      return;
    }

    let cancelled = false;
    setLoadingSlots(true);

    Promise.all([
      axiosClient.get("/api/photographers/leaves", { params: { date: newDate } }),
      axiosClient.get("/api/bookings/booked-slots", {
        params: {
          photographerId: reschedulingBooking.photographer.id,
          date: newDate,
          conceptId: reschedulingBooking.concept?.id || undefined,
          excludeBookingId: reschedulingBooking.id,
        },
      }),
    ])
      .then(([leaveRes, slotRes]) => {
        if (cancelled) return;
        const leaveIds = leaveRes.data?.photographerIds || [];
        const onLeave = leaveIds.includes(reschedulingBooking.photographer.id);
        const busySlots = slotRes.data?.data || [];
        setIsPhotogOnLeaveDate(onLeave);
        setRescheduleBookedSlots(busySlots);

        setNewTimeSlot((prev) => {
          if (onLeave) return "";
          if (busySlots.includes(prev)) {
            return TIME_SLOTS.find((s) => !busySlots.includes(s)) || "";
          }
          return prev;
        });
      })
      .catch(() => {
        if (!cancelled) {
          setRescheduleBookedSlots([]);
          setIsPhotogOnLeaveDate(false);
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingSlots(false);
      });

    return () => {
      cancelled = true;
    };
  }, [reschedulingBooking, newDate]);

  // Modal Đánh giá 5 sao xác thực (chỉ cho đơn HOAN_THANH)
  const [reviewingBooking, setReviewingBooking] = useState(null);
  const [serviceRating, setServiceRating] = useState(5);
  const [photographerRating, setPhotographerRating] = useState(5);
  const [reviewComment, setReviewComment] = useState("");
  const [submittingReview, setSubmittingReview] = useState(false);

  // Modal Hủy lịch thông minh theo mốc thời gian & ngoại lệ bất khả kháng
  const [cancellingBooking, setCancellingBooking] = useState(null);
  const [cancelReason, setCancelReason] = useState("");
  const [cancelResolution, setCancelResolution] = useState("CREDIT");
  const [isForceMajeure, setIsForceMajeure] = useState(false);
  const [submittingCancel, setSubmittingCancel] = useState(false);

  // Đóng mọi Modal khi người dùng nhấn phím Escape
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key !== "Escape") return;
      if (reschedulingBooking) setReschedulingBooking(null);
      if (cancellingBooking) setCancellingBooking(null);
      if (reviewingBooking) setReviewingBooking(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [reschedulingBooking, cancellingBooking, reviewingBooking]);

  const minDate = new Date(
    Date.now() + 7 * 60 * 60 * 1000 + 24 * 60 * 60 * 1000
  )
    .toISOString()
    .slice(0, 10);

  const handlePayWithVnpay = async (booking, paymentType = "DEPOSIT") => {
    setPayingBookingId(booking.id);
    try {
      const res = await axiosClient.post("/api/payments/vnpay/create-url", {
        bookingId: booking.id,
        paymentType,
      });
      if (res.data?.success && res.data.paymentUrl) {
        window.location.href = res.data.paymentUrl;
      } else {
        toast.error(
          res.data?.error || "Không thể tạo liên kết thanh toán VNPay."
        );
      }
    } catch (err) {
      toast.error(
        err?.response?.data?.error || "Không thể kết nối Cổng thanh toán VNPay."
      );
    } finally {
      setPayingBookingId("");
    }
  };

  const handleCancelBooking = (booking) => {
    const hrs = getHoursUntilBookingClient(booking.bookingDate, booking.timeSlot);
    setCancellingBooking(booking);
    setCancelReason("");
    setCancelResolution(hrs >= 72 ? "REFUND" : "CREDIT");
    setIsForceMajeure(false);
  };

  const handleSubmitCancel = async (e) => {
    e.preventDefault();
    if (!cancellingBooking) return;
    if (isForceMajeure && cancelReason.trim().length < 10) {
      toast.error(
        "Vui lòng mô tả rõ lý do bất khả kháng / minh chứng (tối thiểu 10 ký tự)."
      );
      return;
    }
    setSubmittingCancel(true);
    try {
      const res = await axiosClient.patch(
        `/api/bookings/${cancellingBooking.id}/cancel`,
        {
          reason: cancelReason.trim() || "Khách tự hủy trên trang tài khoản",
          resolutionPreference: cancelResolution,
          isForceMajeure,
        }
      );
      toast.success(res.data?.message || "Đã hủy lịch thành công.");
      setCancellingBooking(null);
      onRefresh?.();
    } catch (err) {
      toast.error(err?.response?.data?.error || "Không thể hủy đơn.");
    } finally {
      setSubmittingCancel(false);
    }
  };

  const handleRescheduleSubmit = async (e) => {
    e.preventDefault();
    if (!reschedulingBooking || !newDate || !newTimeSlot) return;
    setSubmitting(true);
    try {
      const res = await axiosClient.patch(
        `/api/bookings/${reschedulingBooking.id}/reschedule`,
        {
          bookingDate: newDate,
          timeSlot: newTimeSlot,
        }
      );
      toast.success(res.data?.message || "Đã đổi lịch thành công!");
      setReschedulingBooking(null);
      onRefresh?.();
    } catch (err) {
      toast.error(err?.response?.data?.error || "Đổi lịch thất bại.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleOpenReview = (booking) => {
    setReviewingBooking(booking);
    setServiceRating(5);
    setPhotographerRating(5);
    setReviewComment("");
  };

  const handleSubmitReview = async (e) => {
    e.preventDefault();
    if (!reviewingBooking) return;
    setSubmittingReview(true);
    try {
      const res = await axiosClient.post("/api/reviews", {
        bookingId: reviewingBooking.id,
        serviceRating,
        photographerRating,
        comment: reviewComment,
      });
      toast.success(res.data?.message || "Cảm ơn bạn đã gửi đánh giá!");
      setReviewingBooking(null);
      onRefresh?.();
    } catch (err) {
      toast.error(err?.response?.data?.error || "Không thể gửi đánh giá.");
    } finally {
      setSubmittingReview(false);
    }
  };

  if (bookings.length === 0) {
    return (
      <div className="bg-studio-surface rounded-3xl p-10 sm:p-12 text-center border border-studio-border shadow-xs animate-fade-in">
        <div className="w-16 h-16 rounded-2xl bg-studio-cream text-studio-dark flex items-center justify-center mx-auto mb-4">
          <Calendar className="w-8 h-8" aria-hidden="true" />
        </div>
        <h3 className="text-xl sm:text-2xl font-serif font-bold text-studio-text mb-2">
          Bạn chưa có lịch chụp nào
        </h3>
        <p className="text-studio-muted max-w-md mx-auto text-sm leading-relaxed mb-6">
          Hãy chọn concept yêu thích và đặt lịch để lưu giữ những khoảnh khắc
          đáng nhớ cùng Bơ Studio.
        </p>
        <Link
          to="/dat-lich"
          className="inline-flex items-center justify-center gap-2 min-h-[44px] px-6 py-3 rounded-full bg-studio-accent-dark hover:bg-studio-accent text-white text-sm font-semibold shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-studio-accent-dark focus-visible:ring-offset-2"
        >
          <Camera className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>Đặt lịch ngay</span>
        </Link>
      </div>
    );
  }

  // Tính danh sách khoản cọc bảo lưu còn hạn (chuẩn múi giờ Việt Nam UTC+7)
  const todayStr = new Date(Date.now() + 7 * 60 * 60 * 1000)
    .toISOString()
    .slice(0, 10);
  const activeCredits = bookings.filter(
    (b) =>
      b.status === "DA_HUY" &&
      b.depositStatus === "BAO_LUU" &&
      (!b.creditExpiresAt || String(b.creditExpiresAt).slice(0, 10) >= todayStr)
  );
  const totalActiveCredit = activeCredits.reduce(
    (sum, b) =>
      sum + Number(b.paidAmount > 0 ? b.paidAmount : b.depositAmount || 0),
    0
  );

  return (
    <div className="space-y-6 animate-fade-in">
      {activeCredits.length > 0 && (
        <div className="relative overflow-hidden rounded-3xl p-5 sm:p-6 bg-studio-dark text-white shadow-md border border-studio-primary/30">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-12 -top-12 w-56 h-56 rounded-full bg-studio-primary/25 blur-2xl"
          />
          <div className="relative flex flex-col md:flex-row md:items-center justify-between gap-5">
            <div className="space-y-2">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 text-studio-cream text-xs font-semibold tracking-wide">
                <CreditCard className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Số dư cọc đang bảo lưu tại Bơ Studio</span>
              </div>
              <p className="font-serif text-2xl sm:text-3xl font-bold tracking-tight tabular-nums">
                {formatVND(totalActiveCredit)}
              </p>
              <div className="text-xs sm:text-sm text-white/90 space-y-1">
                {activeCredits.map((c) => {
                  const amt = Number(
                    c.paidAmount > 0 ? c.paidAmount : c.depositAmount || 0
                  );
                  return (
                    <p key={c.id} className="tabular-nums">
                      Đơn <strong>#{c.id.slice(0, 8).toUpperCase()}</strong> (
                      {c.service?.name}): <strong>{formatVND(amt)}</strong>
                      {c.creditExpiresAt
                        ? ` — Hạn sử dụng đến ${c.creditExpiresAt}`
                        : ""}
                    </p>
                  );
                })}
              </div>
              <p className="text-xs text-studio-cream/90 pt-0.5 leading-relaxed max-w-2xl">
                Bạn có thể áp dụng trực tiếp số tiền này để trừ vào tiền cọc khi
                đặt lịch chụp mới (nếu đủ cọc sẽ chốt ngay 0 VNĐ, nếu thiếu chỉ
                cần bù phần chênh lệch qua VNPay).
              </p>
            </div>
            <Link
              to="/dat-lich"
              className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-3 rounded-full bg-studio-cream hover:bg-studio-surface text-studio-text text-sm font-semibold shadow-sm shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-studio-cream focus-visible:ring-offset-2 focus-visible:ring-offset-studio-dark"
            >
              <span>Đặt lịch mới &amp; Áp dụng ngay</span>
              <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
            </Link>
          </div>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl sm:text-2xl font-serif font-bold text-studio-text">
            Danh sách đơn đặt lịch ({bookings.length})
          </h2>
          <p className="text-sm text-studio-muted mt-0.5">
            Theo dõi tiến độ từ lúc đặt cọc đến khi nhận sản phẩm hoàn thiện
          </p>
        </div>
        <Link
          to="/dat-lich"
          className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 rounded-full bg-studio-dark hover:bg-studio-primary-hover text-white text-sm font-semibold shadow-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-studio-primary focus-visible:ring-offset-2"
        >
          <Camera className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>Đặt thêm lịch chụp</span>
        </Link>
      </div>

      <div className="space-y-4">
        {bookings.map((booking) => {
          const cfg = STATUS_CONFIG[booking.status] || STATUS_CONFIG.CHO_XAC_NHAN;
          const StatusIcon = cfg.icon;
          const depositMeta = DEPOSIT_STATUS_META[booking.depositStatus];
          const DepositIcon = depositMeta?.icon;
          const formattedDate = new Date(booking.bookingDate).toLocaleDateString(
            "vi-VN",
            {
              weekday: "long",
              day: "numeric",
              month: "long",
              year: "numeric",
            }
          );
          const isDeposited = !["CHO_XAC_NHAN", "DA_HUY"].includes(
            booking.status
          );
          const paidAmount = Number(
            booking.paidAmount ??
              (booking.isFullyPaid
                ? booking.totalPrice
                : isDeposited
                ? booking.depositAmount
                : 0)
          );
          const remainingAmount = Number(
            booking.remainingAmount ??
              Math.max(0, Number(booking.totalPrice) - paidAmount)
          );

          return (
            <article
              key={booking.id}
              className="bg-studio-surface rounded-3xl p-5 sm:p-6 border border-studio-border shadow-xs hover:border-studio-primary/70 transition-colors"
            >
              <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-5">
                <div className="flex items-start gap-4 flex-1 min-w-0">
                  {booking.concept?.imageUrl ? (
                    <img
                      src={booking.concept.imageUrl}
                      alt={booking.concept.name}
                      loading="lazy"
                      className="w-20 h-20 sm:w-24 sm:h-24 rounded-2xl object-cover shrink-0 border border-studio-border bg-studio-cream-soft"
                    />
                  ) : (
                    <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-2xl bg-studio-cream border border-studio-border flex items-center justify-center text-studio-dark shrink-0">
                      <Camera className="w-7 h-7" aria-hidden="true" />
                    </div>
                  )}

                  <div className="space-y-1.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-serif text-lg sm:text-xl font-bold text-studio-text leading-snug">
                        {booking.service.name}
                      </h3>
                      {booking.concept && (
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-studio-cream-soft border border-studio-border text-xs text-studio-dark font-semibold">
                          Concept: {booking.concept.name}
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-y-1.5 gap-x-4 text-xs sm:text-sm text-studio-muted pt-0.5">
                      <span className="inline-flex items-center gap-1.5 font-medium text-studio-text">
                        <Calendar
                          className="w-4 h-4 text-studio-primary shrink-0"
                          aria-hidden="true"
                        />
                        <span>{formattedDate}</span>
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <Clock
                          className="w-4 h-4 text-studio-primary shrink-0"
                          aria-hidden="true"
                        />
                        <span>Khung giờ: {booking.timeSlot}</span>
                      </span>
                    </div>

                    <div className="flex items-center gap-2 pt-0.5 text-xs sm:text-sm text-studio-muted">
                      <img
                        src={booking.photographer.avatarUrl}
                        alt={booking.photographer.fullName}
                        className="w-6 h-6 rounded-full object-cover border border-studio-border shrink-0"
                      />
                      <span>
                        Nhiếp ảnh gia:{" "}
                        <strong className="text-studio-text">
                          {booking.photographer.fullName}
                        </strong>
                      </span>
                    </div>
                  </div>
                </div>

                {/* Trạng thái (icon + text) & Tài chính */}
                <div className="flex flex-col sm:flex-row lg:flex-col items-start sm:items-center lg:items-end justify-between border-t lg:border-t-0 pt-4 lg:pt-0 border-studio-border/80 gap-3 shrink-0">
                  <div className="flex flex-wrap lg:flex-col items-start lg:items-end gap-1.5">
                    <span
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold border ${cfg.bg} ${cfg.text} ${cfg.border}`}
                    >
                      <StatusIcon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>{cfg.label}</span>
                    </span>

                    {/* Trạng thái dòng tiền khi đơn đã hủy */}
                    {booking.status === "DA_HUY" &&
                      booking.cancelReviewStatus === "CHO_DUYET_NGOAI_LE" && (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border bg-purple-50 text-purple-900 border-purple-200">
                          <ShieldAlert className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          <span>Chờ Admin duyệt ngoại lệ bất khả kháng</span>
                        </span>
                      )}
                    {booking.status === "DA_HUY" &&
                      booking.cancelReviewStatus !== "CHO_DUYET_NGOAI_LE" &&
                      depositMeta && (
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border ${depositMeta.cls}`}
                        >
                          {DepositIcon && (
                            <DepositIcon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          )}
                          <span>
                            {depositMeta.label}
                            {booking.refundAmount > 0 &&
                              ` (${formatVND(booking.refundAmount)})`}
                            {booking.depositStatus === "BAO_LUU" &&
                              booking.creditExpiresAt &&
                              ` đến ${booking.creditExpiresAt}`}
                          </span>
                        </span>
                      )}
                  </div>

                  <div className="sm:text-right tabular-nums">
                    <p className="text-xs text-studio-muted">Tổng chi phí</p>
                    <p className="text-lg sm:text-xl font-bold text-studio-accent-dark">
                      {formatVND(booking.totalPrice)}
                    </p>
                    {!isDeposited ? (
                      <p className="text-xs text-amber-800 font-semibold mt-0.5">
                        Cần cọc (30%): {formatVND(booking.depositAmount)}
                      </p>
                    ) : booking.isFullyPaid && remainingAmount === 0 ? (
                      <p className="text-xs text-emerald-800 font-semibold inline-flex items-center sm:justify-end gap-1 mt-0.5">
                        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        <span>Đã thanh toán đủ 100%</span>
                      </p>
                    ) : (
                      <p className="text-xs text-studio-muted mt-0.5">
                        Đã thanh toán: {formatVND(paidAmount)} · Còn lại:{" "}
                        <strong className="text-studio-accent-dark">
                          {formatVND(remainingAmount)}
                        </strong>
                      </p>
                    )}
                  </div>
                </div>
              </div>

              {/* Nút Thanh toán VNPay, Đổi lịch & Hủy đơn */}
              {(["CHO_XAC_NHAN", "DA_COC"].includes(booking.status) ||
                (["DANG_CHUP", "CHO_DUYET_ANH", "DANG_RETOUCH"].includes(
                  booking.status
                ) &&
                  remainingAmount > 0)) && (
                <div className="mt-5 pt-4 border-t border-studio-border flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2.5">
                    {booking.status === "CHO_XAC_NHAN" && (
                      <button
                        type="button"
                        disabled={payingBookingId === booking.id}
                        onClick={() => handlePayWithVnpay(booking, "DEPOSIT")}
                        className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 rounded-full bg-studio-dark hover:bg-studio-primary-hover disabled:opacity-50 text-white text-xs sm:text-sm font-semibold shadow-xs cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-studio-primary focus-visible:ring-offset-2"
                      >
                        {payingBookingId === booking.id ? (
                          <Loader2 className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" />
                        ) : (
                          <CreditCard className="w-4 h-4 shrink-0" aria-hidden="true" />
                        )}
                        <span>
                          {payingBookingId === booking.id
                            ? "Đang chuyển sang VNPay..."
                            : paidAmount > 0 && booking.depositAmount > paidAmount
                            ? `Thanh toán cọc bù ${formatVND(
                                booking.depositAmount - paidAmount
                              )} qua VNPay`
                            : "Thanh toán cọc qua VNPay"}
                        </span>
                      </button>
                    )}

                    {isDeposited &&
                      remainingAmount > 0 &&
                      booking.status !== "HOAN_THANH" && (
                        <button
                          type="button"
                          disabled={payingBookingId === booking.id}
                          onClick={() => handlePayWithVnpay(booking, "REMAINING")}
                          className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 rounded-full bg-studio-dark hover:bg-studio-primary-hover disabled:opacity-50 text-white text-xs sm:text-sm font-semibold shadow-xs cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-studio-primary focus-visible:ring-offset-2"
                        >
                          {payingBookingId === booking.id ? (
                            <Loader2 className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" />
                          ) : (
                            <CreditCard className="w-4 h-4 shrink-0" aria-hidden="true" />
                          )}
                          <span>
                            {payingBookingId === booking.id
                              ? "Đang chuyển sang VNPay..."
                              : `Quyết toán ${formatVND(remainingAmount)} qua VNPay`}
                          </span>
                        </button>
                      )}

                    {["CHO_XAC_NHAN", "DA_COC"].includes(booking.status) && (
                      <button
                        type="button"
                        onClick={() => {
                          const existingDate = String(booking.bookingDate).slice(
                            0,
                            10
                          );
                          setReschedulingBooking(booking);
                          setNewDate(
                            existingDate >= minDate ? existingDate : minDate
                          );
                          setNewTimeSlot(booking.timeSlot);
                        }}
                        className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 py-2.5 rounded-full border border-studio-primary text-studio-dark bg-studio-cream-soft hover:bg-studio-cream text-xs sm:text-sm font-semibold cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-studio-primary focus-visible:ring-offset-2"
                      >
                        <CalendarClock className="w-4 h-4 shrink-0" aria-hidden="true" />
                        <span>Đổi lịch chụp</span>
                      </button>
                    )}
                  </div>

                  {["CHO_XAC_NHAN", "DA_COC"].includes(booking.status) && (
                    <button
                      type="button"
                      onClick={() => handleCancelBooking(booking)}
                      className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 py-2.5 rounded-full border border-red-300 text-red-700 hover:bg-red-50 text-xs sm:text-sm font-semibold cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500 focus-visible:ring-offset-2"
                    >
                      <XCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>Hủy đơn</span>
                    </button>
                  )}
                </div>
              )}

              {booking.status === "CHO_DUYET_ANH" && (
                <div className="mt-4 pt-4 border-t border-studio-border">
                  <div className="flex flex-wrap items-center justify-between gap-3 bg-studio-cream-soft border border-studio-accent/30 p-4 rounded-2xl">
                    <div className="text-xs sm:text-sm text-studio-text leading-relaxed">
                      <span className="font-bold text-studio-accent-dark">
                        Ảnh đã có sẵn trên cổng duyệt!
                      </span>{" "}
                      Hãy chọn những bức ảnh ưng ý để studio tiến hành hậu kỳ.
                    </div>
                    <Link
                      to="/tai-khoan?tab=albums"
                      className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 rounded-full bg-studio-accent-dark hover:bg-studio-accent text-white text-xs sm:text-sm font-semibold shadow-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-studio-accent-dark focus-visible:ring-offset-2"
                    >
                      <span>Đi tới Cổng Duyệt Ảnh</span>
                      <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                    </Link>
                  </div>
                </div>
              )}

              {booking.status === "HOAN_THANH" && (
                <div className="mt-4 pt-4 border-t border-studio-border">
                  {booking.review ? (
                    <div className="bg-emerald-50/80 border border-emerald-200 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2 text-xs sm:text-sm font-semibold text-emerald-900">
                          <BadgeCheck className="w-4 h-4 text-emerald-700 shrink-0" aria-hidden="true" />
                          <span>Đã gửi đánh giá xác thực</span>
                          <span className="text-studio-muted font-normal">
                            · Gói chụp:{" "}
                            <strong className="text-studio-text">
                              {booking.review.serviceRating}/5
                            </strong>{" "}
                            · Nhiếp ảnh gia:{" "}
                            <strong className="text-studio-text">
                              {booking.review.photographerRating}/5
                            </strong>
                          </span>
                        </div>
                        {booking.review.comment && (
                          <p className="text-xs sm:text-sm text-studio-muted italic">
                            &ldquo;{booking.review.comment}&rdquo;
                          </p>
                        )}
                      </div>
                      <div
                        className="flex items-center gap-0.5 shrink-0"
                        aria-label={`Đánh giá ${booking.review.serviceRating} trên 5 sao`}
                      >
                        {[1, 2, 3, 4, 5].map((n) => (
                          <Star
                            key={n}
                            aria-hidden="true"
                            className={`w-4 h-4 ${
                              n <= booking.review.serviceRating
                                ? "fill-amber-500 text-amber-500"
                                : "text-neutral-300"
                            }`}
                          />
                        ))}
                      </div>
                    </div>
                  ) : (
                    <div className="bg-studio-cream-soft border border-studio-border rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
                      <div className="text-xs sm:text-sm text-studio-muted leading-relaxed">
                        <span className="font-semibold text-studio-text">
                          Buổi chụp đã hoàn tất!
                        </span>{" "}
                        Chia sẻ trải nghiệm thực tế để giúp các khách hàng khác
                        và Bơ Studio hoàn thiện hơn.
                      </div>
                      <button
                        type="button"
                        onClick={() => handleOpenReview(booking)}
                        className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-5 py-2.5 rounded-full bg-studio-accent-dark hover:bg-studio-accent text-white text-xs sm:text-sm font-semibold shadow-xs cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-studio-accent-dark focus-visible:ring-offset-2"
                      >
                        <Star className="w-4 h-4 fill-white shrink-0" aria-hidden="true" />
                        <span>Đánh giá buổi chụp</span>
                      </button>
                    </div>
                  )}
                </div>
              )}

              {/* Thanh tiến trình 6 bước + gợi ý bước tiếp theo */}
              <BookingProgressStepper status={booking.status} />
            </article>
          );
        })}
      </div>

      {/* Modal Đổi Lịch Chụp */}
      {reschedulingBooking && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="reschedule-modal-title"
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setReschedulingBooking(null)}
        >
          <div
            className="bg-studio-surface rounded-3xl max-w-md w-full p-6 space-y-5 shadow-2xl border border-studio-border"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex justify-between items-center pb-3 border-b border-studio-border">
              <h4
                id="reschedule-modal-title"
                className="font-serif text-xl font-bold text-studio-text"
              >
                Đổi ngày / giờ chụp
              </h4>
              <button
                type="button"
                aria-label="Đóng hộp thoại đổi lịch"
                onClick={() => setReschedulingBooking(null)}
                className="w-11 h-11 rounded-full hover:bg-studio-cream-soft text-studio-muted hover:text-studio-text flex items-center justify-center cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-studio-primary"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>
            <p className="text-xs sm:text-sm text-studio-muted leading-relaxed">
              Đơn{" "}
              <strong className="text-studio-text">
                {reschedulingBooking.service.name}
              </strong>{" "}
              · Nhiếp ảnh gia:{" "}
              <strong className="text-studio-text">
                {reschedulingBooking.photographer.fullName}
              </strong>
              . Hỗ trợ đổi trước giờ bắt đầu chụp tối thiểu 24 giờ.
            </p>
            <form onSubmit={handleRescheduleSubmit} className="space-y-4">
              <div>
                <label
                  htmlFor="reschedule-date"
                  className="block text-xs font-semibold mb-1.5 text-studio-text"
                >
                  Ngày chụp mới <span className="text-studio-accent-dark">*</span>
                </label>
                <input
                  id="reschedule-date"
                  type="date"
                  min={minDate}
                  required
                  value={newDate}
                  onChange={(e) => setNewDate(e.target.value)}
                  className="w-full min-h-[44px] px-4 py-2.5 rounded-xl border border-studio-border bg-studio-surface text-base sm:text-sm text-studio-text focus:outline-none focus:border-studio-primary focus:ring-2 focus:ring-studio-primary/20"
                />
              </div>

              {isPhotogOnLeaveDate && (
                <div
                  role="alert"
                  className="p-3.5 rounded-2xl bg-red-50 border border-red-200 text-xs sm:text-sm text-red-800 font-medium flex items-start gap-2"
                >
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>
                    Nhiếp ảnh gia {reschedulingBooking.photographer.fullName} đang
                    nghỉ phép vào ngày này. Vui lòng chọn ngày khác.
                  </span>
                </div>
              )}

              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="block text-xs font-semibold text-studio-text">
                    Chọn khung giờ trống <span className="text-studio-accent-dark">*</span>
                  </span>
                  {loadingSlots && (
                    <span className="inline-flex items-center gap-1 text-xs text-studio-muted">
                      <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                      Đang kiểm tra lịch...
                    </span>
                  )}
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  {TIME_SLOTS.map((slot) => {
                    const isBusy =
                      isPhotogOnLeaveDate || rescheduleBookedSlots.includes(slot);
                    const isSameCurrent =
                      newDate === String(reschedulingBooking.bookingDate).slice(0, 10) &&
                      slot === reschedulingBooking.timeSlot;
                    const isPicked = newTimeSlot === slot;
                    return (
                      <button
                        type="button"
                        key={slot}
                        disabled={isBusy}
                        aria-pressed={isPicked}
                        onClick={() => setNewTimeSlot(slot)}
                        className={`min-h-[44px] py-2.5 px-3 rounded-xl border text-xs font-semibold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-studio-primary ${
                          isBusy
                            ? "bg-neutral-100 text-neutral-500 border-neutral-200 line-through cursor-not-allowed"
                            : isPicked
                            ? "bg-studio-dark text-white border-studio-dark shadow-xs cursor-pointer"
                            : "bg-studio-cream-soft text-studio-text border-studio-border hover:border-studio-primary cursor-pointer"
                        }`}
                      >
                        {slot}
                        {isSameCurrent && !isBusy ? " (Hiện tại)" : ""}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setReschedulingBooking(null)}
                  className="min-h-[44px] px-5 py-2.5 rounded-full border border-studio-border text-studio-text hover:bg-studio-cream-soft text-sm font-medium cursor-pointer transition-colors"
                >
                  Đóng
                </button>
                <button
                  type="submit"
                  disabled={
                    submitting || !newDate || !newTimeSlot || isPhotogOnLeaveDate
                  }
                  className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 rounded-full bg-studio-dark hover:bg-studio-primary-hover text-white text-sm font-semibold cursor-pointer disabled:opacity-50 transition-colors"
                >
                  {submitting && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
                  <span>{submitting ? "Đang cập nhật..." : "Xác nhận đổi lịch"}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Hủy Lịch Thông Minh Theo Chính Sách Cọc */}
      {cancellingBooking &&
        (() => {
          const hrs = getHoursUntilBookingClient(
            cancellingBooking.bookingDate,
            cancellingBooking.timeSlot
          );
          const isDepositedCancel = cancellingBooking.status === "DA_COC";
          const paidAmt = Number(
            cancellingBooking.paidAmount || cancellingBooking.depositAmount || 0
          );
          const tier = hrs >= 72 ? "EARLY" : hrs >= 24 ? "MID" : "LATE";

          return (
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="cancel-modal-title"
              className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
              onClick={() => setCancellingBooking(null)}
            >
              <div
                className="bg-studio-surface rounded-3xl max-w-lg w-full p-6 space-y-5 shadow-2xl border border-studio-border max-h-[90vh] overflow-y-auto"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="flex justify-between items-center pb-3 border-b border-studio-border gap-3">
                  <div>
                    <h4
                      id="cancel-modal-title"
                      className="font-serif text-xl font-bold text-studio-text"
                    >
                      Xác nhận hủy lịch chụp
                    </h4>
                    <p className="text-xs text-studio-muted mt-0.5">
                      {cancellingBooking.service.name} ·{" "}
                      {String(cancellingBooking.bookingDate).slice(0, 10)} (
                      {cancellingBooking.timeSlot})
                    </p>
                  </div>
                  <button
                    type="button"
                    aria-label="Đóng hộp thoại hủy lịch"
                    onClick={() => setCancellingBooking(null)}
                    className="w-11 h-11 rounded-full hover:bg-studio-cream-soft text-studio-muted hover:text-studio-text flex items-center justify-center cursor-pointer shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-studio-primary"
                  >
                    <X className="w-5 h-5" aria-hidden="true" />
                  </button>
                </div>

                <form onSubmit={handleSubmitCancel} className="space-y-4">
                  {!isDepositedCancel ? (
                    <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-xs sm:text-sm text-amber-950 leading-relaxed">
                      Đơn này đang ở trạng thái{" "}
                      <strong>tạm giữ chỗ (chưa thanh toán cọc)</strong>. Khi
                      hủy, khung giờ sẽ được giải phóng ngay lập tức và không
                      phát sinh chi phí.
                    </div>
                  ) : (
                    <>
                      <div
                        className={`p-4 rounded-2xl border text-xs sm:text-sm leading-relaxed ${
                          tier === "EARLY"
                            ? "bg-emerald-50 border-emerald-200 text-emerald-950"
                            : tier === "MID"
                            ? "bg-amber-50 border-amber-200 text-amber-950"
                            : "bg-red-50 border-red-200 text-red-950"
                        }`}
                      >
                        <p className="font-bold mb-1">
                          {tier === "EARLY" &&
                            `Hủy sớm (còn ~${Math.round(hrs)} giờ > 72 giờ trước ca chụp)`}
                          {tier === "MID" &&
                            `Hủy cận giờ (còn ~${Math.round(hrs)} giờ — trong khoảng 24–72 giờ)`}
                          {tier === "LATE" &&
                            `Hủy sát giờ (còn ${Math.max(
                              0,
                              Math.round(hrs)
                            )} giờ < 24 giờ trước ca chụp)`}
                        </p>
                        <p>
                          {tier === "EARLY" &&
                            `Bạn có thể chọn hoàn 100% tiền cọc (${formatVND(
                              paidAmt
                            )}) hoặc bảo lưu nguyên 100% cọc trong 30 ngày cho lần đặt tiếp theo.`}
                          {tier === "MID" &&
                            `Bạn được giữ nguyên 100% cọc (${formatVND(
                              paidAmt
                            )}) nếu chọn bảo lưu 30 ngày hoặc đổi lịch miễn phí. Nếu rút tiền mặt sẽ hoàn 50% (${formatVND(
                              Math.round(paidAmt * 0.5)
                            )}).`}
                          {tier === "LATE" &&
                            `Theo chính sách giữ chỗ, hủy dưới 24 giờ sẽ không hoàn tiền cọc (${formatVND(
                              paidAmt
                            )}). Nếu gặp tình huống bất khả kháng (mưa bão ngoại cảnh, ốm đột xuất...), bạn có thể gửi yêu cầu ngoại lệ để Quản trị viên xem xét.`}
                        </p>
                      </div>

                      {(tier === "EARLY" || tier === "MID") && (
                        <fieldset className="space-y-2.5">
                          <legend className="block text-xs font-semibold text-studio-text mb-1">
                            Chọn phương án xử lý tiền cọc:
                          </legend>
                          <label
                            className={`flex items-start gap-3 p-4 rounded-2xl border cursor-pointer transition-colors ${
                              cancelResolution === "CREDIT"
                                ? "bg-studio-cream-soft border-studio-dark"
                                : "border-studio-border hover:border-studio-primary"
                            }`}
                          >
                            <input
                              type="radio"
                              name="cancelResolution"
                              checked={cancelResolution === "CREDIT"}
                              onChange={() => setCancelResolution("CREDIT")}
                              className="mt-1 w-4 h-4 accent-studio-dark shrink-0"
                            />
                            <div className="text-xs sm:text-sm">
                              <p className="font-semibold text-studio-text">
                                Bảo lưu 100% tiền cọc ({formatVND(paidAmt)}) trong
                                30 ngày
                              </p>
                              <p className="text-studio-muted mt-0.5 text-xs">
                                Giữ nguyên toàn bộ giá trị cọc cho lần đặt lịch
                                tiếp theo.
                              </p>
                            </div>
                          </label>
                          <label
                            className={`flex items-start gap-3 p-4 rounded-2xl border cursor-pointer transition-colors ${
                              cancelResolution === "REFUND"
                                ? "bg-studio-cream-soft border-studio-dark"
                                : "border-studio-border hover:border-studio-primary"
                            }`}
                          >
                            <input
                              type="radio"
                              name="cancelResolution"
                              checked={cancelResolution === "REFUND"}
                              onChange={() => setCancelResolution("REFUND")}
                              className="mt-1 w-4 h-4 accent-studio-dark shrink-0"
                            />
                            <div className="text-xs sm:text-sm">
                              <p className="font-semibold text-studio-text">
                                {tier === "EARLY"
                                  ? `Hoàn 100% tiền cọc (${formatVND(paidAmt)})`
                                  : `Hoàn 50% tiền cọc (${formatVND(
                                      Math.round(paidAmt * 0.5)
                                    )})`}
                              </p>
                              <p className="text-studio-muted mt-0.5 text-xs">
                                {tier === "EARLY"
                                  ? "Studio sẽ đối soát và chuyển khoản hoàn đủ 100% tiền cọc."
                                  : "Khấu trừ 50% phí giữ lịch cận giờ, hoàn lại 50% tiền cọc."}
                              </p>
                            </div>
                          </label>
                        </fieldset>
                      )}

                      {tier === "LATE" && (
                        <label className="flex items-start gap-3 p-4 rounded-2xl bg-purple-50 border border-purple-200 cursor-pointer text-xs sm:text-sm">
                          <input
                            type="checkbox"
                            checked={isForceMajeure}
                            onChange={(e) => setIsForceMajeure(e.target.checked)}
                            className="mt-0.5 w-4 h-4 accent-purple-700 cursor-pointer shrink-0"
                          />
                          <span className="text-purple-950 leading-snug">
                            <strong>
                              Gửi yêu cầu ngoại lệ bất khả kháng
                            </strong>{" "}
                            (mưa bão ngoại cảnh, lý do sức khỏe đột ngột có minh
                            chứng) để Quản trị viên xem xét bảo lưu/hoàn cọc thay
                            vì tự động mất cọc.
                          </span>
                        </label>
                      )}
                    </>
                  )}

                  <div>
                    <label
                      htmlFor="cancel-reason"
                      className="block text-xs font-semibold text-studio-text mb-1.5"
                    >
                      {isForceMajeure
                        ? "Mô tả chi tiết lý do bất khả kháng / minh chứng *"
                        : "Lý do hủy lịch (Tuỳ chọn)"}
                    </label>
                    <textarea
                      id="cancel-reason"
                      rows={3}
                      required={isForceMajeure}
                      value={cancelReason}
                      onChange={(e) => setCancelReason(e.target.value)}
                      placeholder={
                        isForceMajeure
                          ? "Ví dụ: Dự báo mưa bão lớn tại điểm chụp ngoại cảnh / Giấy khám bệnh ngày chụp..."
                          : "Cho Bơ Studio biết lý do để hỗ trợ bạn tốt hơn..."
                      }
                      className="w-full p-3.5 rounded-2xl border border-studio-border bg-studio-surface text-base sm:text-sm text-studio-text placeholder:text-studio-subtle focus:outline-none focus:border-studio-primary focus:ring-2 focus:ring-studio-primary/20 resize-none"
                    />
                  </div>

                  <div className="flex flex-wrap justify-end gap-2.5 pt-2">
                    {isDepositedCancel && tier === "MID" && (
                      <button
                        type="button"
                        onClick={() => {
                          const target = cancellingBooking;
                          setCancellingBooking(null);
                          setReschedulingBooking(target);
                          setNewDate(String(target.bookingDate).slice(0, 10));
                          setNewTimeSlot(target.timeSlot);
                        }}
                        className="min-h-[44px] px-4 py-2 rounded-full bg-studio-cream text-studio-dark text-xs font-semibold hover:bg-studio-primary-light/60 cursor-pointer mr-auto transition-colors"
                      >
                        Chuyển sang Đổi lịch miễn phí
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setCancellingBooking(null)}
                      className="min-h-[44px] px-5 py-2.5 rounded-full border border-studio-border text-studio-text hover:bg-studio-cream-soft text-sm font-medium cursor-pointer transition-colors"
                    >
                      Giữ lại lịch
                    </button>
                    <button
                      type="submit"
                      disabled={submittingCancel}
                      className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 rounded-full bg-red-600 hover:bg-red-700 text-white text-sm font-semibold cursor-pointer disabled:opacity-50 transition-colors"
                    >
                      {submittingCancel && (
                        <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                      )}
                      <span>
                        {submittingCancel
                          ? "Đang xử lý..."
                          : isForceMajeure
                          ? "Hủy & Gửi duyệt ngoại lệ"
                          : "Xác nhận hủy lịch"}
                      </span>
                    </button>
                  </div>
                </form>
              </div>
            </div>
          );
        })()}

      {/* Modal Đánh Giá 5 Sao Xác Thực */}
      {reviewingBooking && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="review-modal-title"
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setReviewingBooking(null)}
        >
          <div
            className="bg-studio-surface rounded-3xl max-w-md w-full p-6 space-y-5 shadow-2xl border border-studio-border"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex justify-between items-center pb-3 border-b border-studio-border gap-3">
              <div>
                <h4
                  id="review-modal-title"
                  className="font-serif text-xl font-bold text-studio-text"
                >
                  Đánh giá buổi chụp
                </h4>
                <p className="text-xs text-studio-muted mt-0.5">
                  {reviewingBooking.service.name} ·{" "}
                  {reviewingBooking.photographer.fullName}
                </p>
              </div>
              <button
                type="button"
                aria-label="Đóng hộp thoại đánh giá"
                onClick={() => setReviewingBooking(null)}
                className="w-11 h-11 rounded-full hover:bg-studio-cream-soft text-studio-muted hover:text-studio-text flex items-center justify-center cursor-pointer shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-studio-primary"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={handleSubmitReview} className="space-y-4">
              <div className="p-4 rounded-2xl bg-studio-cream-soft border border-studio-border space-y-2">
                <span className="block text-xs font-semibold text-studio-text">
                  Chất lượng gói chụp &amp; Studio{" "}
                  <span className="text-studio-accent-dark">*</span>
                </span>
                <div className="flex items-center gap-1">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => setServiceRating(n)}
                      className="w-11 h-11 rounded-xl flex items-center justify-center cursor-pointer transition-transform hover:scale-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-studio-primary"
                      aria-label={`Chấm ${n} sao cho gói chụp`}
                      aria-pressed={n === serviceRating}
                    >
                      <Star
                        aria-hidden="true"
                        className={`w-7 h-7 ${
                          n <= serviceRating
                            ? "fill-amber-500 text-amber-500"
                            : "text-neutral-300"
                        }`}
                      />
                    </button>
                  ))}
                  <span className="ml-2 text-xs font-bold text-studio-dark tabular-nums">
                    {serviceRating}/5 sao
                  </span>
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-studio-cream-soft border border-studio-border space-y-2">
                <span className="block text-xs font-semibold text-studio-text">
                  Nhiếp ảnh gia ({reviewingBooking.photographer.fullName}){" "}
                  <span className="text-studio-accent-dark">*</span>
                </span>
                <div className="flex items-center gap-1">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => setPhotographerRating(n)}
                      className="w-11 h-11 rounded-xl flex items-center justify-center cursor-pointer transition-transform hover:scale-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-studio-primary"
                      aria-label={`Chấm ${n} sao cho nhiếp ảnh gia`}
                      aria-pressed={n === photographerRating}
                    >
                      <Star
                        aria-hidden="true"
                        className={`w-7 h-7 ${
                          n <= photographerRating
                            ? "fill-amber-500 text-amber-500"
                            : "text-neutral-300"
                        }`}
                      />
                    </button>
                  ))}
                  <span className="ml-2 text-xs font-bold text-studio-dark tabular-nums">
                    {photographerRating}/5 sao
                  </span>
                </div>
              </div>

              <div>
                <label
                  htmlFor="review-comment"
                  className="block text-xs font-semibold text-studio-text mb-1.5"
                >
                  Nhận xét của bạn (Tuỳ chọn)
                </label>
                <textarea
                  id="review-comment"
                  rows={3}
                  maxLength={1000}
                  value={reviewComment}
                  onChange={(e) => setReviewComment(e.target.value)}
                  placeholder="Chia sẻ cảm nhận về ánh sáng, không gian studio, thái độ hỗ trợ tạo dáng và chất lượng ảnh thành phẩm..."
                  className="w-full p-3.5 rounded-2xl border border-studio-border bg-studio-surface text-base sm:text-sm text-studio-text placeholder:text-studio-subtle focus:outline-none focus:border-studio-primary focus:ring-2 focus:ring-studio-primary/20 resize-none"
                />
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setReviewingBooking(null)}
                  className="min-h-[44px] px-5 py-2.5 rounded-full border border-studio-border text-studio-text hover:bg-studio-cream-soft text-sm font-medium cursor-pointer transition-colors"
                >
                  Đóng
                </button>
                <button
                  type="submit"
                  disabled={submittingReview}
                  className="inline-flex items-center justify-center gap-2 min-h-[44px] px-6 py-2.5 rounded-full bg-studio-dark hover:bg-studio-primary-hover text-white text-sm font-semibold cursor-pointer disabled:opacity-50 transition-colors"
                >
                  {submittingReview && (
                    <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  )}
                  <span>{submittingReview ? "Đang gửi..." : "Gửi đánh giá"}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
