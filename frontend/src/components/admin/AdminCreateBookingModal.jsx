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
  Sparkles,
  FileText,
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

const INPUT_CLASS =
  "w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-[#D9DFC8] bg-white text-sm text-[#1C261B] placeholder:text-[#51614F]/65 transition-colors focus:outline-none focus:border-[#789575] focus:ring-2 focus:ring-[#789575]/30 disabled:bg-[#F4F6EC] disabled:opacity-65";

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

  // Đóng modal bằng phím Escape
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === "Escape" && !submitting) onClose?.();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose, submitting]);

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
      className="fixed inset-0 z-[100] bg-[#1C261B]/60 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="create-booking-modal-title"
      onClick={() => !submitting && onClose?.()}
    >
      <div
        className="bg-white rounded-3xl max-w-2xl w-full max-h-[92vh] overflow-hidden border border-[#D9DFC8] shadow-2xl flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-[#D9DFC8] bg-[#F4F6EC] flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3">
            <span className="w-11 h-11 rounded-2xl bg-[#E5E8CE] border border-[#789575]/35 text-[#263825] flex items-center justify-center shrink-0">
              <Calendar className="w-5 h-5" aria-hidden="true" />
            </span>
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#51614F]">
                Tư Vấn / Tại Quầy
              </p>
              <h2
                id="create-booking-modal-title"
                className="text-xl sm:text-2xl font-bold text-[#1C261B]"
                style={{ fontFamily: "'Playfair Display', serif" }}
              >
                Tạo Đơn Đặt Lịch Hộ Khách
              </h2>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            aria-label="Đóng hộp thoại tạo đơn"
            className="min-w-[44px] min-h-[44px] rounded-xl hover:bg-[#E5E8CE] text-[#263825] flex items-center justify-center transition-colors cursor-pointer disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#789575]"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 sm:p-6 overflow-y-auto flex-1 bg-white">
          {createdResult ? (
            <div className="py-6 text-center space-y-5">
              <div className="w-16 h-16 rounded-2xl bg-[#E5E8CE] border border-[#789575]/40 text-[#263825] flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-8 h-8" aria-hidden="true" />
              </div>
              <div className="space-y-1.5">
                <h3
                  className="text-2xl font-bold text-[#1C261B] tabular-nums"
                  style={{ fontFamily: "'Playfair Display', serif" }}
                >
                  Đã Tạo Đơn #{createdResult.shortCode} Thành Công!
                </h3>
                <p className="text-sm text-[#51614F]">
                  Đơn đặt lịch &amp; Album duyệt ảnh đã được đưa vào lịch biểu vận hành của Studio.
                </p>
              </div>

              {createdResult.createdNewAccount && createdResult.tempPassword && (
                <div className="p-4 rounded-2xl bg-[#F4F6EC] border border-[#789575] text-left space-y-2 max-w-md mx-auto">
                  <p className="text-xs font-bold text-[#263825] uppercase tracking-wider">
                    Tài khoản Cổng Duyệt Ảnh vừa cấp cho khách
                  </p>
                  <p className="text-sm text-[#1C261B]">
                    Email: <strong className="font-semibold">{createdResult.customerEmail}</strong>
                  </p>
                  <p className="text-sm text-[#1C261B]">
                    Mật khẩu tạm:{" "}
                    <strong className="font-mono font-bold text-[#B85A3F]">{createdResult.tempPassword}</strong>
                  </p>
                  <button
                    type="button"
                    onClick={handleCopyAccount}
                    className="mt-2 min-h-[44px] inline-flex items-center gap-2 px-4 rounded-xl bg-white border border-[#D9DFC8] hover:border-[#789575] hover:bg-[#E5E8CE]/40 text-xs font-semibold text-[#263825] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#789575]"
                  >
                    {copied ? (
                      <Check className="w-4 h-4 text-emerald-700" aria-hidden="true" />
                    ) : (
                      <Copy className="w-4 h-4" aria-hidden="true" />
                    )}
                    <span>{copied ? "Đã sao chép gửi Zalo" : "Sao chép gửi Zalo cho khách"}</span>
                  </button>
                </div>
              )}

              <button
                type="button"
                onClick={onClose}
                className="min-h-[44px] px-7 rounded-xl bg-[#263825] hover:bg-[#5F7B5C] text-white text-sm font-semibold transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#789575] focus-visible:ring-offset-2"
              >
                Đóng &amp; Xem lịch biểu
              </button>
            </div>
          ) : (
            <form id="admin-create-booking-form" onSubmit={handleSubmit} className="space-y-5">
              {error && (
                <div
                  role="alert"
                  className="p-3.5 rounded-2xl bg-red-50 border border-red-200 text-red-800 text-xs font-medium flex items-start gap-2.5"
                >
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{error}</span>
                </div>
              )}

              {/* Phần 1: Thông tin khách hàng */}
              <section className="rounded-2xl border border-[#D9DFC8] bg-[#F7F8F3]/75 p-4 space-y-3.5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <span className="w-6 h-6 rounded-full bg-[#E5E8CE] text-[#263825] text-xs font-bold flex items-center justify-center">
                      1
                    </span>
                    <h3 className="text-sm font-bold text-[#1C261B]">Thông tin khách hàng</h3>
                  </div>

                  {/* Chuyển chế độ khách hàng */}
                  <div
                    role="tablist"
                    aria-label="Loại khách hàng"
                    className="inline-flex p-1 rounded-xl bg-white border border-[#D9DFC8]"
                  >
                    <button
                      type="button"
                      role="tab"
                      aria-selected={customerMode === "new"}
                      onClick={() => setCustomerMode("new")}
                      className={`min-h-[44px] inline-flex items-center gap-1.5 px-3.5 rounded-lg text-xs font-semibold transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#789575] ${
                        customerMode === "new"
                          ? "bg-[#E5E8CE] text-[#263825] border border-[#789575]/45"
                          : "text-[#51614F] hover:text-[#1C261B] border border-transparent"
                      }`}
                    >
                      <UserPlus className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Khách mới</span>
                    </button>
                    <button
                      type="button"
                      role="tab"
                      aria-selected={customerMode === "existing"}
                      onClick={() => setCustomerMode("existing")}
                      className={`min-h-[44px] inline-flex items-center gap-1.5 px-3.5 rounded-lg text-xs font-semibold transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#789575] ${
                        customerMode === "existing"
                          ? "bg-[#E5E8CE] text-[#263825] border border-[#789575]/45"
                          : "text-[#51614F] hover:text-[#1C261B] border border-transparent"
                      }`}
                    >
                      <Users className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Đã có tài khoản</span>
                    </button>
                  </div>
                </div>

                {customerMode === "new" ? (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label htmlFor="create-customer-name" className="block text-xs font-semibold text-[#1C261B] mb-1.5">
                        Họ và tên <span className="text-red-600">*</span>
                      </label>
                      <input
                        id="create-customer-name"
                        type="text"
                        required
                        value={customerName}
                        onChange={(e) => setCustomerName(e.target.value)}
                        placeholder="Nguyễn Lan Anh"
                        className={INPUT_CLASS}
                      />
                    </div>
                    <div>
                      <label htmlFor="create-customer-phone" className="block text-xs font-semibold text-[#1C261B] mb-1.5">
                        Số điện thoại <span className="text-red-600">*</span>
                      </label>
                      <input
                        id="create-customer-phone"
                        type="tel"
                        required
                        value={customerPhone}
                        onChange={(e) => setCustomerPhone(e.target.value)}
                        placeholder="0901234567"
                        className={INPUT_CLASS}
                      />
                    </div>
                    <div>
                      <label htmlFor="create-customer-email" className="block text-xs font-semibold text-[#1C261B] mb-1.5">
                        Email <span className="text-red-600">*</span>
                      </label>
                      <input
                        id="create-customer-email"
                        type="email"
                        required
                        value={customerEmail}
                        onChange={(e) => setCustomerEmail(e.target.value)}
                        placeholder="khach@gmail.com"
                        className={INPUT_CLASS}
                      />
                    </div>
                  </div>
                ) : (
                  <div>
                    <label htmlFor="create-customer-select" className="block text-xs font-semibold text-[#1C261B] mb-1.5">
                      Chọn tài khoản khách hàng <span className="text-red-600">*</span>
                    </label>
                    <select
                      id="create-customer-select"
                      required
                      value={customerId}
                      onChange={(e) => setCustomerId(e.target.value)}
                      className={INPUT_CLASS}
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
              </section>

              {/* Phần 2: Gói chụp & Lịch trình */}
              <section className="rounded-2xl border border-[#D9DFC8] bg-[#F7F8F3]/75 p-4 space-y-3.5">
                <div className="flex items-center gap-2">
                  <span className="w-6 h-6 rounded-full bg-[#E5E8CE] text-[#263825] text-xs font-bold flex items-center justify-center">
                    2
                  </span>
                  <h3 className="text-sm font-bold text-[#1C261B] flex items-center gap-1.5">
                    <Sparkles className="w-4 h-4 text-[#789575]" aria-hidden="true" />
                    <span>Gói chụp &amp; Lịch trình</span>
                  </h3>
                </div>

                {/* Gói & Concept */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="create-service" className="block text-xs font-semibold text-[#1C261B] mb-1.5">
                      Gói dịch vụ <span className="text-red-600">*</span>
                    </label>
                    <select
                      id="create-service"
                      required
                      value={serviceId}
                      onChange={(e) => {
                        setServiceId(e.target.value);
                        setConceptId("");
                      }}
                      className={INPUT_CLASS}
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
                    <label htmlFor="create-concept" className="block text-xs font-semibold text-[#1C261B] mb-1.5">
                      Concept
                    </label>
                    <select
                      id="create-concept"
                      value={conceptId}
                      onChange={(e) => setConceptId(e.target.value)}
                      disabled={!serviceId}
                      className={INPUT_CLASS}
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
                    <label htmlFor="create-booking-date" className="block text-xs font-semibold text-[#1C261B] mb-1.5">
                      Ngày chụp <span className="text-red-600">*</span>
                    </label>
                    <input
                      id="create-booking-date"
                      type="date"
                      required
                      min={todayStr}
                      value={bookingDate}
                      onChange={(e) => setBookingDate(e.target.value)}
                      className={INPUT_CLASS}
                    />
                  </div>
                  <div>
                    <label htmlFor="create-photographer" className="block text-xs font-semibold text-[#1C261B] mb-1.5">
                      Nhiếp ảnh gia
                    </label>
                    <select
                      id="create-photographer"
                      value={photographerId}
                      onChange={(e) => setPhotographerId(e.target.value)}
                      className={INPUT_CLASS}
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
                  <span className="block text-xs font-semibold text-[#1C261B] mb-2">
                    Khung giờ chụp <span className="text-red-600">*</span>{" "}
                    <span className="font-normal text-[#51614F]">(tự động khóa slot trùng / kín 3 phòng)</span>
                  </span>
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-2" role="group" aria-label="Chọn khung giờ chụp">
                    {TIME_SLOTS.map((slot) => {
                      const isBlocked = bookedSlots.includes(slot);
                      const isSelected = timeSlot === slot;
                      return (
                        <button
                          key={slot}
                          type="button"
                          disabled={isBlocked}
                          aria-pressed={isSelected}
                          onClick={() => setTimeSlot(slot)}
                          className={`min-h-[44px] px-2 rounded-xl border text-xs font-semibold transition-all flex items-center justify-center gap-1 tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#789575] ${
                            isBlocked
                              ? "bg-neutral-100 text-neutral-400 border-neutral-200 cursor-not-allowed line-through"
                              : isSelected
                              ? "bg-[#263825] text-white border-[#263825] shadow-xs cursor-pointer"
                              : "bg-white text-[#1C261B] border-[#D9DFC8] hover:border-[#789575] hover:bg-[#E5E8CE]/45 cursor-pointer"
                          }`}
                        >
                          {isBlocked ? (
                            <Lock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          ) : (
                            <Clock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          )}
                          <span>{slot}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </section>

              {/* Phần 3: Trạng thái cọc & Ghi chú */}
              <section className="rounded-2xl border border-[#D9DFC8] bg-[#F7F8F3]/75 p-4 space-y-3.5">
                <div className="flex items-center gap-2">
                  <span className="w-6 h-6 rounded-full bg-[#E5E8CE] text-[#263825] text-xs font-bold flex items-center justify-center">
                    3
                  </span>
                  <h3 className="text-sm font-bold text-[#1C261B] flex items-center gap-1.5">
                    <FileText className="w-4 h-4 text-[#789575]" aria-hidden="true" />
                    <span>Trạng thái cọc &amp; Ghi chú</span>
                  </h3>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="create-initial-status" className="block text-xs font-semibold text-[#1C261B] mb-1.5">
                      Trạng thái đặt cọc
                    </label>
                    <select
                      id="create-initial-status"
                      value={initialStatus}
                      onChange={(e) => setInitialStatus(e.target.value)}
                      className={INPUT_CLASS}
                    >
                      <option value="DA_COC">Đã nhận cọc 30% (Chốt lịch ngay)</option>
                      <option value="CHO_XAC_NHAN">Chờ khách chuyển cọc (Giữ chỗ 30 phút)</option>
                    </select>
                  </div>
                  <div>
                    <label htmlFor="create-client-note" className="block text-xs font-semibold text-[#1C261B] mb-1.5">
                      Ghi chú đơn chụp
                    </label>
                    <input
                      id="create-client-note"
                      type="text"
                      value={clientNote}
                      onChange={(e) => setClientNote(e.target.value)}
                      placeholder="VD: Khách chốt qua Zalo, cần chuẩn bị thêm hoa..."
                      className={INPUT_CLASS}
                    />
                  </div>
                </div>
              </section>

              {/* Tóm tắt chi phí */}
              {totalPrice > 0 && (
                <div className="p-4 rounded-2xl bg-[#E5E8CE]/60 border border-[#789575]/45 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <span className="text-xs font-medium text-[#51614F] block">Tổng giá trị đơn</span>
                    <span className="text-lg font-bold text-[#1C261B] tabular-nums">{formatVND(totalPrice)}</span>
                  </div>
                  <div className="text-right">
                    <span className="text-xs font-medium text-[#51614F] block">Tiền cọc 30%</span>
                    <span className="text-lg font-bold text-[#263825] tabular-nums">{formatVND(depositAmount)}</span>
                  </div>
                </div>
              )}
            </form>
          )}
        </div>

        {/* Sticky Footer khi đang ở form */}
        {!createdResult && (
          <div className="px-6 py-4 border-t border-[#D9DFC8] bg-[#F4F6EC] flex flex-wrap items-center justify-end gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="min-h-[44px] px-5 rounded-xl border border-[#D9DFC8] bg-white text-[#263825] text-xs font-semibold hover:bg-[#E5E8CE]/60 transition-colors cursor-pointer disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#789575]"
            >
              Hủy
            </button>
            <button
              type="submit"
              form="admin-create-booking-form"
              disabled={submitting}
              className="min-h-[44px] inline-flex items-center gap-2 px-6 rounded-xl bg-[#263825] hover:bg-[#5F7B5C] disabled:opacity-50 text-white text-xs sm:text-sm font-semibold shadow-xs transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#789575] focus-visible:ring-offset-2"
            >
              <Calendar className="w-4 h-4" aria-hidden="true" />
              <span>{submitting ? "Đang tạo đơn..." : "Tạo đơn đặt lịch"}</span>
            </button>
          </div>
        )}
      </div>
    </div>,
    document.body
  );
}
