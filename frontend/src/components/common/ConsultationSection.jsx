import { useState, useEffect } from "react";
import { Send, CheckCircle2, AlertCircle, Phone, Clock, Sparkles, Check } from "lucide-react";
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
    if (user) {
      setFullName((prev) => prev || user.fullName || "");
      setPhone((prev) => prev || user.phone || "");
      setEmail((prev) => prev || user.email || "");
    }
  }, [user]);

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

  return (
    <section className="bg-[#FAF9F5] border-t border-b border-[#DDD8CC] py-16 lg:py-20">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="bg-white rounded-3xl border border-[#DDD8CC] overflow-hidden grid grid-cols-1 lg:grid-cols-12">
          {/* Cột trái: Thông tin mời tư vấn */}
          <div className="lg:col-span-5 bg-[#3E5C3B] text-white p-7 sm:p-9 lg:p-10 flex flex-col justify-between gap-8">
            <div className="space-y-4">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.2em] text-[#B8CABA]">
                <Sparkles className="w-3.5 h-3.5" />
                <span>Tư Vấn 1:1 · Hoàn Toàn Miễn Phí</span>
              </span>
              <h2
                className="text-2xl sm:text-3xl lg:text-[34px] font-bold text-white leading-snug"
                style={{ fontFamily: "'Playfair Display', serif" }}
              >
                {title}
              </h2>
              <p className="text-sm text-[#FAF9F5]/85 leading-relaxed">{subtitle}</p>
            </div>

            <div className="space-y-3 pt-6 border-t border-white/15 text-xs sm:text-sm text-[#FAF9F5]/90">
              <div className="flex items-center gap-3">
                <span className="w-9 h-9 rounded-xl bg-white/10 flex items-center justify-center shrink-0">
                  <Clock className="w-4 h-4 text-[#B8CABA]" />
                </span>
                <div>
                  <span className="block font-semibold text-white">Phản hồi nhanh trong 15 phút</span>
                  <span className="text-xs text-[#FAF9F5]/75">Khung giờ hỗ trợ 08:30 – 20:00 mỗi ngày</span>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <span className="w-9 h-9 rounded-xl bg-white/10 flex items-center justify-center shrink-0">
                  <Phone className="w-4 h-4 text-[#B8CABA]" />
                </span>
                <div>
                  <span className="block font-semibold text-white">Hotline / Zalo: 0901 234 567</span>
                  <span className="text-xs text-[#FAF9F5]/75">28 Ngõ Hoa Lư, Hai Bà Trưng, Hà Nội</span>
                </div>
              </div>
            </div>
          </div>

          {/* Cột phải: Biểu mẫu gửi thông tin tư vấn */}
          <div className="lg:col-span-7 p-7 sm:p-9 lg:p-10">
            {successMsg ? (
              <div className="h-full flex flex-col items-center justify-center text-center py-8 space-y-4">
                <div className="w-14 h-14 rounded-2xl bg-[#3E5C3B]/10 text-[#3E5C3B] flex items-center justify-center">
                  <CheckCircle2 className="w-8 h-8" />
                </div>
                <h3
                  className="text-2xl font-bold text-[#1E231D]"
                  style={{ fontFamily: "'Playfair Display', serif" }}
                >
                  Đã Gửi Thông Tin Thành Công!
                </h3>
                <p className="text-sm text-[#4F564D] max-w-md leading-relaxed">{successMsg}</p>
                <button
                  type="button"
                  onClick={() => setSuccessMsg("")}
                  className="px-5 py-2.5 rounded-full border border-[#3E5C3B] text-[#3E5C3B] hover:bg-[#3E5C3B] hover:text-white text-xs font-semibold transition-colors cursor-pointer"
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
                  <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-medium flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{error}</span>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-[#1E231D] mb-1.5">
                      Họ và tên *
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={100}
                      value={fullName}
                      onChange={(e) => {
                        setFullName(e.target.value);
                        clearFieldError("fullName");
                      }}
                      onBlur={() => setFieldErrors((prev) => ({ ...prev, fullName: validateFullName(fullName) }))}
                      placeholder="VD: Nguyễn Lan Anh"
                      className={`w-full px-4 py-3 rounded-xl border bg-[#FAF9F5] focus:bg-white text-sm focus:outline-none transition-colors ${
                        fieldErrors.fullName ? "border-red-400 focus:border-red-500" : "border-[#DDD8CC] focus:border-[#8B9E7B]"
                      }`}
                    />
                    {fieldErrors.fullName && (
                      <p className="mt-1 text-[11px] text-red-600">{fieldErrors.fullName}</p>
                    )}
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#1E231D] mb-1.5">
                      Số điện thoại (Zalo) *
                    </label>
                    <input
                      type="tel"
                      required
                      maxLength={15}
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
                      className={`w-full px-4 py-3 rounded-xl border bg-[#FAF9F5] focus:bg-white text-sm focus:outline-none transition-colors ${
                        fieldErrors.phone ? "border-red-400 focus:border-red-500" : "border-[#DDD8CC] focus:border-[#8B9E7B]"
                      }`}
                    />
                    {fieldErrors.phone && (
                      <p className="mt-1 text-[11px] text-red-600">{fieldErrors.phone}</p>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-[#1E231D] mb-1.5">
                      Email *
                    </label>
                    <input
                      type="email"
                      required
                      maxLength={254}
                      value={email}
                      onChange={(e) => {
                        setEmail(e.target.value);
                        clearFieldError("email");
                      }}
                      onBlur={() => setFieldErrors((prev) => ({ ...prev, email: validateEmail(email) }))}
                      placeholder="VD: lananh@gmail.com"
                      className={`w-full px-4 py-3 rounded-xl border bg-[#FAF9F5] focus:bg-white text-sm focus:outline-none transition-colors ${
                        fieldErrors.email ? "border-red-400 focus:border-red-500" : "border-[#DDD8CC] focus:border-[#8B9E7B]"
                      }`}
                    />
                    {fieldErrors.email && (
                      <p className="mt-1 text-[11px] text-red-600">{fieldErrors.email}</p>
                    )}
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#1E231D] mb-1.5">
                      Gói dịch vụ quan tâm
                    </label>
                    <select
                      value={selectedServiceId}
                      onChange={(e) => handleServiceChange(e.target.value)}
                      className="w-full px-4 py-3 rounded-xl border border-[#DDD8CC] bg-[#FAF9F5] focus:bg-white text-sm focus:outline-none focus:border-[#8B9E7B] transition-colors"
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
                  <div className="p-4 rounded-2xl bg-[#FAF9F5] border border-[#DDD8CC] space-y-2.5 animate-fade-in">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-[#3E5C3B]">
                        Chọn Concept thuộc gói {selectedService.name} (tùy chọn)
                      </span>
                      {conceptName && (
                        <button
                          type="button"
                          onClick={() => setConceptName("")}
                          className="text-[11px] font-semibold text-[#8C9488] hover:text-[#1E231D] cursor-pointer"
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
                            onClick={() => setConceptName(isSelected ? "" : c.name)}
                            className={`flex items-center gap-2.5 p-2 rounded-xl border text-left transition-all cursor-pointer ${
                              isSelected
                                ? "bg-[#3E5C3B] text-white border-[#3E5C3B] shadow-sm"
                                : "bg-white text-[#1E231D] border-[#DDD8CC] hover:border-[#8B9E7B]"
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
                            {isSelected && <Check className="w-4 h-4 shrink-0" />}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                <div>
                  <label className="block text-xs font-semibold text-[#1E231D] mb-1.5">
                    Ghi chú thêm
                  </label>
                  <textarea
                    rows={3}
                    maxLength={1000}
                    value={note}
                    onChange={(e) => {
                      setNote(e.target.value);
                      clearFieldError("note");
                    }}
                    placeholder={notePlaceholder}
                    className={`w-full px-4 py-3 rounded-xl border bg-[#FAF9F5] focus:bg-white text-sm focus:outline-none transition-colors resize-none ${
                      fieldErrors.note ? "border-red-400 focus:border-red-500" : "border-[#DDD8CC] focus:border-[#8B9E7B]"
                    }`}
                  />
                  {fieldErrors.note && (
                    <p className="mt-1 text-[11px] text-red-600">{fieldErrors.note}</p>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-full bg-[#E07A5F] hover:bg-[#C8644A] active:scale-[0.98] disabled:opacity-50 text-white font-semibold text-sm shadow-sm transition-all cursor-pointer"
                >
                  <Send className="w-4 h-4" />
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
