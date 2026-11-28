import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import {
  QrCode,
  ShieldCheck,
  CheckCircle2,
  Clock,
  Lock,
  Sparkles,
} from "lucide-react";
import axiosClient from "../../api/axiosClient";
import { formatVND, calculateDeposit } from "../../utils/format";
import VietQRCard from "./VietQRCard";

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
  const [selectedServiceId, setSelectedServiceId] = useState(initialServiceId);
  const [selectedConceptId, setSelectedConceptId] = useState(initialConceptId);
  const [selectedPhotographerId, setSelectedPhotographerId] = useState(initialPhotographerId);
  const [bookingDate, setBookingDate] = useState("");
  const [selectedTimeSlot, setSelectedTimeSlot] = useState("");
  const [bookedSlots, setBookedSlots] = useState([]);
  const paymentMethod = "VIETQR";
  const [clientNote, setClientNote] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [successBookingId, setSuccessBookingId] = useState("");
  const [successExpiresAt, setSuccessExpiresAt] = useState(undefined);
  const [isDepositPaid, setIsDepositPaid] = useState(false);
  const [onLeavePhotographerIds, setOnLeavePhotographerIds] = useState([]);

  const selectedService = services.find((s) => s.id === selectedServiceId);
  const selectedConcept = selectedService?.concepts?.find((c) => c.id === selectedConceptId);
  const selectedPhotographer = photographers.find((p) => p.id === selectedPhotographerId);

  const basePrice = selectedService ? Number(selectedService.basePrice) : 0;
  const extraPrice = selectedConcept ? Number(selectedConcept.extraPrice) : 0;
  const totalPrice = basePrice + extraPrice;
  const depositAmount = calculateDeposit(totalPrice);

  useEffect(() => {
    if (!initialConceptId) setSelectedConceptId("");
  }, [selectedServiceId, initialConceptId]);

  useEffect(() => {
    const fetchOnLeave = async () => {
      if (!bookingDate) {
        setOnLeavePhotographerIds([]);
        return;
      }
      try {
        const res = await axiosClient.get("/api/photographers/leaves", { params: { date: bookingDate } });
        const leaveIds = res.data?.photographerIds || [];
        setOnLeavePhotographerIds(leaveIds);
        if (leaveIds.includes(selectedPhotographerId)) {
          setSelectedPhotographerId("");
        }
      } catch {
        setOnLeavePhotographerIds([]);
      }
    };
    fetchOnLeave();
  }, [bookingDate, selectedPhotographerId]);

  useEffect(() => {
    const fetchSlots = async () => {
      if (!selectedPhotographerId || !bookingDate) {
        setBookedSlots([]);
        return;
      }
      try {
        const res = await axiosClient.get("/api/bookings/booked-slots", {
          params: {
            photographerId: selectedPhotographerId,
            date: bookingDate,
            conceptId: selectedConceptId || undefined,
          },
        });
        const slots = res.data?.data || [];
        setBookedSlots(slots);
        if (slots.includes(selectedTimeSlot)) setSelectedTimeSlot("");
      } catch {
        setBookedSlots([]);
      }
    };
    fetchSlots();
  }, [selectedPhotographerId, bookingDate, selectedConceptId, selectedTimeSlot]);

  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  const minDate = tomorrow.toISOString().split("T")[0];

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    if (!user) {
      setShowAuthModal(true);
      return;
    }
    if (!selectedServiceId) return setError("Vui lòng chọn gói dịch vụ.");
    if (!selectedPhotographerId) return setError("Vui lòng chọn nhiếp ảnh gia.");
    if (!bookingDate) return setError("Vui lòng chọn ngày chụp.");
    if (!selectedTimeSlot) return setError("Vui lòng chọn khung giờ.");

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
      });
      if (res.data?.success && res.data.bookingId) {
        setSuccessBookingId(res.data.bookingId);
        setSuccessExpiresAt(res.data.expiresAt);
      } else {
        setError(res.data?.error || "Đã xảy ra lỗi. Vui lòng thử lại.");
      }
    } catch (err) {
      setError(err?.response?.data?.error || "Đã xảy ra lỗi khi đặt lịch.");
    } finally {
      setIsLoading(false);
    }
  };

  if (successBookingId) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-12 animate-fade-in">
        <div className="text-center mb-8">
          <div
            className={`w-16 h-16 rounded-full mx-auto mb-4 flex items-center justify-center ${
              isDepositPaid
                ? "bg-emerald-100 text-emerald-700"
                : "bg-amber-100 text-amber-700"
            }`}
          >
            {isDepositPaid ? <CheckCircle2 className="w-8 h-8" /> : <Clock className="w-8 h-8" />}
          </div>
          <h2 className="text-2xl sm:text-3xl text-[#1E231D] mb-3 font-bold"style={{ fontFamily: "'Playfair Display', serif" }}>
            {isDepositPaid ? "Xác Nhận Đặt Cọc Thành Công!" : "Yêu Cầu Giữ Chỗ Đã Được Tiếp Nhận"}
          </h2>
          <div
            className={`inline-flex items-center gap-2 px-4 py-1.5 rounded-full text-xs font-bold mb-4 shadow-sm ${
              isDepositPaid
                ? "bg-emerald-100 text-emerald-900 border border-emerald-300"
                : "bg-amber-100 text-amber-950 border-2 border-amber-400"
            }`}
          >
            {isDepositPaid
              ? "Trạng thái: ĐÃ CỌC (Lịch chụp đã được chốt chính thức)"
              : "Trạng thái: TẠM GIỮ CHỖ (Chưa chốt lịch — Chờ thanh toán cọc)"}
          </div>
        </div>

        <VietQRCard
          bookingId={successBookingId}
          depositAmount={depositAmount}
          initialPaid={isDepositPaid}
          expiresAt={successExpiresAt}
          onPaymentSuccess={() =>setIsDepositPaid(true)}
          className="mb-8"
        />

        <div className="flex flex-col sm:flex-row items-center justify-center gap-4 max-w-md mx-auto">
          <Link
            to="/tai-khoan?tab=bookings"
            className="w-full sm:flex-1 py-3.5 rounded-full bg-[#E07A5F] hover:bg-[#C8644A] text-white font-semibold text-sm text-center transition-colors shadow-md"
          >
            Xem lịch chụp của tôi
          </Link>
          <Link
            to="/"
            className="w-full sm:flex-1 py-3.5 rounded-full border border-[#8B9E7B] text-[#3E5C3B] hover:bg-[#8B9E7B] hover:text-white font-semibold text-sm text-center transition-colors"
          >
            Về trang chủ
          </Link>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-12 gap-8">
      <div className="lg:col-span-8 space-y-6">
        {error && (
          <div className="p-4 rounded-2xl bg-red-50 border border-red-200 text-red-700 text-sm font-medium">
             {error}
          </div>
        )}

        {/* Bước 1: Chọn gói dịch vụ */}
        <div className="bg-white rounded-3xl p-6 sm:p-8 border border-[#DDD8CC] shadow-sm space-y-4">
          <h3 className="font-serif text-xl font-bold text-[#1E231D]">1. Chọn Gói Dịch Vụ</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {services.map((svc) => (
              <button
                type="button"
                key={svc.id}
                onClick={() =>setSelectedServiceId(svc.id)}
                className={`p-4 rounded-2xl border-2 text-left transition-all cursor-pointer ${
                  selectedServiceId === svc.id
                    ? "border-[#8B9E7B] bg-[#8B9E7B]/10 shadow-sm"
                    : "border-[#DDD8CC] hover:border-[#8B9E7B]/50"
                }`}
              >
                <div className="flex justify-between items-start gap-2">
                  <p className="font-bold text-sm text-[#1E231D]">{svc.name}</p>
                  <span className="text-xs font-bold text-[#E07A5F] whitespace-nowrap">{formatVND(svc.basePrice)}</span>
                </div>
                <p className="text-xs text-[#8C9488] mt-1 inline-flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5 text-[#8B9E7B]" />
                  <span>{svc.duration}</span>
                </p>
              </button>
            ))}
          </div>

          {/* Concept đi kèm */}
          {selectedService?.concepts?.length >0 && (
            <div className="pt-4 border-t border-[#DDD8CC] space-y-3">
              <label className="block text-sm font-semibold text-[#1E231D]">
                Chọn Concept (Tuỳ chọn)
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() =>setSelectedConceptId("")}
                  className={`p-3 rounded-xl border text-left text-xs cursor-pointer ${
                    !selectedConceptId ? "border-[#8B9E7B] bg-[#FAF9F5] font-semibold" : "border-[#DDD8CC]"
                  }`}
                >
                  Tư vấn Concept tự do tại Studio (+0 VNĐ)
                </button>
                {selectedService.concepts.map((c) => (
                  <button
                    type="button"
                    key={c.id}
                    onClick={() =>setSelectedConceptId(c.id)}
                    className={`p-3 rounded-xl border text-left text-xs flex items-center gap-3 cursor-pointer ${
                      selectedConceptId === c.id ? "border-[#8B9E7B] bg-[#8B9E7B]/10" : "border-[#DDD8CC]"
                    }`}
                  >
                    <img src={c.imageUrl} alt={c.name} className="w-10 h-10 rounded-lg object-cover flex-shrink-0" />
                    <div className="min-w-0">
                      <p className="font-semibold text-[#1E231D] truncate">{c.name}</p>
                      <p className="text-[11px] text-[#E07A5F]">
                        {c.extraPrice >0 ? `+${formatVND(c.extraPrice)}` : "Miễn phí"}
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Bước 2: Chọn ngày & Nhiếp ảnh gia */}
        <div className="bg-white rounded-3xl p-6 sm:p-8 border border-[#DDD8CC] shadow-sm space-y-5">
          <h3 className="font-serif text-xl font-bold text-[#1E231D]">2. Chọn Ngày, Thợ Ảnh &amp; Khung Giờ</h3>

          <div>
            <label className="block text-xs font-semibold text-[#1E231D] mb-1.5">Ngày chụp *</label>
            <input
              type="date"
              min={minDate}
              value={bookingDate}
              onChange={(e) =>setBookingDate(e.target.value)}
              className="w-full sm:w-64 px-4 py-2.5 rounded-xl border border-[#DDD8CC] text-sm focus:outline-none focus:border-[#8B9E7B]"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#1E231D] mb-2">Chọn Nhiếp ảnh gia *</label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() =>setSelectedPhotographerId("auto")}
                className={`p-3.5 rounded-2xl border-2 text-left transition-all cursor-pointer ${
                  selectedPhotographerId === "auto"
                    ? "border-[#8B9E7B] bg-[#8B9E7B]/10"
                    : "border-[#DDD8CC] hover:border-[#8B9E7B]/50"
                }`}
              >
                <p className="font-bold text-sm text-[#1E231D] flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 text-[#8B9E7B]" />
                  <span>Studio tự sắp xếp</span>
                </p>
                <p className="text-xs text-[#8C9488]">Hệ thống tự chọn thợ ảnh trống lịch phù hợp nhất</p>
              </button>

              {photographers.map((p) => {
                const isLeave = onLeavePhotographerIds.includes(p.id);
                return (
                  <button
                    type="button"
                    key={p.id}
                    disabled={isLeave}
                    onClick={() =>setSelectedPhotographerId(p.id)}
                    className={`p-3.5 rounded-2xl border-2 text-left flex items-center gap-3 transition-all ${
                      isLeave
                        ? "opacity-50 cursor-not-allowed bg-neutral-100 border-neutral-200"
                        : selectedPhotographerId === p.id
                        ? "border-[#8B9E7B] bg-[#8B9E7B]/10 cursor-pointer"
                        : "border-[#DDD8CC] hover:border-[#8B9E7B]/50 cursor-pointer"
                    }`}
                  >
                    <img src={p.avatarUrl} alt={p.fullName} className="w-11 h-11 rounded-full object-cover flex-shrink-0" />
                    <div className="min-w-0">
                      <p className="font-bold text-sm text-[#1E231D] truncate">{p.fullName}</p>
                      <p className="text-[11px] text-[#8C9488] truncate">
                        {isLeave ? "Đang nghỉ phép ngày này" : p.specialty}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#1E231D] mb-2">Chọn Khung giờ *</label>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {TIME_SLOTS.map((slot) => {
                const isBooked = bookedSlots.includes(slot);
                return (
                  <button
                    type="button"
                    key={slot}
                    disabled={isBooked}
                    onClick={() =>setSelectedTimeSlot(slot)}
                    className={`py-2.5 px-3 rounded-xl border text-xs font-semibold transition-all ${
                      isBooked
                        ? "bg-neutral-100 text-neutral-400 border-neutral-200 line-through cursor-not-allowed"
                        : selectedTimeSlot === slot
                        ? "bg-[#3E5C3B] text-white border-[#3E5C3B] shadow-sm cursor-pointer"
                        : "bg-[#FAF9F5] text-[#1E231D] border-[#DDD8CC] hover:border-[#8B9E7B] cursor-pointer"
                    }`}
                  >
                    {slot}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Bước 3: Phương thức thanh toán VietQR & Ghi chú */}
        <div className="bg-white rounded-3xl p-6 sm:p-8 border border-[#DDD8CC] shadow-sm space-y-5">
          <h3 className="font-serif text-xl font-bold text-[#1E231D]">3. Phương Thức Thanh Toán Cọc &amp; Ghi Chú</h3>
          <div className="p-4 rounded-2xl border-2 border-[#8B9E7B] bg-[#8B9E7B]/10 flex items-start gap-3.5">
            <div className="w-10 h-10 rounded-xl bg-[#3E5C3B] text-white flex items-center justify-center shrink-0">
              <QrCode className="w-5 h-5" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-bold text-[#1E231D]">
                  Chuyển khoản QR Ngân hàng (VietQR chuẩn NAPAS 247)
                </p>
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-white border border-[#8B9E7B]/40 text-[11px] font-semibold text-[#3E5C3B]">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>Đối soát tự động</span>
                </span>
              </div>
              <p className="text-xs text-[#4F564D] mt-1 leading-relaxed">
                Hỗ trợ quét mã 24/7 bằng mọi ứng dụng Ngân hàng và Ví điện tử tại Việt Nam — tự động điền sẵn số tiền cọc 30% và mã đơn giữ chỗ.
              </p>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#1E231D] mb-1.5">Ghi chú cho Studio (Tuỳ chọn)</label>
            <textarea
              rows={3}
              value={clientNote}
              onChange={(e) =>setClientNote(e.target.value)}
              placeholder="Ví dụ: Mong muốn chụp tone màu film ấm, cần hỗ trợ trang phục..."
              className="w-full p-3.5 rounded-2xl border border-[#DDD8CC] text-sm focus:outline-none focus:border-[#8B9E7B] resize-none"
            />
          </div>
        </div>
      </div>

      {/* Cột phải: Tóm tắt đơn */}
      <div className="lg:col-span-4">
        <div className="bg-white rounded-3xl p-6 border border-[#DDD8CC] shadow-sm sticky top-24 space-y-5">
          <h3 className="font-serif text-xl font-bold text-[#1E231D] pb-3 border-b border-[#DDD8CC]">
            Tóm Tắt Đơn Chụp
          </h3>

          <div className="space-y-3 text-sm">
            <div className="flex justify-between">
              <span className="text-[#8C9488]">Gói dịch vụ:</span>
              <span className="font-semibold text-[#1E231D] text-right">{selectedService?.name || "Chưa chọn"}</span>
            </div>
            {selectedConcept && (
              <div className="flex justify-between gap-2">
                <span className="text-[#8C9488] shrink-0">Concept:</span>
                <span className="font-semibold text-[#3E5C3B] text-right">{selectedConcept.name}</span>
              </div>
            )}
            <div className="flex justify-between gap-2">
              <span className="text-[#8C9488] shrink-0">Nhiếp ảnh gia:</span>
              <span className="font-semibold text-[#1E231D] text-right">
                {selectedPhotographerId === "auto"
                  ? "Studio tự sắp xếp"
                  : selectedPhotographer?.fullName || "Chưa chọn"}
              </span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-[#8C9488]">Ngày &amp; Giờ:</span>
              <span className="font-semibold text-[#1E231D] text-right">
                {bookingDate || "--"} {selectedTimeSlot ? `(${selectedTimeSlot})` : ""}
              </span>
            </div>
          </div>

          <div className="pt-4 border-t border-[#DDD8CC] space-y-2">
            <div className="flex justify-between text-sm">
              <span className="text-[#4F564D]">Tổng chi phí:</span>
              <span className="font-bold text-lg text-[#1E231D]">{formatVND(totalPrice)}</span>
            </div>
            <div className="flex justify-between text-sm bg-[#FAF9F5] p-3 rounded-xl border border-[#DDD8CC]">
              <span className="font-semibold text-[#3E5C3B]">Tiền cọc giữ lịch (30%):</span>
              <span className="font-bold text-lg text-[#E07A5F]">{formatVND(depositAmount)}</span>
            </div>
          </div>

          <button
            type="submit"
            disabled={isLoading}
            className="w-full py-3.5 rounded-full bg-[#E07A5F] hover:bg-[#C8644A] disabled:opacity-50 text-white font-semibold text-sm shadow-md transition-all cursor-pointer"
          >
            {isLoading ? "Đang xử lý đặt lịch..." : "Xác nhận đặt lịch & Lấy mã VietQR"}
          </button>
        </div>
      </div>

      {/* Modal yêu cầu đăng nhập */}
      {showAuthModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 text-center space-y-4 shadow-2xl">
            <div className="w-14 h-14 rounded-full bg-[#8B9E7B]/15 text-[#3E5C3B] flex items-center justify-center mx-auto">
              <Lock className="w-7 h-7" />
            </div>
            <h4 className="font-serif text-xl font-bold text-[#1E231D]">Vui lòng đăng nhập để đặt lịch</h4>
            <p className="text-sm text-[#4F564D]">
              Tài khoản giúp bạn theo dõi tiến độ buổi chụp và truy cập Cổng duyệt ảnh trực tuyến sau khi chụp.
            </p>
            <div className="flex gap-3 pt-2">
              <button
                type="button"
                onClick={() =>setShowAuthModal(false)}
                className="flex-1 py-2.5 rounded-full border border-[#DDD8CC] text-sm text-[#4F564D]"
              >
                Đóng
              </button>
              <Link
                to="/dang-nhap?redirect=/dat-lich"
                className="flex-1 py-2.5 rounded-full bg-[#E07A5F] text-white text-sm font-semibold"
              >
                Đăng nhập ngay
              </Link>
            </div>
          </div>
        </div>
      )}
    </form>
  );
}
