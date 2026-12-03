import { useState, useEffect, useCallback } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { Camera, AlertCircle, Calendar, Sparkles, ShieldCheck, Eye, EyeOff } from "lucide-react";
import axiosClient from "../../api/axiosClient";
import { useAuth } from "../../context/AuthContext";
import GoogleAuthButton from "../../components/auth/GoogleAuthButton";
import CaptchaBox from "../../components/auth/CaptchaBox";
import { getSafeInternalRedirect, getPostAuthDestination } from "../../utils/authRedirect";
import {
  normalizeFullName,
  normalizePhone,
  validateFullName,
  validateEmail,
  validateVietnamPhone,
  validateStrongPassword,
} from "../../utils/validators";

export default function RegisterPage() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const safeRedirect = getSafeInternalRedirect(searchParams.get("redirect"));

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [captchaId, setCaptchaId] = useState("");
  const [captchaAnswer, setCaptchaAnswer] = useState("");
  const [captchaRefreshKey, setCaptchaRefreshKey] = useState(0);
  const [fieldErrors, setFieldErrors] = useState({});
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleCaptchaChange = useCallback(({ captchaId: nextId, captchaAnswer: nextAns }) => {
    setCaptchaId(nextId);
    setCaptchaAnswer(nextAns);
    setFieldErrors((prev) => (prev.captcha ? { ...prev, captcha: "" } : prev));
  }, []);

  const clearFieldError = (field) => {
    setFieldErrors((prev) => (prev[field] ? { ...prev, [field]: "" } : prev));
  };

  const validateRegisterForm = () => {
    const errors = {};
    const nameErr = validateFullName(fullName);
    if (nameErr) errors.fullName = nameErr;

    const emailErr = validateEmail(email);
    if (emailErr) errors.email = emailErr;

    const phoneErr = validateVietnamPhone(phone, { required: false });
    if (phoneErr) errors.phone = phoneErr;

    const passErr = validateStrongPassword(password);
    if (passErr) errors.password = passErr;

    if (!confirmPassword) {
      errors.confirmPassword = "Vui lòng nhập lại mật khẩu xác nhận.";
    } else if (password !== confirmPassword) {
      errors.confirmPassword = "Mật khẩu xác nhận không khớp.";
    }

    if (!captchaAnswer.trim()) {
      errors.captcha = "Vui lòng nhập mã xác nhận.";
    }

    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  useEffect(() => {
    if (user) {
      navigate(getPostAuthDestination(user, safeRedirect), { replace: true });
    }
  }, [user, safeRedirect, navigate]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    if (!validateRegisterForm()) {
      return;
    }
    setLoading(true);
    try {
      const res = await axiosClient.post("/api/auth/register", {
        fullName: normalizeFullName(fullName),
        email: email.trim().toLowerCase(),
        phone: normalizePhone(phone),
        password,
        confirmPassword,
        captchaId,
        captchaAnswer,
      });
      if (res.data?.success && res.data.token) {
        login(res.data.token, res.data.user);
        navigate(getPostAuthDestination(res.data.user, safeRedirect), { replace: true });
      }
    } catch (err) {
      setCaptchaRefreshKey((k) => k + 1);
      setError(err?.response?.data?.error || "Đăng ký thất bại.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[calc(100vh-80px)] bg-[#F4F1EA] flex items-center py-12 lg:py-16">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 w-full">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-stretch">
          {/* Cột trái: Ảnh chân dung Editorial */}
          <div className="hidden lg:flex lg:col-span-6 relative rounded-2xl overflow-hidden border border-[#DDD8CC] bg-[#3E5C3B] min-h-[600px]">
            <img
              src="https://images.unsplash.com/photo-1519741497674-611481863552?auto=format&fit=crop&w=900&q=85"
              alt="Khoảnh khắc nghệ thuật tại Bơ Studio"
              className="absolute inset-0 w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#1E231D]/90 via-[#1E231D]/35 to-transparent" />

            <div className="relative z-10 p-10 flex flex-col justify-between text-white w-full">
              <div className="inline-flex items-center gap-2.5 self-start px-3.5 py-2 rounded-full bg-white/15 backdrop-blur-sm border border-white/20">
                <Camera className="w-4 h-4" />
                <span className="text-xs font-semibold tracking-wider uppercase">Bơ Studio · Hà Nội</span>
              </div>

              <div className="space-y-5">
                <h2
                  className="text-3xl font-bold leading-snug text-white"
                  style={{ fontFamily: "'Playfair Display', serif" }}
                >
                  Tạo Tài Khoản Để Bắt Đầu Hành Trình Lưu Giữ Thanh Xuân
                </h2>
                <div className="space-y-2.5 text-xs text-[#FAF9F5]/90">
                  <div className="flex items-center gap-2.5">
                    <Calendar className="w-4 h-4 text-[#E07A5F] shrink-0" />
                    <span>Đặt lịch chụp trực tuyến và giữ ca riêng tư chỉ với 30% tiền cọc</span>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <Sparkles className="w-4 h-4 text-[#E07A5F] shrink-0" />
                    <span>Ghi chú yêu cầu chỉnh sửa chi tiết cho từng bức ảnh</span>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <ShieldCheck className="w-4 h-4 text-[#E07A5F] shrink-0" />
                    <span>Tải trọn bộ tệp nén ảnh gốc độ nét cao sau khi nghiệm thu hài lòng</span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Cột phải: Form Đăng ký */}
          <div className="lg:col-span-6 bg-white rounded-2xl p-8 sm:p-10 lg:p-12 border border-[#DDD8CC] flex flex-col justify-center">
            <div className="max-w-md w-full mx-auto space-y-5">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#3E5C3B] mb-2">
                  Thành Viên Mới
                </p>
                <h1
                  className="text-3xl sm:text-4xl font-bold text-[#1E231D]"
                  style={{ fontFamily: "'Playfair Display', serif" }}
                >
                  Tạo Tài Khoản
                </h1>
                <p className="text-sm text-[#4F564D] mt-1.5">
                  Đăng ký miễn phí để đặt lịch và sử dụng Cổng duyệt ảnh Bơ Studio.
                </p>
              </div>

              {error && (
                <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-medium flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              <form onSubmit={handleSubmit} noValidate className="space-y-3.5">
                <div>
                  <label className="block text-xs font-semibold text-[#1E231D] mb-1">Họ và tên *</label>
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
                    className={`w-full px-4 py-2.5 rounded-xl border bg-[#FAF9F5] focus:bg-white text-sm focus:outline-none transition-colors ${
                      fieldErrors.fullName ? "border-red-400 focus:border-red-500" : "border-[#DDD8CC] focus:border-[#8B9E7B]"
                    }`}
                  />
                  {fieldErrors.fullName && (
                    <p className="mt-1 text-[11px] text-red-600">{fieldErrors.fullName}</p>
                  )}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="block text-xs font-semibold text-[#1E231D] mb-1">Email *</label>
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
                      placeholder="VD: email@gmail.com"
                      className={`w-full px-4 py-2.5 rounded-xl border bg-[#FAF9F5] focus:bg-white text-sm focus:outline-none transition-colors ${
                        fieldErrors.email ? "border-red-400 focus:border-red-500" : "border-[#DDD8CC] focus:border-[#8B9E7B]"
                      }`}
                    />
                    {fieldErrors.email && (
                      <p className="mt-1 text-[11px] text-red-600">{fieldErrors.email}</p>
                    )}
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#1E231D] mb-1">Số điện thoại</label>
                    <input
                      type="tel"
                      maxLength={15}
                      value={phone}
                      onChange={(e) => {
                        setPhone(e.target.value);
                        clearFieldError("phone");
                      }}
                      onBlur={() =>
                        setFieldErrors((prev) => ({
                          ...prev,
                          phone: validateVietnamPhone(phone, { required: false }),
                        }))
                      }
                      placeholder="VD: 0987654321"
                      className={`w-full px-4 py-2.5 rounded-xl border bg-[#FAF9F5] focus:bg-white text-sm focus:outline-none transition-colors ${
                        fieldErrors.phone ? "border-red-400 focus:border-red-500" : "border-[#DDD8CC] focus:border-[#8B9E7B]"
                      }`}
                    />
                    {fieldErrors.phone && (
                      <p className="mt-1 text-[11px] text-red-600">{fieldErrors.phone}</p>
                    )}
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="block text-xs font-semibold text-[#1E231D] mb-1">Mật khẩu *</label>
                    <div className="relative">
                      <input
                        type={showPassword ? "text" : "password"}
                        required
                        maxLength={128}
                        value={password}
                        onChange={(e) => {
                          setPassword(e.target.value);
                          clearFieldError("password");
                        }}
                        onBlur={() =>
                          setFieldErrors((prev) => ({ ...prev, password: validateStrongPassword(password) }))
                        }
                        placeholder="Ít nhất 8 ký tự (gồm chữ và số)"
                        className={`w-full pl-4 pr-10 py-2.5 rounded-xl border bg-[#FAF9F5] focus:bg-white text-sm focus:outline-none transition-colors ${
                          fieldErrors.password ? "border-red-400 focus:border-red-500" : "border-[#DDD8CC] focus:border-[#8B9E7B]"
                        }`}
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        aria-label={showPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
                        className="absolute inset-y-0 right-0 px-3 flex items-center text-[#8C9488] hover:text-[#3E5C3B] cursor-pointer transition-colors"
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                    {fieldErrors.password && (
                      <p className="mt-1 text-[11px] text-red-600">{fieldErrors.password}</p>
                    )}
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#1E231D] mb-1">Xác nhận mật khẩu *</label>
                    <div className="relative">
                      <input
                        type={showConfirmPassword ? "text" : "password"}
                        required
                        maxLength={128}
                        value={confirmPassword}
                        onChange={(e) => {
                          setConfirmPassword(e.target.value);
                          clearFieldError("confirmPassword");
                        }}
                        onBlur={() =>
                          setFieldErrors((prev) => ({
                            ...prev,
                            confirmPassword: !confirmPassword
                              ? "Vui lòng nhập lại mật khẩu xác nhận."
                              : password !== confirmPassword
                              ? "Mật khẩu xác nhận không khớp."
                              : "",
                          }))
                        }
                        placeholder="Nhập lại mật khẩu"
                        className={`w-full pl-4 pr-10 py-2.5 rounded-xl border bg-[#FAF9F5] focus:bg-white text-sm focus:outline-none transition-colors ${
                          fieldErrors.confirmPassword
                            ? "border-red-400 focus:border-red-500"
                            : "border-[#DDD8CC] focus:border-[#8B9E7B]"
                        }`}
                      />
                      <button
                        type="button"
                        onClick={() => setShowConfirmPassword((prev) => !prev)}
                        aria-label={showConfirmPassword ? "Ẩn mật khẩu xác nhận" : "Hiện mật khẩu xác nhận"}
                        className="absolute inset-y-0 right-0 px-3 flex items-center text-[#8C9488] hover:text-[#3E5C3B] cursor-pointer transition-colors"
                      >
                        {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                    {fieldErrors.confirmPassword && (
                      <p className="mt-1 text-[11px] text-red-600">{fieldErrors.confirmPassword}</p>
                    )}
                  </div>
                </div>
                <div>
                  <CaptchaBox
                    value={captchaAnswer}
                    onChange={handleCaptchaChange}
                    refreshSignal={captchaRefreshKey}
                    label="Mã xác nhận chống tạo tài khoản tự động *"
                  />
                  {fieldErrors.captcha && (
                    <p className="mt-1 text-[11px] text-red-600">{fieldErrors.captcha}</p>
                  )}
                </div>
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-3.5 rounded-full bg-[#3E5C3B] hover:bg-[#2F462D] active:scale-[0.98] disabled:opacity-50 text-white font-semibold text-sm shadow-sm transition-all cursor-pointer mt-1"
                >
                  {loading ? "Đang tạo tài khoản..." : "Đăng ký tài khoản"}
                </button>
              </form>

              <GoogleAuthButton redirectTo={safeRedirect || "/tai-khoan?tab=bookings"} text="signup_with" onError={setError} />

              <p className="text-center text-xs text-[#4F564D] pt-1">
                Đã có tài khoản?{" "}
                <Link
                  to={safeRedirect ? `/dang-nhap?redirect=${encodeURIComponent(safeRedirect)}` : "/dang-nhap"}
                  className="text-[#E07A5F] font-bold hover:underline"
                >
                  Đăng nhập
                </Link>
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
