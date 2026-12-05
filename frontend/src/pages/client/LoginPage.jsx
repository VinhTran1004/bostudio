import { useState, useEffect, useCallback } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import {
  Camera,
  AlertCircle,
  ShieldCheck,
  Clock,
  Image as ImageIcon,
  User,
  Shield,
  Eye,
  EyeOff,
  Loader2,
} from "lucide-react";
import axiosClient from "../../api/axiosClient";
import { useAuth } from "../../context/AuthContext";
import GoogleAuthButton from "../../components/auth/GoogleAuthButton";
import CaptchaBox from "../../components/auth/CaptchaBox";
import { STUDIO_IMAGES } from "../../data/studioShowcase";
import { getSafeInternalRedirect, getPostAuthDestination } from "../../utils/authRedirect";
import { validateEmail, validateLoginPassword } from "../../utils/validators";

const SHOW_DEMO_ACCOUNTS =
  import.meta.env.DEV || import.meta.env.VITE_ENABLE_DEMO_ACCOUNTS === "true";

const DEMO_ACCOUNTS = SHOW_DEMO_ACCOUNTS
  ? [
      {
        role: "CUSTOMER",
        label: "Khách hàng",
        email: "khachhang@gmail.com",
        password: "123456789",
        icon: User,
      },
      {
        role: "PHOTOGRAPHER",
        label: "Nhiếp ảnh gia",
        email: "thoanh@gmail.com",
        password: "123456789",
        icon: Camera,
      },
      {
        role: "ADMIN",
        label: "Quản trị viên",
        email: "admin@gmail.com",
        password: "123456789",
        icon: Shield,
      },
    ]
  : [];

export default function LoginPage() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const safeRedirect = getSafeInternalRedirect(searchParams.get("redirect"));

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [requireCaptcha, setRequireCaptcha] = useState(false);
  const [captchaId, setCaptchaId] = useState("");
  const [captchaAnswer, setCaptchaAnswer] = useState("");
  const [captchaRefreshKey, setCaptchaRefreshKey] = useState(0);
  const [fieldErrors, setFieldErrors] = useState({});
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [quickRole, setQuickRole] = useState("");

  const handleCaptchaChange = useCallback(({ captchaId: nextId, captchaAnswer: nextAns }) => {
    setCaptchaId(nextId);
    setCaptchaAnswer(nextAns);
    setFieldErrors((prev) => (prev.captcha ? { ...prev, captcha: "" } : prev));
  }, []);

  const clearFieldError = (field) => {
    setFieldErrors((prev) => (prev[field] ? { ...prev, [field]: "" } : prev));
  };

  useEffect(() => {
    if (user) {
      navigate(getPostAuthDestination(user, safeRedirect), { replace: true });
    }
  }, [user, safeRedirect, navigate]);

  const performLogin = async (loginEmail, loginPassword, roleTag = "") => {
    setError("");
    setLoading(true);
    setQuickRole(roleTag);
    try {
      const payload = {
        email: loginEmail,
        password: loginPassword,
      };
      if (requireCaptcha) {
        payload.captchaId = captchaId;
        payload.captchaAnswer = captchaAnswer;
      }
      const res = await axiosClient.post("/api/auth/login", payload);
      if (res.data?.success && res.data.token) {
        login(res.data.token, res.data.user);
        navigate(getPostAuthDestination(res.data.user, safeRedirect), { replace: true });
      }
    } catch (err) {
      const resData = err?.response?.data;
      if (resData?.requireCaptcha) {
        setRequireCaptcha(true);
        setCaptchaRefreshKey((k) => k + 1);
      } else if (requireCaptcha) {
        setCaptchaRefreshKey((k) => k + 1);
      }
      setError(resData?.error || "Đăng nhập thất bại. Vui lòng thử lại.");
    } finally {
      setLoading(false);
      setQuickRole("");
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const errors = {};
    const emailErr = validateEmail(email);
    if (emailErr) errors.email = emailErr;

    const passErr = validateLoginPassword(password);
    if (passErr) errors.password = passErr;

    if (requireCaptcha && !captchaAnswer.trim()) {
      errors.captcha = "Vui lòng nhập mã xác nhận.";
    }

    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) return;

    await performLogin(email.trim().toLowerCase(), password);
  };

  const handleQuickLogin = async (account) => {
    setFieldErrors({});
    setEmail(account.email);
    setPassword(account.password);
    await performLogin(account.email, account.password, account.role);
  };

  return (
    <div className="min-h-[calc(100vh-80px)] bg-gradient-to-b from-studio-cream/60 via-studio-bg to-studio-bg flex items-center py-10 sm:py-14">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 w-full">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-stretch">
          {/* Cột trái: Ảnh chân dung Editorial */}
          <div className="hidden lg:flex lg:col-span-6 relative rounded-3xl overflow-hidden border border-studio-border bg-studio-dark min-h-[580px] shadow-sm">
            <img
              src={STUDIO_IMAGES.loginEditorial}
              alt="Không gian chụp ảnh nghệ thuật tại Bơ Studio"
              className="absolute inset-0 w-full h-full object-cover object-center"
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
                  Theo Dõi Lịch Chụp &amp; Duyệt Ảnh Trực Tuyến Mọi Lúc
                </h2>
                <ul className="space-y-3 text-xs text-studio-cream/95">
                  <li className="flex items-center gap-3">
                    <span className="w-7 h-7 rounded-full bg-studio-surface/15 border border-studio-cream/25 flex items-center justify-center shrink-0">
                      <Clock className="w-3.5 h-3.5 text-studio-cream" aria-hidden="true" />
                    </span>
                    <span>Quản lý lịch hẹn, đổi lịch và nhận thông báo thời gian thực</span>
                  </li>
                  <li className="flex items-center gap-3">
                    <span className="w-7 h-7 rounded-full bg-studio-surface/15 border border-studio-cream/25 flex items-center justify-center shrink-0">
                      <ImageIcon className="w-3.5 h-3.5 text-studio-cream" aria-hidden="true" />
                    </span>
                    <span>Chọn ảnh chỉnh sửa và so sánh song song Trước / Sau tại nhà</span>
                  </li>
                  <li className="flex items-center gap-3">
                    <span className="w-7 h-7 rounded-full bg-studio-surface/15 border border-studio-cream/25 flex items-center justify-center shrink-0">
                      <ShieldCheck className="w-3.5 h-3.5 text-studio-cream" aria-hidden="true" />
                    </span>
                    <span>Kho ảnh gốc độ phân giải cao bảo mật riêng tư cho từng khách hàng</span>
                  </li>
                </ul>
              </div>
            </div>
          </div>

          {/* Cột phải: Form Đăng nhập */}
          <div className="lg:col-span-6 bg-studio-surface rounded-3xl p-7 sm:p-10 lg:p-12 border border-studio-border shadow-sm flex flex-col justify-center">
            <div className="max-w-md w-full mx-auto space-y-6">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.2em] text-studio-dark mb-2">
                  Cổng Thành Viên
                </p>
                <h1 className="font-serif text-3xl sm:text-4xl font-bold text-studio-text">
                  Đăng Nhập
                </h1>
                <p className="text-sm text-studio-muted mt-1.5">
                  Chào mừng bạn quay lại với Bơ Studio.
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
                  <label htmlFor="login-email" className="block text-xs font-semibold text-studio-text mb-1.5">
                    Email *
                  </label>
                  <input
                    id="login-email"
                    type="email"
                    autoComplete="email"
                    required
                    maxLength={254}
                    value={email}
                    aria-invalid={Boolean(fieldErrors.email)}
                    aria-describedby={fieldErrors.email ? "login-email-error" : undefined}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      clearFieldError("email");
                    }}
                    onBlur={() => setFieldErrors((prev) => ({ ...prev, email: validateEmail(email) }))}
                    placeholder="VD: khachhang@gmail.com"
                    className={`w-full min-h-[46px] px-4 py-3 rounded-xl border bg-studio-cream-soft focus:bg-studio-surface text-sm text-studio-text placeholder:text-studio-muted/70 focus:outline-none focus-visible:ring-2 focus-visible:ring-studio-dark transition-colors ${
                      fieldErrors.email
                        ? "border-red-500 focus:border-red-600"
                        : "border-studio-border focus:border-studio-dark"
                    }`}
                  />
                  {fieldErrors.email && (
                    <p id="login-email-error" role="alert" className="mt-1.5 text-xs font-medium text-red-700">
                      {fieldErrors.email}
                    </p>
                  )}
                </div>

                <div>
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <label htmlFor="login-password" className="block text-xs font-semibold text-studio-text">
                      Mật khẩu *
                    </label>
                    <Link
                      to="/quen-mat-khau"
                      className="text-xs font-semibold text-studio-dark hover:text-studio-accent-dark hover:underline transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-studio-dark rounded"
                    >
                      Quên mật khẩu?
                    </Link>
                  </div>
                  <div className="relative">
                    <input
                      id="login-password"
                      type={showPassword ? "text" : "password"}
                      autoComplete="current-password"
                      required
                      maxLength={128}
                      value={password}
                      aria-invalid={Boolean(fieldErrors.password)}
                      aria-describedby={fieldErrors.password ? "login-password-error" : undefined}
                      onChange={(e) => {
                        setPassword(e.target.value);
                        clearFieldError("password");
                      }}
                      onBlur={() =>
                        setFieldErrors((prev) => ({ ...prev, password: validateLoginPassword(password) }))
                      }
                      placeholder="Nhập mật khẩu của bạn"
                      className={`w-full min-h-[46px] pl-4 pr-12 py-3 rounded-xl border bg-studio-cream-soft focus:bg-studio-surface text-sm text-studio-text placeholder:text-studio-muted/70 focus:outline-none focus-visible:ring-2 focus-visible:ring-studio-dark transition-colors ${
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
                  {fieldErrors.password && (
                    <p id="login-password-error" role="alert" className="mt-1.5 text-xs font-medium text-red-700">
                      {fieldErrors.password}
                    </p>
                  )}
                </div>

                {requireCaptcha && (
                  <CaptchaBox
                    inputId="login-captcha"
                    value={captchaAnswer}
                    onChange={handleCaptchaChange}
                    refreshSignal={captchaRefreshKey}
                    label="Xác nhận bảo mật (bật tự động sau 3 lần sai) *"
                    error={fieldErrors.captcha}
                  />
                )}

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full min-h-[48px] py-3.5 px-6 rounded-full bg-studio-accent-dark hover:bg-studio-dark active:scale-[0.99] disabled:opacity-50 text-white font-semibold text-sm shadow-sm transition-all cursor-pointer inline-flex items-center justify-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-studio-dark focus-visible:ring-offset-2"
                >
                  {loading && !quickRole && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
                  <span>{loading && !quickRole ? "Đang đăng nhập..." : "Đăng nhập"}</span>
                </button>
              </form>

              {/* Khu vực đăng nhập nhanh cho 3 phân quyền (chỉ bật ở môi trường dev/demo, tự ẩn khi build production) */}
              {SHOW_DEMO_ACCOUNTS && DEMO_ACCOUNTS.length > 0 && (
                <div className="p-4 rounded-2xl bg-studio-cream-soft border border-studio-border space-y-2.5">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-studio-dark text-center">
                    Trải nghiệm nhanh theo phân quyền
                  </p>
                  <div className="grid grid-cols-3 gap-2">
                    {DEMO_ACCOUNTS.map((acc) => {
                      const Icon = acc.icon;
                      const isThisLoading = loading && quickRole === acc.role;
                      return (
                        <button
                          key={acc.role}
                          type="button"
                          disabled={loading}
                          onClick={() => handleQuickLogin(acc)}
                          className="min-h-[56px] flex flex-col items-center justify-center gap-1.5 py-2.5 px-2 rounded-xl bg-studio-surface hover:bg-studio-dark hover:text-white text-studio-text border border-studio-border hover:border-studio-dark disabled:opacity-50 transition-all cursor-pointer group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-studio-dark"
                        >
                          <Icon
                            className="w-4 h-4 text-studio-dark group-hover:text-white transition-colors"
                            aria-hidden="true"
                          />
                          <span className="text-[11px] font-semibold leading-tight text-center">
                            {isThisLoading ? "Đang vào..." : acc.label}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <GoogleAuthButton
                redirectTo={safeRedirect || "/tai-khoan?tab=bookings"}
                text="signin_with"
                onError={setError}
              />

              <p className="text-center text-xs text-studio-muted pt-1">
                Chưa có tài khoản?{" "}
                <Link
                  to={safeRedirect ? `/dang-ky?redirect=${encodeURIComponent(safeRedirect)}` : "/dang-ky"}
                  className="text-studio-dark font-bold hover:text-studio-accent-dark hover:underline transition-colors"
                >
                  Đăng ký ngay
                </Link>
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
