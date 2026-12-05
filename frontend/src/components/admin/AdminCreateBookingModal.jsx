import { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import {
  X,
  UserPlus,
  Users,
  Calendar,
  Clock,
  CheckCircle2,
  AlertCircle,
  Copy,
  Check,
  Lock,
} from "lucide-react";
import axiosClient from "../../api/axiosClient";
import { formatVND, calculateDeposit } from "../../utils/format";

const TIME_SLOTS = [
  "08:30 - 10:30",
  "10:30 - 12:30",
  "13:30 - 15:30",
  "15:30 - 17:30",
  "18:00 - 20:00",
];

export default function AdminCreateBookingModal({ photographers = [], onClose, onCreated }) {
  const [customerMode, setCustomerMode] = useState("new"); // "new" | "existing"
  const [customers, setCustomers] = useState([]);
  const [services, setServices] = useState([]);

  const [customerId, setCustomerId] = useState("");
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [customerEmail, setCustomerEmail] = useState("");

  const [serviceId, setServiceId] = useState("");
  const [conceptId, setConceptId] = useState("");
  const [photographerId, setPhotographerId] = useState("auto");
  const [bookingDate, setBookingDate] = useState(() => {
    const d = new Date(Date.now() + 7 * 60 * 60 * 1000);
    return d.toISOString().slice(0, 10);
  });
  const [timeSlot, setTimeSlot] = useState("");
  const [initialStatus, setInitialStatus] = useState("DA_COC");
  const [clientNote, setClientNote] = useState("");

  const [bookedSlots, setBookedSlots] = useState([]);
  const [onLeaveIds, setOnLeaveIds] = useState([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [createdResult, setCreatedResult] = useState(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    Promise.all([axiosClient.get("/api/services"), axiosClient.get("/api/admin/customers")])
      .then(([svcRes, cusRes]) => {
        setServices(svcRes.data?.data || []);
        setCustomers((cusRes.data?.data || []).filter((u) => u.role === "CUSTOMER"));
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!bookingDate) return undefined;
    const controller = new AbortController();
    axiosClient
      .get("/api/photographers/leaves", {
        params: { date: bookingDate },
        signal: controller.signal,
      })
      .then((res) => {
        const ids = res.data?.photographerIds || [];
        setOnLeaveIds(ids);
        setPhotographerId((prev) => (prev !== "auto" && ids.includes(prev) ? "auto" : prev));
      })
      .catch((err) => {
        if (err?.name !== "CanceledError" && err?.code !== "ERR_CANCELED") {
          setOnLeaveIds([]);
        }
      });
    return () => controller.abort();
  }, [bookingDate]);

  useEffect(() => {
    if (!bookingDate || !photographerId) {
      setBookedSlots([]);
      return undefined;
    }
    const controller = new AbortController();
    axiosClient
      .get("/api/bookings/booked-slots", {
        params: {
          photographerId,
          date: bookingDate,
          conceptId: conceptId || undefined,
        },
        signal: controller.signal,
      })
      .then((res) => {
        const slots = res.data?.data || [];
        setBookedSlots(slots);
        setTimeSlot((prev) => (slots.includes(prev) ? "" : prev));
      })
      .catch((err) => {
        if (err?.name !== "CanceledError" && err?.code !== "ERR_CANCELED") {
          setBookedSlots([]);
        }
      });
    return () => controller.abort();
  }, [bookingDate, photographerId, conceptId]);

  const selectedService = services.find((s) => s.id === serviceId);
  const concepts = selectedService?.concepts || [];
  const selectedConcept = concepts.find((c) => c.id === conceptId);

  const totalPrice =
    Number(selectedService?.basePrice || 0) + Number(selectedConcept?.extraPrice || 0);
  const depositAmount = calculateDeposit(totalPrice);
  const todayStr = new Date(Date.now() + 7 * 60 * 60 * 1000).toISOString().slice(0, 10);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    if (!serviceId) return setError("Vui lòng chọn gói dịch vụ.");
    if (!bookingDate) return setError("Vui lòng chọn ngày chụp.");
    if (!timeSlot) return setError("Vui lòng chọn khung giờ còn trống.");

    setSubmitting(true);
    try {
      const payload = {
        serviceId,
        conceptId: conceptId || null,
        photographerId,
        bookingDate,
        timeSlot,
        initialStatus,
        clientNote,
      };
      if (customerMode === "existing") {
        if (!customerId) {
          setSubmitting(false);
          return setError("Vui lòng chọn khách hàng trong danh sách.");
        }
        payload.customerId = customerId;
      } else {
        payload.customerName = customerName;
        payload.customerPhone = customerPhone;
        payload.customerEmail = customerEmail;
      }

      const res = await axiosClient.post("/api/admin/bookings", payload);
      setCreatedResult(res.data?.data || { shortCode: "OK" });
      onCreated?.();
    } catch (err) {
      setError(err?.response?.data?.error || "Không thể tạo đơn đặt lịch.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopyAccount = () => {
    if (!createdResult) return;
    const txt = `Thông tin đăng nhập Cổng duyệt ảnh Bơ Studio:\nEmail: ${createdResult.customerEmail}\nMật khẩu tạm: ${createdResult.tempPassword}`;
    navigator.clipboard.writeText(txt);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[100] bg-black/60 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-3xl max-w-2xl w-full max-h-[90vh] overflow-hidden border border-[#DDD8CC] shadow-2xl flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-5 border-b border-[#DDD8CC] bg-[#FAF9F5] flex items-center justify-between gap-4">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-widest text-[#8B9E7B]">
              Tư Vấn / Tại Quầy
            </p>
            <h2
              className="text-xl sm:text-2xl font-bold text-[#1E231D]"
              style={{ fontFamily: "'Playfair Display', serif" }}
            >
              Tạo Đơn Đặt Lịch Hộ Khách
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-full hover:bg-[#F4F1EA] text-[#4F564D] flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 overflow-y-auto flex-1">
          {createdResult ? (
            <div className="py-6 text-center space-y-5">
              <div className="w-14 h-14 rounded-2xl bg-emerald-50 text-emerald-700 flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-8 h-8" />
              </div>
              <div className="space-y-1.5">
                <h3
                  className="text-2xl font-bold text-[#1E231D]"
                  style={{ fontFamily: "'Playfair Display', serif" }}
                >
                  Đã Tạo Đơn #{createdResult.shortCode} Thành Công!
                </h3>
                <p className="text-sm text-[#4F564D]">
                  Đơn đặt lịch &amp; Album duyệt ảnh đã được đưa vào lịch biểu vận hành của Studio.
                </p>
              </div>

              {createdResult.createdNewAccount && createdResult.tempPassword && (
                <div className="p-4 rounded-2xl bg-[#FAF9F5] border border-[#8B9E7B] text-left space-y-2 max-w-md mx-auto">
                  <p className="text-xs font-bold text-[#3E5C3B] uppercase tracking-wider">
                    Tài khoản Cổng Duyệt Ảnh vừa cấp cho khách
                  </p>
                  <p className="text-sm text-[#1E231D]">
                    Email: <strong>{createdResult.customerEmail}</strong>
                  </p>
                  <p className="text-sm text-[#1E231D]">
                    Mật khẩu tạm: <strong className="font-mono text-[#E07A5F]">{createdResult.tempPassword}</strong>
                  </p>
                  <button
                    type="button"
                    onClick={handleCopyAccount}
                    className="mt-2 inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white border border-[#DDD8CC] hover:border-[#3E5C3B] text-xs font-semibold text-[#3E5C3B] cursor-pointer"
                  >
                    {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copied ? "Đã sao chép gửi Zalo" : "Sao chép gửi Zalo cho khách"}</span>
                  </button>
                </div>
              )}

              <button
                type="button"
                onClick={onClose}
                className="px-7 py-3 rounded-full bg-[#3E5C3B] hover:bg-[#2F462D] text-white text-sm font-semibold cursor-pointer"
              >
                Đóng &amp; Xem lịch biểu
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-5">
              {error && (
                <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-medium flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              {/* Chuyển chế độ khách hàng */}
              <div className="inline-flex p-1 rounded-full bg-[#F4F1EA] border border-[#DDD8CC]">
                <button
                  type="button"
                  onClick={() => setCustomerMode("new")}
                  className={`inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                    customerMode === "new" ? "bg-[#3E5C3B] text-white" : "text-[#4F564D]"
                  }`}
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  <span>Khách từ tư vấn (Nhập mới)</span>
                </button>
                <button
                  type="button"
                  onClick={() => setCustomerMode("existing")}
                  className={`inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                    customerMode === "existing" ? "bg-[#3E5C3B] text-white" : "text-[#4F564D]"
                  }`}
                >
                  <Users className="w-3.5 h-3.5" />
                  <span>Khách đã có tài khoản</span>
                </button>
              </div>

              {customerMode === "new" ? (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-[#1E231D] mb-1">Họ và tên *</label>
                    <input
                      type="text"
                      required
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      placeholder="Nguyễn Lan Anh"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[#DDD8CC] bg-[#FAF9F5] focus:bg-white text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#1E231D] mb-1">Số điện thoại *</label>
                    <input
                      type="tel"
                      required
                      value={customerPhone}
                      onChange={(e) => setCustomerPhone(e.target.value)}
                      placeholder="0901234567"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[#DDD8CC] bg-[#FAF9F5] focus:bg-white text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#1E231D] mb-1">Email *</label>
                    <input
                      type="email"
                      required
                      value={customerEmail}
                      onChange={(e) => setCustomerEmail(e.target.value)}
                      placeholder="khach@gmail.com"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[#DDD8CC] bg-[#FAF9F5] focus:bg-white text-sm"
                    />
                  </div>
                </div>
              ) : (
                <div>
                  <label className="block text-xs font-semibold text-[#1E231D] mb-1">Chọn tài khoản khách hàng *</label>
                  <select
                    required
                    value={customerId}
                    onChange={(e) => setCustomerId(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#DDD8CC] bg-[#FAF9F5] focus:bg-white text-sm"
                  >
                    <option value="">-- Chọn khách hàng --</option>
                    {customers.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.fullName} ({c.phone || c.email})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {/* Gói & Concept */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#1E231D] mb-1">Gói dịch vụ *</label>
                  <select
                    required
                    value={serviceId}
                    onChange={(e) => {
                      setServiceId(e.target.value);
                      setConceptId("");
                    }}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#DDD8CC] bg-[#FAF9F5] focus:bg-white text-sm"
                  >
                    <option value="">-- Chọn gói chụp --</option>
                    {services.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name} ({formatVND(s.basePrice)})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#1E231D] mb-1">Concept</label>
                  <select
                    value={conceptId}
                    onChange={(e) => setConceptId(e.target.value)}
                    disabled={!serviceId}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#DDD8CC] bg-[#FAF9F5] focus:bg-white disabled:opacity-60 text-sm"
                  >
                    <option value="">Không chọn / Tư vấn tự do</option>
                    {concepts.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} {c.extraPrice > 0 ? `(+${formatVND(c.extraPrice)})` : "(Miễn phí)"}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Ngày chụp & Nhiếp ảnh gia */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#1E231D] mb-1">Ngày chụp *</label>
                  <input
                    type="date"
                    required
                    min={todayStr}
                    value={bookingDate}
                    onChange={(e) => setBookingDate(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#DDD8CC] bg-[#FAF9F5] focus:bg-white text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#1E231D] mb-1">Nhiếp ảnh gia</label>
                  <select
                    value={photographerId}
                    onChange={(e) => setPhotographerId(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#DDD8CC] bg-[#FAF9F5] focus:bg-white text-sm"
                  >
                    <option value="auto">Tự động chọn thợ rảnh</option>
                    {photographers.map((p) => {
                      const onLeave = onLeaveIds.includes(p.id);
                      return (
                        <option key={p.id} value={p.id} disabled={onLeave}>
                          {p.fullName} {onLeave ? "(Nghỉ phép ngày này)" : ""}
                        </option>
                      );
                    })}
                  </select>
                </div>
              </div>

              {/* Khung giờ */}
              <div>
                <label className="block text-xs font-semibold text-[#1E231D] mb-1.5">
                  Khung giờ chụp * (tự động khóa slot trùng / kín 3 phòng)
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                  {TIME_SLOTS.map((slot) => {
                    const isBlocked = bookedSlots.includes(slot);
                    const isSelected = timeSlot === slot;
                    return (
                      <button
                        key={slot}
                        type="button"
                        disabled={isBlocked}
                        onClick={() => setTimeSlot(slot)}
                        className={`py-2 px-2 rounded-xl border text-xs font-semibold transition-all flex items-center justify-center gap-1 ${
                          isBlocked
                            ? "bg-gray-100 text-gray-400 border-gray-200 cursor-not-allowed line-through"
                            : isSelected
                            ? "bg-[#3E5C3B] text-white border-[#3E5C3B] shadow-sm cursor-pointer"
                            : "bg-white text-[#1E231D] border-[#DDD8CC] hover:border-[#8B9E7B] cursor-pointer"
                        }`}
                      >
                        {isBlocked ? <Lock className="w-3 h-3" /> : <Clock className="w-3 h-3" />}
                        <span>{slot}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Trạng thái cọc & Ghi chú */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#1E231D] mb-1">Trạng thái đặt cọc</label>
                  <select
                    value={initialStatus}
                    onChange={(e) => setInitialStatus(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#DDD8CC] bg-[#FAF9F5] focus:bg-white text-sm"
                  >
                    <option value="DA_COC">Đã nhận cọc 30% (Chốt lịch ngay)</option>
                    <option value="CHO_XAC_NHAN">Chờ khách chuyển cọc (Giữ chỗ 30 phút)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#1E231D] mb-1">Ghi chú đơn chụp</label>
                  <input
                    type="text"
                    value={clientNote}
                    onChange={(e) => setClientNote(e.target.value)}
                    placeholder="VD: Khách chốt qua Zalo, cần chuẩn bị thêm hoa..."
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#DDD8CC] bg-[#FAF9F5] focus:bg-white text-sm"
                  />
                </div>
              </div>

              {/* Tóm tắt chi phí */}
              {totalPrice > 0 && (
                <div className="p-4 rounded-2xl bg-[#FAF9F5] border border-[#DDD8CC] flex flex-wrap items-center justify-between gap-3 text-sm">
                  <div>
                    <span className="text-xs text-[#8C9488] block">Tổng giá trị đơn</span>
                    <span className="font-bold text-[#1E231D]">{formatVND(totalPrice)}</span>
                  </div>
                  <div className="text-right">
                    <span className="text-xs text-[#8C9488] block">Tiền cọc 30%</span>
                    <span className="font-bold text-[#E07A5F]">{formatVND(depositAmount)}</span>
                  </div>
                </div>
              )}

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-5 py-2.5 rounded-full border border-[#DDD8CC] text-[#4F564D] text-xs font-semibold hover:bg-[#FAF9F5] cursor-pointer"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full bg-[#E07A5F] hover:bg-[#C8644A] disabled:opacity-50 text-white text-xs sm:text-sm font-semibold shadow-sm cursor-pointer"
                >
                  <Calendar className="w-4 h-4" />
                  <span>{submitting ? "Đang tạo đơn..." : "Tạo đơn đặt lịch"}</span>
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
}
