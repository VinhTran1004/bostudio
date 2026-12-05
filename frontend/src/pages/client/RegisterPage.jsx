import { useState, useEffect, useCallback } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import {
  Camera,
  AlertCircle,
  Calendar,
  Sparkles,
  ShieldCheck,
  Eye,
  EyeOff,
  Loader2,
} from "lucide-react";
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
    <div className="min-h-[calc(100vh-80px)] bg-gradient-to-b from-studio-cream/60 via-studio-bg to-studio-bg flex items-center py-10 sm:py-14">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 w-full">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-stretch">
          {/* Cột trái: Ảnh chân dung Editorial */}
          <div className="hidden lg:flex lg:col-span-6 relative rounded-3xl overflow-hidden border border-studio-border bg-studio-dark min-h-[620px] shadow-sm">
            <img
              src="https://images.unsplash.com/photo-1519741497674-611481863552?auto=format&fit=crop&w=900&q=85"
              alt="Khoảnh khắc nghệ thuật tại Bơ Studio"
              className="absolute inset-0 w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-studio-text/95 via-studio-text/45 to-studio-dark/15" />

            <div className="relative z-10 p-10 flex flex-col justify-between text-white w-full">
              <div className="inline-flex items-center gap-2.5 self-start px-4 py-2 rounded-full bg-studio-text/50 backdrop-blur-md border border-studio-cream/30">
                <Camera className="w-4 h-4 text-studio-cream" aria-hidden="true" />
                <span className="text-xs font-semibold tracking-[0.16em] uppercase text-studio-cream">
                  Bơ Studio · Hà Nội
                </span>
              </div>

              <div className="space-y-5">
                <h2 className="font-serif text-3xl xl:text-[2.1rem] font-bold leading-snug text-white">
                  Tạo Tài Khoản Để Bắt Đầu Hành Trình Lưu Giữ Thanh Xuân
                </h2>
                <ul className="space-y-3 text-xs text-studio-cream/95">
                  <li className="flex items-center gap-3">
                    <span className="w-7 h-7 rounded-full bg-studio-surface/15 border border-studio-cream/25 flex items-center justify-center shrink-0">
                      <Calendar className="w-3.5 h-3.5 text-studio-cream" aria-hidden="true" />
                    </span>
                    <span>Đặt lịch chụp trực tuyến và giữ ca riêng tư chỉ với 30% tiền cọc</span>
                  </li>
                  <li className="flex items-center gap-3">
                    <span className="w-7 h-7 rounded-full bg-studio-surface/15 border border-studio-cream/25 flex items-center justify-center shrink-0">
                      <Sparkles className="w-3.5 h-3.5 text-studio-cream" aria-hidden="true" />
                    </span>
                    <span>Ghi chú yêu cầu chỉnh sửa chi tiết cho từng bức ảnh</span>
                  </li>
                  <li className="flex items-center gap-3">
                    <span className="w-7 h-7 rounded-full bg-studio-surface/15 border border-studio-cream/25 flex items-center justify-center shrink-0">
                      <ShieldCheck className="w-3.5 h-3.5 text-studio-cream" aria-hidden="true" />
                    </span>
                    <span>Tải trọn bộ tệp nén ảnh gốc độ nét cao sau khi nghiệm thu hài lòng</span>
                  </li>
                </ul>
              </div>
            </div>
          </div>

          {/* Cột phải: Form Đăng ký */}
          <div className="lg:col-span-6 bg-studio-surface rounded-3xl p-7 sm:p-10 lg:p-12 border border-studio-border shadow-sm flex flex-col justify-center">
            <div className="max-w-md w-full mx-auto space-y-5">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.2em] text-studio-dark mb-2">
                  Thành Viên Mới
                </p>
                <h1 className="font-serif text-3xl sm:text-4xl font-bold text-studio-text">
                  Tạo Tài Khoản
                </h1>
                <p className="text-sm text-studio-muted mt-1.5">
                  Đăng ký miễn phí để đặt lịch và sử dụng Cổng duyệt ảnh Bơ Studio.
                </p>
              </div>

              {error && (
                <div
                  role="alert"
                  className="p-3.5 rounded-2xl bg-red-50 border border-red-200 text-red-800 text-xs font-medium flex items-start gap-2.5"
                >
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-700" aria-hidden="true" />
                  <span>{error}</span>
                </div>
              )}

              <form onSubmit={handleSubmit} noValidate className="space-y-4">
                <div>
                  <label htmlFor="register-fullname" className="block text-xs font-semibold text-studio-text mb-1.5">
                    Họ và tên *
                  </label>
                  <input
                    id="register-fullname"
                    type="text"
                    autoComplete="name"
                    required
                    maxLength={100}
                    value={fullName}
                    aria-invalid={Boolean(fieldErrors.fullName)}
                    aria-describedby={fieldErrors.fullName ? "register-fullname-error" : undefined}
                    onChange={(e) => {
                      setFullName(e.target.value);
                      clearFieldError("fullName");
                    }}
                    onBlur={() => setFieldErrors((prev) => ({ ...prev, fullName: validateFullName(fullName) }))}
                    placeholder="VD: Nguyễn Lan Anh"
                    className={`w-full min-h-[46px] px-4 py-2.5 rounded-xl border bg-studio-cream-soft focus:bg-studio-surface text-sm text-studio-text placeholder:text-studio-muted/70 focus:outline-none focus-visible:ring-2 focus-visible:ring-studio-dark transition-colors ${
                      fieldErrors.fullName
                        ? "border-red-500 focus:border-red-600"
                        : "border-studio-border focus:border-studio-dark"
                    }`}
                  />
                  {fieldErrors.fullName && (
                    <p id="register-fullname-error" role="alert" className="mt-1.5 text-xs font-medium text-red-700">
                      {fieldErrors.fullName}
                    </p>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label htmlFor="register-email" className="block text-xs font-semibold text-studio-text mb-1.5">
                      Email *
                    </label>
                    <input
                      id="register-email"
                      type="email"
                      autoComplete="email"
                      required
                      maxLength={254}
                      value={email}
                      aria-invalid={Boolean(fieldErrors.email)}
                      aria-describedby={fieldErrors.email ? "register-email-error" : undefined}
                      onChange={(e) => {
                        setEmail(e.target.value);
                        clearFieldError("email");
                      }}
                      onBlur={() => setFieldErrors((prev) => ({ ...prev, email: validateEmail(email) }))}
                      placeholder="VD: email@gmail.com"
                      className={`w-full min-h-[46px] px-4 py-2.5 rounded-xl border bg-studio-cream-soft focus:bg-studio-surface text-sm text-studio-text placeholder:text-studio-muted/70 focus:outline-none focus-visible:ring-2 focus-visible:ring-studio-dark transition-colors ${
                        fieldErrors.email
                          ? "border-red-500 focus:border-red-600"
                          : "border-studio-border focus:border-studio-dark"
                      }`}
                    />
                    {fieldErrors.email && (
                      <p id="register-email-error" role="alert" className="mt-1.5 text-xs font-medium text-red-700">
                        {fieldErrors.email}
                      </p>
                    )}
                  </div>

                  <div>
                    <label htmlFor="register-phone" className="block text-xs font-semibold text-studio-text mb-1.5">
                      Số điện thoại
                    </label>
                    <input
                      id="register-phone"
                      type="tel"
                      autoComplete="tel"
                      maxLength={15}
                      value={phone}
                      aria-invalid={Boolean(fieldErrors.phone)}
                      aria-describedby={fieldErrors.phone ? "register-phone-error" : undefined}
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
                      className={`w-full min-h-[46px] px-4 py-2.5 rounded-xl border bg-studio-cream-soft focus:bg-studio-surface text-sm text-studio-text placeholder:text-studio-muted/70 focus:outline-none focus-visible:ring-2 focus-visible:ring-studio-dark transition-colors ${
                        fieldErrors.phone
                          ? "border-red-500 focus:border-red-600"
                          : "border-studio-border focus:border-studio-dark"
                      }`}
                    />
                    {fieldErrors.phone && (
                      <p id="register-phone-error" role="alert" className="mt-1.5 text-xs font-medium text-red-700">
                        {fieldErrors.phone}
                      </p>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label htmlFor="register-password" className="block text-xs font-semibold text-studio-text mb-1.5">
                      Mật khẩu *
                    </label>
                    <div className="relative">
                      <input
                        id="register-password"
                        type={showPassword ? "text" : "password"}
                        autoComplete="new-password"
                        required
                        maxLength={128}
                        value={password}
                        aria-invalid={Boolean(fieldErrors.password)}
                        aria-describedby={fieldErrors.password ? "register-password-error" : "register-password-hint"}
                        onChange={(e) => {
                          setPassword(e.target.value);
                          clearFieldError("password");
                        }}
                        onBlur={() =>
                          setFieldErrors((prev) => ({ ...prev, password: validateStrongPassword(password) }))
                        }
                        placeholder="Ít nhất 8 ký tự"
                        className={`w-full min-h-[46px] pl-4 pr-11 py-2.5 rounded-xl border bg-studio-cream-soft focus:bg-studio-surface text-sm text-studio-text placeholder:text-studio-muted/70 focus:outline-none focus-visible:ring-2 focus-visible:ring-studio-dark transition-colors ${
                          fieldErrors.password
                            ? "border-red-500 focus:border-red-600"
                            : "border-studio-border focus:border-studio-dark"
                        }`}
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        aria-label={showPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
                        className="absolute inset-y-0 right-0 min-w-[44px] flex items-center justify-center text-studio-muted hover:text-studio-dark cursor-pointer transition-colors rounded-r-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-studio-dark"
                      >
                        {showPassword ? (
                          <EyeOff className="w-4 h-4" aria-hidden="true" />
                        ) : (
                          <Eye className="w-4 h-4" aria-hidden="true" />
                        )}
                      </button>
                    </div>
                    {fieldErrors.password ? (
                      <p id="register-password-error" role="alert" className="mt-1.5 text-xs font-medium text-red-700">
                        {fieldErrors.password}
                      </p>
                    ) : (
                      <p id="register-password-hint" className="mt-1 text-[11px] text-studio-muted">
                        Tối thiểu 8 ký tự, gồm chữ và số.
                      </p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="register-confirm-password"
                      className="block text-xs font-semibold text-studio-text mb-1.5"
                    >
                      Xác nhận mật khẩu *
                    </label>
                    <div className="relative">
                      <input
                        id="register-confirm-password"
                        type={showConfirmPassword ? "text" : "password"}
                        autoComplete="new-password"
                        required
                        maxLength={128}
                        value={confirmPassword}
                        aria-invalid={Boolean(fieldErrors.confirmPassword)}
                        aria-describedby={fieldErrors.confirmPassword ? "register-confirm-error" : undefined}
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
                        className={`w-full min-h-[46px] pl-4 pr-11 py-2.5 rounded-xl border bg-studio-cream-soft focus:bg-studio-surface text-sm text-studio-text placeholder:text-studio-muted/70 focus:outline-none focus-visible:ring-2 focus-visible:ring-studio-dark transition-colors ${
                          fieldErrors.confirmPassword
                            ? "border-red-500 focus:border-red-600"
                            : "border-studio-border focus:border-studio-dark"
                        }`}
                      />
                      <button
                        type="button"
                        onClick={() => setShowConfirmPassword((prev) => !prev)}
                        aria-label={showConfirmPassword ? "Ẩn mật khẩu xác nhận" : "Hiện mật khẩu xác nhận"}
                        className="absolute inset-y-0 right-0 min-w-[44px] flex items-center justify-center text-studio-muted hover:text-studio-dark cursor-pointer transition-colors rounded-r-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-studio-dark"
                      >
                        {showConfirmPassword ? (
                          <EyeOff className="w-4 h-4" aria-hidden="true" />
                        ) : (
                          <Eye className="w-4 h-4" aria-hidden="true" />
                        )}
                      </button>
                    </div>
                    {fieldErrors.confirmPassword && (
                      <p id="register-confirm-error" role="alert" className="mt-1.5 text-xs font-medium text-red-700">
                        {fieldErrors.confirmPassword}
                      </p>
                    )}
                  </div>
                </div>

                <CaptchaBox
                  inputId="register-captcha"
                  value={captchaAnswer}
                  onChange={handleCaptchaChange}
                  refreshSignal={captchaRefreshKey}
                  label="Mã xác nhận chống tạo tài khoản tự động *"
                  error={fieldErrors.captcha}
                />

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full min-h-[48px] py-3.5 px-6 rounded-full bg-studio-dark hover:bg-studio-primary-hover active:scale-[0.99] disabled:opacity-50 text-white font-semibold text-sm shadow-sm transition-all cursor-pointer inline-flex items-center justify-center gap-2 mt-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-studio-dark focus-visible:ring-offset-2"
                >
                  {loading && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
                  <span>{loading ? "Đang tạo tài khoản..." : "Đăng ký tài khoản"}</span>
                </button>
              </form>

              <GoogleAuthButton
                redirectTo={safeRedirect || "/tai-khoan?tab=bookings"}
                text="signup_with"
                onError={setError}
              />

              <p className="text-center text-xs text-studio-muted pt-1">
                Đã có tài khoản?{" "}
                <Link
                  to={safeRedirect ? `/dang-nhap?redirect=${encodeURIComponent(safeRedirect)}` : "/dang-nhap"}
                  className="text-studio-accent-dark font-bold hover:text-studio-dark hover:underline transition-colors"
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
