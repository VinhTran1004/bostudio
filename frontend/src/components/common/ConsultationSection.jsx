import { useState, useEffect, useId } from "react";
import { Link } from "react-router-dom";
import { Send, CheckCircle2, AlertCircle, Phone, Clock, Sparkles, Check, Info } from "lucide-react";
import axiosClient from "../../api/axiosClient";
import { useAuth } from "../../context/AuthContext";
import {
  normalizeFullName,
  normalizePhone,
  validateFullName,
  validateEmail,
  validateVietnamPhone,
} from "../../utils/validators";

export default function ConsultationSection({
  services: propServices = [],
  initialServiceId = "",
  initialConceptName = "",
  sourcePage = "Trang chủ",
  title = "Đăng Ký Nhận Tư Vấn Miễn Phí",
  subtitle = "Chưa chắc chắn nên chọn gói chụp, concept hay trang phục nào? Để lại thông tin — nhân viên Bơ Studio sẽ liên hệ tư vấn chi tiết cho bạn.",
}) {
  const { user } = useAuth();
  const fieldIdPrefix = useId();
  const [loadedServices, setLoadedServices] = useState([]);
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [selectedServiceId, setSelectedServiceId] = useState(initialServiceId);
  const [conceptName, setConceptName] = useState(initialConceptName);

  useEffect(() => {
    if (initialServiceId) setSelectedServiceId(initialServiceId);
  }, [initialServiceId]);

  useEffect(() => {
    if (initialConceptName) setConceptName(initialConceptName);
  }, [initialConceptName]);

  const [note, setNote] = useState("");
  const [website, setWebsite] = useState(""); // Honeypot ẩn chống bot
  const [submitting, setSubmitting] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});
  const [error, setError] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  const clearFieldError = (field) => {
    setFieldErrors((prev) => (prev[field] ? { ...prev, [field]: "" } : prev));
  };

  // Nếu trang gọi chưa truyền danh sách services (kèm concepts), tự nạp từ API
  useEffect(() => {
    if (propServices.length > 0) return;
    let mounted = true;
    axiosClient
      .get("/api/services")
      .then((res) => {
        if (mounted) setLoadedServices(res.data?.data || []);
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, [propServices.length]);

  useEffect(() => {
    if (user?.role === "CUSTOMER") {
      setFullName(user.fullName || "");
      setPhone(user.phone || "");
      setEmail(user.email || "");
    } else {
      setFullName("");
      setPhone("");
      setEmail("");
      setNote("");
      setConceptName(initialConceptName || "");
    }
    setFieldErrors({});
    setError("");
    setSuccessMsg("");
  }, [user, initialConceptName]);

  const serviceList = propServices.length > 0 ? propServices : loadedServices;
  const selectedService = serviceList.find((s) => s.id === selectedServiceId);
  const conceptOptions = selectedService?.concepts || [];

  const notePlaceholder = conceptName
    ? `VD: Mình quan tâm concept "${conceptName}", muốn hỏi thêm về lịch trống cuối tuần và gợi ý trang phục...`
    : selectedService?.name
    ? `VD: Mình đang xem gói "${selectedService.name}", muốn hỏi thêm về lịch trống, phụ kiện và trang điểm...`
    : "VD: Mình muốn chụp vào cuối tuần này, nhờ nhân viên tư vấn thêm về gói phù hợp, trang phục và lịch trống...";

  const handleServiceChange = (newServiceId) => {
    setSelectedServiceId(newServiceId);
    setConceptName("");
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSuccessMsg("");

    const errors = {};
    const nameErr = validateFullName(fullName);
    if (nameErr) errors.fullName = nameErr;

    const phoneErr = validateVietnamPhone(phone, { required: true });
    if (phoneErr) errors.phone = phoneErr;

    const emailErr = validateEmail(email);
    if (emailErr) errors.email = emailErr;

    if (note.trim().length > 1000) {
      errors.note = "Ghi chú không được vượt quá 1000 ký tự.";
    }

    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) return;

    setSubmitting(true);

    const resolvedServiceName =
      selectedServiceId === "__CUSTOM__"
        ? "Tư vấn ý tưởng riêng"
        : selectedService?.name || "Tư vấn chung";

    try {
      const res = await axiosClient.post("/api/consultations", {
        fullName: normalizeFullName(fullName),
        phone: normalizePhone(phone),
        email: email.trim().toLowerCase(),
        serviceName: resolvedServiceName,
        conceptName,
        note: note.trim(),
        sourcePage,
        website,
      });
      setSuccessMsg(
        res.data?.message || "Bơ Studio đã nhận thông tin! Nhân viên sẽ liên hệ tư vấn cho bạn trong ít phút."
      );
      setNote("");
      setConceptName("");
    } catch (err) {
      setError(err?.response?.data?.error || "Không thể gửi yêu cầu lúc này. Vui lòng thử lại sau.");
    } finally {
      setSubmitting(false);
    }
  };

  const fullNameId = `${fieldIdPrefix}-fullName`;
  const phoneId = `${fieldIdPrefix}-phone`;
  const emailId = `${fieldIdPrefix}-email`;
  const serviceId = `${fieldIdPrefix}-service`;
  const noteId = `${fieldIdPrefix}-note`;

  return (
    <section className="bg-studio-cream-soft border-y border-studio-border py-16 lg:py-24">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="bg-studio-surface rounded-3xl border border-studio-border shadow-[var(--shadow-studio-md)] overflow-hidden grid grid-cols-1 lg:grid-cols-12">
          {/* Cột trái: Thông tin mời tư vấn */}
          <div className="lg:col-span-5 bg-studio-dark text-white p-7 sm:p-9 lg:p-11 flex flex-col justify-between gap-8 relative overflow-hidden">
            <div
              className="pointer-events-none absolute -top-20 -right-20 w-64 h-64 rounded-full bg-studio-primary/20 blur-3xl"
              aria-hidden="true"
            />
            <div className="space-y-4 relative">
              <span className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/10 border border-white/15 text-[11px] font-semibold uppercase tracking-[0.18em] text-studio-cream">
                <Sparkles className="w-3.5 h-3.5 text-studio-cream" aria-hidden="true" />
                <span>Tư Vấn 1:1 · Hoàn Toàn Miễn Phí</span>
              </span>
              <h2
                className="text-2xl sm:text-3xl lg:text-[34px] font-bold text-white leading-snug"
                style={{ fontFamily: "var(--font-serif)" }}
              >
                {title}
              </h2>
              <p className="text-sm text-studio-cream/90 leading-relaxed">{subtitle}</p>
            </div>

            <div className="space-y-3.5 pt-6 border-t border-white/15 text-xs sm:text-sm text-studio-cream/95 relative">
              <div className="flex items-center gap-3.5 p-3 rounded-2xl bg-white/6 border border-white/10">
                <span className="w-10 h-10 rounded-xl bg-studio-cream/15 flex items-center justify-center shrink-0">
                  <Clock className="w-4 h-4 text-studio-cream" aria-hidden="true" />
                </span>
                <div>
                  <span className="block font-semibold text-white">Phản hồi nhanh trong 15 phút</span>
                  <span className="text-xs text-studio-primary-light">Khung giờ hỗ trợ 08:30 – 20:00 mỗi ngày</span>
                </div>
              </div>
              <div className="flex items-center gap-3.5 p-3 rounded-2xl bg-white/6 border border-white/10">
                <span className="w-10 h-10 rounded-xl bg-studio-cream/15 flex items-center justify-center shrink-0">
                  <Phone className="w-4 h-4 text-studio-cream" aria-hidden="true" />
                </span>
                <div>
                  <span className="block font-semibold text-white tabular-nums">Hotline / Zalo: 0901 234 567</span>
                  <span className="text-xs text-studio-primary-light">28 Ngõ Hoa Lư, Hai Bà Trưng, Hà Nội</span>
                </div>
              </div>
            </div>
          </div>

          {/* Cột phải: Biểu mẫu gửi thông tin tư vấn */}
          <div className="lg:col-span-7 p-7 sm:p-9 lg:p-11">
            {user && user.role !== "CUSTOMER" ? (
              <div className="h-full flex flex-col items-center justify-center text-center py-8 space-y-4">
                <div className="w-14 h-14 rounded-2xl bg-studio-cream text-studio-dark flex items-center justify-center">
                  <Info className="w-7 h-7" aria-hidden="true" />
                </div>
                <h3
                  className="text-2xl font-bold text-studio-text"
                  style={{ fontFamily: "var(--font-serif)" }}
                >
                  Biểu Mẫu Dành Riêng Cho Khách Hàng
                </h3>
                <p className="text-sm text-studio-muted max-w-md leading-relaxed">
                  Bạn đang đăng nhập với tài khoản{" "}
                  <strong className="text-studio-text">
                    {user.role === "ADMIN" ? "Quản trị viên" : "Nhiếp ảnh gia"}
                  </strong>
                  . Biểu mẫu đăng ký tư vấn chỉ dành cho khách hàng gửi yêu cầu tới Studio.
                </p>
                <Link
                  to={user.role === "ADMIN" ? "/admin" : "/photographer"}
                  className="min-h-[44px] inline-flex items-center justify-center px-6 py-2.5 rounded-full bg-studio-dark hover:bg-studio-primary-hover text-white text-sm font-semibold transition-colors"
                >
                  {user.role === "ADMIN" ? "Đi tới Bảng Quản Trị" : "Về Cổng Nhiếp Ảnh Gia"}
                </Link>
              </div>
            ) : successMsg ? (
              <div
                role="status"
                aria-live="polite"
                className="h-full flex flex-col items-center justify-center text-center py-8 space-y-4 animate-fade-in"
              >
                <div className="w-14 h-14 rounded-2xl bg-studio-cream text-studio-dark flex items-center justify-center">
                  <CheckCircle2 className="w-8 h-8" aria-hidden="true" />
                </div>
                <h3
                  className="text-2xl font-bold text-studio-text"
                  style={{ fontFamily: "var(--font-serif)" }}
                >
                  Đã Gửi Thông Tin Thành Công!
                </h3>
                <p className="text-sm text-studio-muted max-w-md leading-relaxed">{successMsg}</p>
                <button
                  type="button"
                  onClick={() => setSuccessMsg("")}
                  className="min-h-[44px] px-6 py-2.5 rounded-full border border-studio-dark text-studio-dark hover:bg-studio-dark hover:text-white text-sm font-semibold transition-colors cursor-pointer"
                >
                  Gửi thêm yêu cầu khác
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} noValidate className="space-y-4">
                {/* Honeypot ẩn chống bot */}
                <input
                  type="text"
                  name="website"
                  value={website}
                  onChange={(e) => setWebsite(e.target.value)}
                  tabIndex={-1}
                  autoComplete="off"
                  className="hidden"
                  aria-hidden="true"
                />

                {error && (
                  <div
                    role="alert"
                    className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-800 text-xs sm:text-sm font-medium flex items-center gap-2.5"
                  >
                    <AlertCircle className="w-4 h-4 shrink-0 text-red-700" aria-hidden="true" />
                    <span>{error}</span>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor={fullNameId} className="block text-xs font-semibold text-studio-text mb-1.5">
                      Họ và tên <span className="text-studio-accent-dark">*</span>
                    </label>
                    <input
                      id={fullNameId}
                      type="text"
                      required
                      maxLength={100}
                      autoComplete="name"
                      value={fullName}
                      onChange={(e) => {
                        setFullName(e.target.value);
                        clearFieldError("fullName");
                      }}
                      onBlur={() => setFieldErrors((prev) => ({ ...prev, fullName: validateFullName(fullName) }))}
                      placeholder="VD: Nguyễn Lan Anh"
                      aria-invalid={Boolean(fieldErrors.fullName)}
                      aria-describedby={fieldErrors.fullName ? `${fullNameId}-err` : undefined}
                      className={`w-full min-h-[46px] px-4 py-2.5 rounded-xl border bg-studio-bg focus:bg-studio-surface text-sm text-studio-text placeholder:text-studio-subtle focus:outline-none focus:ring-2 transition-colors ${
                        fieldErrors.fullName
                          ? "border-red-400 focus:border-red-600 focus:ring-red-200"
                          : "border-studio-border focus:border-studio-primary-hover focus:ring-studio-primary/25"
                      }`}
                    />
                    {fieldErrors.fullName && (
                      <p id={`${fullNameId}-err`} className="mt-1.5 text-xs text-red-700 font-medium">
                        {fieldErrors.fullName}
                      </p>
                    )}
                  </div>

                  <div>
                    <label htmlFor={phoneId} className="block text-xs font-semibold text-studio-text mb-1.5">
                      Số điện thoại (Zalo) <span className="text-studio-accent-dark">*</span>
                    </label>
                    <input
                      id={phoneId}
                      type="tel"
                      required
                      maxLength={15}
                      autoComplete="tel"
                      value={phone}
                      onChange={(e) => {
                        setPhone(e.target.value);
                        clearFieldError("phone");
                      }}
                      onBlur={() =>
                        setFieldErrors((prev) => ({
                          ...prev,
                          phone: validateVietnamPhone(phone, { required: true }),
                        }))
                      }
                      placeholder="VD: 0901234567"
                      aria-invalid={Boolean(fieldErrors.phone)}
                      aria-describedby={fieldErrors.phone ? `${phoneId}-err` : undefined}
                      className={`w-full min-h-[46px] px-4 py-2.5 rounded-xl border bg-studio-bg focus:bg-studio-surface text-sm text-studio-text placeholder:text-studio-subtle focus:outline-none focus:ring-2 transition-colors ${
                        fieldErrors.phone
                          ? "border-red-400 focus:border-red-600 focus:ring-red-200"
                          : "border-studio-border focus:border-studio-primary-hover focus:ring-studio-primary/25"
                      }`}
                    />
                    {fieldErrors.phone && (
                      <p id={`${phoneId}-err`} className="mt-1.5 text-xs text-red-700 font-medium">
                        {fieldErrors.phone}
                      </p>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor={emailId} className="block text-xs font-semibold text-studio-text mb-1.5">
                      Email <span className="text-studio-accent-dark">*</span>
                    </label>
                    <input
                      id={emailId}
                      type="email"
                      required
                      maxLength={254}
                      autoComplete="email"
                      value={email}
                      onChange={(e) => {
                        setEmail(e.target.value);
                        clearFieldError("email");
                      }}
                      onBlur={() => setFieldErrors((prev) => ({ ...prev, email: validateEmail(email) }))}
                      placeholder="VD: lananh@gmail.com"
                      aria-invalid={Boolean(fieldErrors.email)}
                      aria-describedby={fieldErrors.email ? `${emailId}-err` : undefined}
                      className={`w-full min-h-[46px] px-4 py-2.5 rounded-xl border bg-studio-bg focus:bg-studio-surface text-sm text-studio-text placeholder:text-studio-subtle focus:outline-none focus:ring-2 transition-colors ${
                        fieldErrors.email
                          ? "border-red-400 focus:border-red-600 focus:ring-red-200"
                          : "border-studio-border focus:border-studio-primary-hover focus:ring-studio-primary/25"
                      }`}
                    />
                    {fieldErrors.email && (
                      <p id={`${emailId}-err`} className="mt-1.5 text-xs text-red-700 font-medium">
                        {fieldErrors.email}
                      </p>
                    )}
                  </div>

                  <div>
                    <label htmlFor={serviceId} className="block text-xs font-semibold text-studio-text mb-1.5">
                      Gói dịch vụ quan tâm
                    </label>
                    <select
                      id={serviceId}
                      value={selectedServiceId}
                      onChange={(e) => handleServiceChange(e.target.value)}
                      className="w-full min-h-[46px] px-4 py-2.5 rounded-xl border border-studio-border bg-studio-bg focus:bg-studio-surface text-sm text-studio-text focus:outline-none focus:border-studio-primary-hover focus:ring-2 focus:ring-studio-primary/25 transition-colors"
                    >
                      <option value="">Chọn gói dịch vụ</option>
                      {serviceList.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name}
                        </option>
                      ))}
                      <option value="__CUSTOM__">Tư vấn ý tưởng riêng</option>
                    </select>
                  </div>
                </div>

                {/* Bung ra danh sách Concept thuộc gói dịch vụ ngay sau khi khách chọn gói */}
                {selectedService && conceptOptions.length > 0 && (
                  <div className="p-4 rounded-2xl bg-studio-cream-soft border border-studio-border space-y-3 animate-fade-in">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-studio-dark">
                        Chọn Concept thuộc gói {selectedService.name} (tùy chọn)
                      </span>
                      {conceptName && (
                        <button
                          type="button"
                          onClick={() => setConceptName("")}
                          className="min-h-[32px] px-2 text-xs font-semibold text-studio-muted hover:text-studio-dark underline underline-offset-2 cursor-pointer"
                        >
                          Bỏ chọn
                        </button>
                      )}
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      {conceptOptions.map((c) => {
                        const isSelected = conceptName === c.name;
                        return (
                          <button
                            key={c.id}
                            type="button"
                            aria-pressed={isSelected}
                            onClick={() => setConceptName(isSelected ? "" : c.name)}
                            className={`min-h-[56px] flex items-center gap-2.5 p-2 rounded-xl border text-left transition-all cursor-pointer ${
                              isSelected
                                ? "bg-studio-dark text-white border-studio-dark shadow-xs"
                                : "bg-studio-surface text-studio-text border-studio-border hover:border-studio-primary hover:bg-studio-bg"
                            }`}
                          >
                            <img
                              src={c.imageUrl}
                              alt={c.name}
                              className="w-10 h-10 rounded-lg object-cover shrink-0"
                              loading="lazy"
                            />
                            <div className="min-w-0 flex-1">
                              <span className="block text-xs font-semibold leading-snug line-clamp-2">
                                {c.name}
                              </span>
                            </div>
                            {isSelected && <Check className="w-4 h-4 shrink-0" aria-hidden="true" />}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                <div>
                  <label htmlFor={noteId} className="block text-xs font-semibold text-studio-text mb-1.5">
                    Ghi chú thêm
                  </label>
                  <textarea
                    id={noteId}
                    rows={3}
                    maxLength={1000}
                    value={note}
                    onChange={(e) => {
                      setNote(e.target.value);
                      clearFieldError("note");
                    }}
                    placeholder={notePlaceholder}
                    aria-invalid={Boolean(fieldErrors.note)}
                    aria-describedby={fieldErrors.note ? `${noteId}-err` : undefined}
                    className={`w-full px-4 py-3 rounded-xl border bg-studio-bg focus:bg-studio-surface text-sm text-studio-text placeholder:text-studio-subtle focus:outline-none focus:ring-2 transition-colors resize-none ${
                      fieldErrors.note
                        ? "border-red-400 focus:border-red-600 focus:ring-red-200"
                        : "border-studio-border focus:border-studio-primary-hover focus:ring-studio-primary/25"
                    }`}
                  />
                  {fieldErrors.note && (
                    <p id={`${noteId}-err`} className="mt-1.5 text-xs text-red-700 font-medium">
                      {fieldErrors.note}
                    </p>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-full bg-studio-accent-dark hover:bg-studio-dark active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed text-white font-semibold text-sm shadow-sm transition-all cursor-pointer"
                >
                  <Send className="w-4 h-4" aria-hidden="true" />
                  <span>{submitting ? "Đang gửi thông tin..." : "Gửi thông tin để nhân viên tư vấn"}</span>
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
