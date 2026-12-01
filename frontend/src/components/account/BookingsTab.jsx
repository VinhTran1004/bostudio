import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import axiosClient from "../../api/axiosClient";
import { formatVND } from "../../utils/format";
import { useToast } from "../../context/ToastContext";
import VietQRCard from "../booking/VietQRCard";
import BookingProgressStepper from "../booking/BookingProgressStepper";
import {
  Calendar,
  Clock,
  ArrowRight,
  Camera,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  QrCode,
  X,
  CalendarClock,
  XCircle,
  Star,
  BadgeCheck,
} from "lucide-react";

const TIME_SLOTS = [
  "08:30 - 10:30",
  "10:30 - 12:30",
  "13:30 - 15:30",
  "15:30 - 17:30",
  "18:00 - 20:00",
];

const STATUS_CONFIG = {
  CHO_XAC_NHAN: { label: "Tạm giữ chỗ — Chờ chuyển cọc", bg: "bg-amber-50", text: "text-amber-800", border: "border-amber-300", icon: Clock },
  DA_COC: { label: "Đã cọc — Chuẩn bị chụp", bg: "bg-blue-50", text: "text-blue-700", border: "border-blue-200", icon: CheckCircle2 },
  DANG_CHUP: { label: "Đang diễn ra buổi chụp", bg: "bg-purple-50", text: "text-purple-700", border: "border-purple-200", icon: Camera },
  CHO_DUYET_ANH: { label: "Chờ bạn duyệt ảnh", bg: "bg-[#E07A5F]/10", text: "text-[#E07A5F]", border: "border-[#E07A5F]/30", icon: AlertCircle },
  DANG_RETOUCH: { label: "Studio đang hậu kỳ ảnh", bg: "bg-[#8B9E7B]/15", text: "text-[#3E5C3B]", border: "border-[#8B9E7B]/30", icon: RefreshCw },
  HOAN_THANH: { label: "Đã hoàn thành", bg: "bg-emerald-50", text: "text-emerald-700", border: "border-emerald-200", icon: CheckCircle2 },
  DA_HUY: { label: "Đã huỷ", bg: "bg-gray-100", text: "text-gray-600", border: "border-gray-200", icon: AlertCircle },
};

export default function BookingsTab({ bookings = [], onRefresh }) {
  const toast = useToast();
  const [selectedBookingForQR, setSelectedBookingForQR] = useState(null);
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

        if (onLeave || busySlots.includes(newTimeSlot)) {
          const firstFree = TIME_SLOTS.find((s) => !busySlots.includes(s)) || "";
          setNewTimeSlot(onLeave ? "" : firstFree);
        }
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

  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  const minDate = tomorrow.toISOString().split("T")[0];

  const handleCancelBooking = async (booking) => {
    const warning =
      booking.status === "DA_COC"
        ? "Đơn này đã đặt cọc 30%. Hủy lịch sẽ áp dụng chính sách bảo lưu/mất cọc của Studio. Bạn có chắc muốn hủy không?"
        : "Bạn có chắc muốn hủy đơn tạm giữ chỗ này ngay lập tức không?";
    if (!confirm(warning)) return;
    try {
      const res = await axiosClient.patch(`/api/bookings/${booking.id}/cancel`, {
        reason: "Khách tự hủy trên trang tài khoản",
      });
      toast.success(res.data?.message || "Đã hủy lịch thành công.");
      onRefresh?.();
    } catch (err) {
      toast.error(err?.response?.data?.error || "Không thể hủy đơn.");
    }
  };

  const handleRescheduleSubmit = async (e) => {
    e.preventDefault();
    if (!reschedulingBooking || !newDate || !newTimeSlot) return;
    setSubmitting(true);
    try {
      const res = await axiosClient.patch(`/api/bookings/${reschedulingBooking.id}/reschedule`, {
        bookingDate: newDate,
        timeSlot: newTimeSlot,
      });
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
      <div className="bg-white rounded-3xl p-12 text-center border border-[#DDD8CC] shadow-sm animate-fade-in">
        <div className="w-16 h-16 rounded-full bg-[#8B9E7B]/15 text-[#3E5C3B] flex items-center justify-center mx-auto mb-4">
          <Calendar className="w-8 h-8" />
        </div>
        <h3 className="text-xl font-serif font-bold text-[#1E231D] mb-2">Bạn chưa có lịch chụp nào</h3>
        <p className="text-[#4F564D] max-w-md mx-auto text-sm mb-6">
          Hãy chọn concept và đặt lịch để lưu giữ những khoảnh khắc thanh xuân đáng nhớ cùng Bơ Studio nhé.
        </p>
        <Link to="/dat-lich"className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-[#E07A5F] hover:bg-[#C8644A] text-white text-sm font-semibold shadow-sm">
          <Camera className="w-4 h-4" />Đặt lịch ngay
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h3 className="text-xl font-serif font-bold text-[#1E231D]">Danh sách lịch chụp ({bookings.length})</h3>
          <p className="text-xs text-[#8C9488] mt-0.5">Theo dõi tiến độ từ lúc đặt cọc đến khi nhận sản phẩm hoàn thiện</p>
        </div>
        <Link to="/dat-lich"className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#E07A5F] hover:bg-[#C8644A] text-white text-xs font-semibold shadow-sm">
          <Camera className="w-3.5 h-3.5" />Đặt thêm lịch chụp
        </Link>
      </div>

      <div className="space-y-4">
        {bookings.map((booking) => {
          const cfg = STATUS_CONFIG[booking.status] || STATUS_CONFIG.CHO_XAC_NHAN;
          const StatusIcon = cfg.icon;
          const formattedDate = new Date(booking.bookingDate).toLocaleDateString("vi-VN", {
            weekday: "long",
            day: "numeric",
            month: "long",
            year: "numeric",
          });
          const isDeposited = !["CHO_XAC_NHAN", "DA_HUY"].includes(booking.status);
          const paidAmount = Number(
            booking.paidAmount ?? (booking.isFullyPaid ? booking.totalPrice : isDeposited ? booking.depositAmount : 0)
          );
          const remainingAmount = Number(
            booking.remainingAmount ?? Math.max(0, Number(booking.totalPrice) - paidAmount)
          );

          return (
            <div key={booking.id} className="bg-white rounded-3xl p-6 border border-[#DDD8CC] shadow-sm hover:shadow-md transition-shadow">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
                <div className="flex items-start gap-4 flex-1">
                  {booking.concept?.imageUrl ? (
                    <img src={booking.concept.imageUrl} alt={booking.concept.name} className="w-20 h-20 rounded-2xl object-cover flex-shrink-0 border border-[#DDD8CC]" />
                  ) : (
                    <div className="w-20 h-20 rounded-2xl bg-[#8B9E7B]/10 border border-[#8B9E7B]/20 flex items-center justify-center text-[#8B9E7B] flex-shrink-0">
                      <Camera className="w-7 h-7" />
                    </div>
                  )}

                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h4 className="font-serif text-lg font-bold text-[#1E231D]">{booking.service.name}</h4>
                      {booking.concept && (
                        <span className="text-xs px-2.5 py-0.5 rounded-full bg-[#FAF9F5] border border-[#DDD8CC] text-[#3E5C3B] font-medium">
                          Concept: {booking.concept.name}
                        </span>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-y-1 gap-x-4 text-xs text-[#4F564D] pt-1">
                      <span className="flex items-center gap-1.5 font-medium text-[#1E231D]">
                        <Calendar className="w-3.5 h-3.5 text-[#8B9E7B]" />{formattedDate}
                      </span>
                      <span className="flex items-center gap-1.5">
                        <Clock className="w-3.5 h-3.5 text-[#8B9E7B]" />Khung giờ: {booking.timeSlot}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 pt-1 text-xs text-[#4F564D]">
                      <img src={booking.photographer.avatarUrl} alt={booking.photographer.fullName} className="w-5 h-5 rounded-full object-cover" />
                      <span>Thợ chụp: <strong className="text-[#1E231D]">{booking.photographer.fullName}</strong></span>
                    </div>
                  </div>
                </div>

                <div className="flex flex-row lg:flex-col items-center lg:items-end justify-between border-t lg:border-t-0 pt-4 lg:pt-0 border-[#DDD8CC]/60 gap-3">
                  <span className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold border ${cfg.bg} ${cfg.text} ${cfg.border}`}>
                    <StatusIcon className="w-3.5 h-3.5" />{cfg.label}
                  </span>

                  {/* Sửa hiển thị tài chính chính xác theo Lỗ hổng #3 */}
                  <div className="text-right">
                    <p className="text-xs text-[#8C9488]">Tổng chi phí</p>
                    <p className="text-lg font-bold text-[#E07A5F]">{formatVND(booking.totalPrice)}</p>
                    {!isDeposited ? (
                      <p className="text-[11px] text-amber-700 font-medium">
                        Cần cọc (30%): {formatVND(booking.depositAmount)}
                      </p>
                    ) : booking.isFullyPaid && remainingAmount === 0 ? (
                      <p className="text-[11px] text-emerald-700 font-semibold inline-flex items-center justify-end gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Đã thanh toán đủ 100%</span>
                      </p>
                    ) : (
                      <p className="text-[11px] text-[#4F564D]">
                        Đã thanh toán: {formatVND(paidAmount)} · Còn lại:{" "}
                        <strong className="text-[#E07A5F]">{formatVND(remainingAmount)}</strong>
                      </p>
                    )}
                  </div>
                </div>
              </div>

              {/* Nút Đổi lịch & Hủy đơn cho đơn CHO_XAC_NHAN hoặc DA_COC (Lỗ hổng #8) */}
              {["CHO_XAC_NHAN", "DA_COC"].includes(booking.status) && (
                <div className="mt-4 pt-4 border-t border-[#DDD8CC] flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2">
                    {booking.status === "CHO_XAC_NHAN" && (
                      <button
                        type="button"
                        onClick={() =>setSelectedBookingForQR(booking)}
                        className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#3E5C3B] hover:bg-[#2F462D] text-white text-xs font-semibold shadow-sm cursor-pointer"
                      >
                        <QrCode className="w-3.5 h-3.5" />Xem mã VietQR cọc
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        const existingDate = String(booking.bookingDate).slice(0, 10);
                        setReschedulingBooking(booking);
                        setNewDate(existingDate >= minDate ? existingDate : minDate);
                        setNewTimeSlot(booking.timeSlot);
                      }}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-[#8B9E7B] text-[#3E5C3B] hover:bg-[#8B9E7B]/10 text-xs font-semibold cursor-pointer"
                    >
                      <CalendarClock className="w-3.5 h-3.5" />Đổi lịch chụp
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() =>handleCancelBooking(booking)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-red-200 text-red-600 hover:bg-red-50 text-xs font-semibold cursor-pointer"
                  >
                    <XCircle className="w-3.5 h-3.5" />Hủy đơn
                  </button>
                </div>
              )}

              {booking.status === "CHO_DUYET_ANH" && (
                <div className="mt-4 pt-4 border-t border-[#DDD8CC] flex flex-wrap items-center justify-between gap-3 bg-[#E07A5F]/5 p-4 rounded-2xl">
                  <div className="text-xs text-[#1E231D]">
                    <span className="font-semibold text-[#E07A5F]">Ảnh đã có sẵn trên cổng duyệt!</span> Hãy chọn những bức ảnh ưng ý để studio tiến hành hậu kỳ.
                  </div>
                  <Link to="/tai-khoan?tab=albums" className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#E07A5F] hover:bg-[#C8644A] text-white text-xs font-semibold">
                    Đi tới Cổng Duyệt Ảnh<ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              )}

              {booking.status === "HOAN_THANH" && (
                <div className="mt-4 pt-4 border-t border-[#DDD8CC]">
                  {booking.review ? (
                    <div className="bg-emerald-50/70 border border-emerald-200 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-emerald-800">
                          <BadgeCheck className="w-4 h-4 text-emerald-600" />
                          <span>Đã gửi đánh giá xác thực</span>
                          <span className="text-[#4F564D] font-normal">
                            · Gói chụp: <strong>{booking.review.serviceRating}/5</strong> · Thợ ảnh: <strong>{booking.review.photographerRating}/5</strong>
                          </span>
                        </div>
                        {booking.review.comment && (
                          <p className="text-xs text-[#4F564D] italic">"{booking.review.comment}"</p>
                        )}
                      </div>
                      <div className="flex items-center gap-0.5 shrink-0">
                        {[1, 2, 3, 4, 5].map((n) => (
                          <Star
                            key={n}
                            className={`w-4 h-4 ${
                              n <= booking.review.serviceRating ? "fill-amber-400 text-amber-400" : "text-neutral-300"
                            }`}
                          />
                        ))}
                      </div>
                    </div>
                  ) : (
                    <div className="bg-[#FAF9F5] border border-[#DDD8CC] rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
                      <div className="text-xs text-[#4F564D]">
                        <span className="font-semibold text-[#1E231D]">Buổi chụp đã hoàn tất!</span> Chia sẻ trải nghiệm thực tế để giúp các khách hàng khác và Bơ Studio hoàn thiện hơn.
                      </div>
                      <button
                        type="button"
                        onClick={() => handleOpenReview(booking)}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#E07A5F] hover:bg-[#C8644A] text-white text-xs font-semibold shadow-sm cursor-pointer"
                      >
                        <Star className="w-3.5 h-3.5 fill-white" />
                        <span>Đánh giá buổi chụp</span>
                      </button>
                    </div>
                  )}
                </div>
              )}

              {/* Thanh tiến trình 6 bước + gợi ý bước tiếp theo */}
              <BookingProgressStepper status={booking.status} />
            </div>
          );
        })}
      </div>

      {/* Modal Đổi Lịch Chụp (tự động khóa ca đã kín & cảnh báo ngày nghỉ của thợ) */}
      {reschedulingBooking && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4" onClick={() => setReschedulingBooking(null)}>
          <div className="bg-white rounded-3xl max-w-md w-full p-6 space-y-4 shadow-2xl border border-[#DDD8CC]" onClick={(e) => e.stopPropagation()}>
            <div className="flex justify-between items-center pb-3 border-b border-[#DDD8CC]">
              <h4 className="font-serif text-lg font-bold text-[#1E231D]">Đổi Ngày / Giờ Chụp</h4>
              <button type="button" onClick={() => setReschedulingBooking(null)} className="cursor-pointer"><X className="w-5 h-5" /></button>
            </div>
            <p className="text-xs text-[#4F564D]">
              Đơn <strong>{reschedulingBooking.service.name}</strong> · Thợ chụp: <strong>{reschedulingBooking.photographer.fullName}</strong>. (Hỗ trợ đổi trước giờ bắt đầu chụp tối thiểu 24 giờ).
            </p>
            <form onSubmit={handleRescheduleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold mb-1.5 text-[#1E231D]">Ngày chụp mới *</label>
                <input
                  type="date"
                  min={minDate}
                  required
                  value={newDate}
                  onChange={(e) => setNewDate(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl border border-[#DDD8CC] text-sm focus:outline-none focus:border-[#8B9E7B]"
                />
              </div>

              {isPhotogOnLeaveDate && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700 font-medium">
                  Nhiếp ảnh gia {reschedulingBooking.photographer.fullName} đang nghỉ phép vào ngày này. Vui lòng chọn ngày khác.
                </div>
              )}

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-xs font-semibold text-[#1E231D]">Chọn khung giờ trống *</label>
                  {loadingSlots && <span className="text-[11px] text-[#8C9488]">Đang kiểm tra lịch...</span>}
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  {TIME_SLOTS.map((slot) => {
                    const isBusy = isPhotogOnLeaveDate || rescheduleBookedSlots.includes(slot);
                    const isSameCurrent =
                      newDate === String(reschedulingBooking.bookingDate).slice(0, 10) &&
                      slot === reschedulingBooking.timeSlot;
                    return (
                      <button
                        type="button"
                        key={slot}
                        disabled={isBusy}
                        onClick={() => setNewTimeSlot(slot)}
                        className={`py-2.5 px-3 rounded-xl border text-xs font-semibold transition-all ${
                          isBusy
                            ? "bg-neutral-100 text-neutral-400 border-neutral-200 line-through cursor-not-allowed"
                            : newTimeSlot === slot
                            ? "bg-[#3E5C3B] text-white border-[#3E5C3B] shadow-sm cursor-pointer"
                            : "bg-[#FAF9F5] text-[#1E231D] border-[#DDD8CC] hover:border-[#8B9E7B] cursor-pointer"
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
                <button type="button" onClick={() => setReschedulingBooking(null)} className="px-4 py-2 rounded-full border border-[#DDD8CC] text-sm cursor-pointer">Đóng</button>
                <button
                  type="submit"
                  disabled={submitting || !newDate || !newTimeSlot || isPhotogOnLeaveDate}
                  className="px-5 py-2 rounded-full bg-[#3E5C3B] text-white text-sm font-semibold cursor-pointer disabled:opacity-50"
                >
                  {submitting ? "Đang cập nhật..." : "Xác nhận đổi lịch"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Đánh Giá 5 Sao Xác Thực */}
      {reviewingBooking && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4" onClick={() => setReviewingBooking(null)}>
          <div className="bg-white rounded-3xl max-w-md w-full p-6 space-y-5 shadow-2xl border border-[#DDD8CC]" onClick={(e) => e.stopPropagation()}>
            <div className="flex justify-between items-center pb-3 border-b border-[#DDD8CC]">
              <div>
                <h4 className="font-serif text-lg font-bold text-[#1E231D]">Đánh Giá Buổi Chụp</h4>
                <p className="text-xs text-[#8C9488]">{reviewingBooking.service.name} · {reviewingBooking.photographer.fullName}</p>
              </div>
              <button type="button" onClick={() => setReviewingBooking(null)} className="cursor-pointer"><X className="w-5 h-5" /></button>
            </div>

            <form onSubmit={handleSubmitReview} className="space-y-4">
              <div className="p-3.5 rounded-2xl bg-[#FAF9F5] border border-[#DDD8CC] space-y-2">
                <label className="block text-xs font-semibold text-[#1E231D]">Chất lượng gói chụp &amp; Studio *</label>
                <div className="flex items-center gap-1.5">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => setServiceRating(n)}
                      className="p-1 cursor-pointer transition-transform hover:scale-110"
                      aria-label={`Chấm ${n} sao cho gói chụp`}
                    >
                      <Star className={`w-7 h-7 ${n <= serviceRating ? "fill-amber-400 text-amber-400" : "text-neutral-300"}`} />
                    </button>
                  ))}
                  <span className="ml-2 text-xs font-bold text-[#3E5C3B]">{serviceRating}/5 sao</span>
                </div>
              </div>

              <div className="p-3.5 rounded-2xl bg-[#FAF9F5] border border-[#DDD8CC] space-y-2">
                <label className="block text-xs font-semibold text-[#1E231D]">
                  Nhiếp ảnh gia ({reviewingBooking.photographer.fullName}) *
                </label>
                <div className="flex items-center gap-1.5">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => setPhotographerRating(n)}
                      className="p-1 cursor-pointer transition-transform hover:scale-110"
                      aria-label={`Chấm ${n} sao cho nhiếp ảnh gia`}
                    >
                      <Star className={`w-7 h-7 ${n <= photographerRating ? "fill-amber-400 text-amber-400" : "text-neutral-300"}`} />
                    </button>
                  ))}
                  <span className="ml-2 text-xs font-bold text-[#3E5C3B]">{photographerRating}/5 sao</span>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#1E231D] mb-1.5">Nhận xét của bạn (Tuỳ chọn)</label>
                <textarea
                  rows={3}
                  maxLength={1000}
                  value={reviewComment}
                  onChange={(e) => setReviewComment(e.target.value)}
                  placeholder="Chia sẻ cảm nhận về ánh sáng, không gian studio, thái độ hỗ trợ tạo dáng và chất lượng ảnh thành phẩm..."
                  className="w-full p-3 rounded-2xl border border-[#DDD8CC] text-sm focus:outline-none focus:border-[#8B9E7B] resize-none"
                />
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button type="button" onClick={() => setReviewingBooking(null)} className="px-4 py-2 rounded-full border border-[#DDD8CC] text-sm cursor-pointer">
                  Đóng
                </button>
                <button
                  type="submit"
                  disabled={submittingReview}
                  className="px-6 py-2 rounded-full bg-[#3E5C3B] hover:bg-[#2F462D] text-white text-sm font-semibold cursor-pointer disabled:opacity-50"
                >
                  {submittingReview ? "Đang gửi..." : "Gửi đánh giá"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {selectedBookingForQR && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"onClick={() =>setSelectedBookingForQR(null)}>
          <div className="relative max-w-2xl w-full"onClick={(e) =>e.stopPropagation()}>
            <button
              type="button"
              onClick={() =>setSelectedBookingForQR(null)}
              className="absolute -top-3 -right-3 sm:top-4 sm:right-4 w-9 h-9 rounded-full bg-neutral-800 text-white flex items-center justify-center z-20 shadow-lg cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
            <VietQRCard
              bookingId={selectedBookingForQR.id}
              depositAmount={selectedBookingForQR.depositAmount}
              expiresAt={selectedBookingForQR.expiresAt}
              initialPaid={selectedBookingForQR.status === "DA_COC"}
              onPaymentSuccess={() => {
                setTimeout(() => {
                  setSelectedBookingForQR(null);
                  onRefresh?.();
                }, 1000);
              }}
            />
          </div>
        </div>
      )}
    </div>
  );
}
