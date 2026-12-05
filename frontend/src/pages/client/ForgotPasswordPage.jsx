import { useState, useCallback } from "react";
import { Link } from "react-router-dom";
import {
  Camera,
  AlertCircle,
  CheckCircle2,
  ShieldCheck,
  Mail,
  KeyRound,
  ArrowLeft,
  Eye,
  EyeOff,
  Loader2,
  Check,
} from "lucide-react";
import axiosClient from "../../api/axiosClient";
import CaptchaBox from "../../components/auth/CaptchaBox";
import { STUDIO_IMAGES } from "../../data/studioShowcase";

export default function ForgotPasswordPage() {
  const [step, setStep] = useState(1); // 1: Nhập Email + CAPTCHA | 2: Nhập OTP + Mật khẩu mới | 3: Hoàn tất
  const [email, setEmail] = useState("");
  const [captchaId, setCaptchaId] = useState("");
  const [captchaAnswer, setCaptchaAnswer] = useState("");
  const [captchaRefreshKey, setCaptchaRefreshKey] = useState(0);

  const [otp, setOtp] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showNewPass, setShowNewPass] = useState(false);
  const [showConfirmPass, setShowConfirmPass] = useState(false);

  const [infoMsg, setInfoMsg] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleCaptchaChange = useCallback(({ captchaId: nextId, captchaAnswer: nextAns }) => {
    setCaptchaId(nextId);
    setCaptchaAnswer(nextAns);
  }, []);

  const handleRequestOtp = async (e) => {
    e.preventDefault();
    setError("");
    setInfoMsg("");
    setLoading(true);
    try {
      const res = await axiosClient.post("/api/auth/forgot-password", {
        email,
        captchaId,
        captchaAnswer,
      });
      setInfoMsg(
        res.data?.message ||
          "Nếu email tồn tại trong hệ thống, Bơ Studio đã gửi mã OTP 6 chữ số tới hộp thư của bạn."
      );
      setStep(2);
    } catch (err) {
      setCaptchaRefreshKey((k) => k + 1);
      setError(err?.response?.data?.error || "Không thể gửi yêu cầu khôi phục mật khẩu lúc này.");
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await axiosClient.post("/api/auth/reset-password", {
        email,
        otp,
        newPassword,
        confirmPassword,
      });
      setInfoMsg(res.data?.message || "Đặt lại mật khẩu thành công!");
      setStep(3);
    } catch (err) {
      setError(err?.response?.data?.error || "Đặt lại mật khẩu thất bại. Vui lòng thử lại.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[calc(100vh-80px)] bg-gradient-to-b from-studio-cream/60 via-studio-bg to-studio-bg flex items-center py-10 sm:py-14">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 w-full">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-stretch">
          {/* Cột trái: Ảnh Editorial + Thông tin bảo mật */}
          <div className="hidden lg:flex lg:col-span-6 relative rounded-3xl overflow-hidden border border-studio-border bg-studio-dark min-h-[560px] shadow-sm">
            <img
              src={STUDIO_IMAGES.loginEditorial}
              alt="Khôi phục mật khẩu an toàn tại Bơ Studio"
              className="absolute inset-0 w-full h-full object-cover object-center"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-studio-text/95 via-studio-text/45 to-studio-dark/15" />

            <div className="relative z-10 p-10 flex flex-col justify-between text-white w-full">
              <div className="inline-flex items-center gap-2.5 self-start px-4 py-2 rounded-full bg-studio-text/50 backdrop-blur-md border border-studio-cream/30">
                <Camera className="w-4 h-4 text-studio-cream" aria-hidden="true" />
                <span className="text-xs font-semibold tracking-[0.16em] uppercase text-studio-cream">
                  Bơ Studio · Bảo Mật Tài Khoản
                </span>
              </div>

              <div className="space-y-5">
                <h2 className="font-serif text-3xl xl:text-[2.1rem] font-bold leading-snug text-white">
                  Khôi Phục Mật Khẩu An Toàn Qua Mã OTP Email
                </h2>
                <ul className="space-y-3 text-xs text-studio-cream/95">
                  <li className="flex items-center gap-3">
                    <span className="w-7 h-7 rounded-full bg-studio-surface/15 border border-studio-cream/25 flex items-center justify-center shrink-0">
                      <Mail className="w-3.5 h-3.5 text-studio-cream" aria-hidden="true" />
                    </span>
                    <span>Mã OTP 6 chữ số có hiệu lực trong 15 phút và chỉ dùng đúng 1 lần</span>
                  </li>
                  <li className="flex items-center gap-3">
                    <span className="w-7 h-7 rounded-full bg-studio-surface/15 border border-studio-cream/25 flex items-center justify-center shrink-0">
                      <KeyRound className="w-3.5 h-3.5 text-studio-cream" aria-hidden="true" />
                    </span>
                    <span>Mật khẩu mới tự động đăng xuất toàn bộ phiên cũ trên thiết bị khác</span>
                  </li>
                  <li className="flex items-center gap-3">
                    <span className="w-7 h-7 rounded-full bg-studio-surface/15 border border-studio-cream/25 flex items-center justify-center shrink-0">
                      <ShieldCheck className="w-3.5 h-3.5 text-studio-cream" aria-hidden="true" />
                    </span>
                    <span>Tài khoản đăng ký bằng Google vẫn đăng nhập trực tiếp qua nút Google</span>
                  </li>
                </ul>
              </div>
            </div>
          </div>

          {/* Cột phải: Quy trình 2 bước khôi phục mật khẩu */}
          <div className="lg:col-span-6 bg-studio-surface rounded-3xl p-7 sm:p-10 lg:p-12 border border-studio-border shadow-sm flex flex-col justify-center">
            <div className="max-w-md w-full mx-auto space-y-6">
              <div>
                <Link
                  to="/dang-nhap"
                  className="inline-flex items-center gap-1.5 min-h-[36px] text-xs font-semibold text-studio-dark hover:text-studio-accent-dark mb-3 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-studio-dark rounded"
                >
                  <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Quay lại đăng nhập</span>
                </Link>

                {/* Step indicator 2 bước */}
                <div className="flex items-center gap-2 mb-3">
                  <span
                    className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold border ${
                      step >= 2
                        ? "bg-studio-dark text-white border-studio-dark"
                        : "bg-studio-cream text-studio-dark border-studio-border"
                    }`}
                  >
                    {step >= 2 ? <Check className="w-3.5 h-3.5" aria-hidden="true" /> : <span>1</span>}
                    <span>Xác nhận Email</span>
                  </span>
                  <span className="h-px w-5 bg-studio-border" aria-hidden="true" />
                  <span
                    className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold border ${
                      step === 3
                        ? "bg-studio-dark text-white border-studio-dark"
                        : step === 2
                        ? "bg-studio-cream text-studio-dark border-studio-dark/40"
                        : "bg-studio-cream-soft text-studio-muted border-studio-border"
                    }`}
                  >
                    {step === 3 ? <Check className="w-3.5 h-3.5" aria-hidden="true" /> : <span>2</span>}
                    <span>Đặt lại mật khẩu</span>
                  </span>
                </div>

                <h1 className="font-serif text-3xl sm:text-4xl font-bold text-studio-text">
                  Quên Mật Khẩu
                </h1>
                <p className="text-sm text-studio-muted mt-1.5 leading-relaxed">
                  {step === 1 && "Nhập email tài khoản của bạn để nhận mã OTP 6 số đặt lại mật khẩu."}
                  {step === 2 && "Kiểm tra hộp thư (kể cả mục Spam) và nhập mã OTP 6 chữ số kèm mật khẩu mới."}
                  {step === 3 && "Mật khẩu của bạn đã được cập nhật an toàn."}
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

              {infoMsg && step !== 3 && (
                <div
                  role="status"
                  className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-medium flex items-start gap-2.5"
                >
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-700" aria-hidden="true" />
                  <span>{infoMsg}</span>
                </div>
              )}

              {step === 1 && (
                <form onSubmit={handleRequestOtp} className="space-y-4">
                  <div>
                    <label htmlFor="forgot-email" className="block text-xs font-semibold text-studio-text mb-1.5">
                      Email đã đăng ký *
                    </label>
                    <input
                      id="forgot-email"
                      type="email"
                      autoComplete="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="VD: khachhang@gmail.com"
                      className="w-full min-h-[46px] px-4 py-3 rounded-xl border border-studio-border bg-studio-cream-soft focus:bg-studio-surface text-sm text-studio-text placeholder:text-studio-muted/70 focus:outline-none focus-visible:ring-2 focus-visible:ring-studio-dark focus:border-studio-dark transition-colors"
                    />
                  </div>

                  <CaptchaBox
                    inputId="forgot-captcha"
                    value={captchaAnswer}
                    onChange={handleCaptchaChange}
                    refreshSignal={captchaRefreshKey}
                    label="Mã xác nhận bảo mật *"
                  />

                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full min-h-[48px] py-3.5 px-6 rounded-full bg-studio-dark hover:bg-studio-primary-hover active:scale-[0.99] disabled:opacity-50 text-white font-semibold text-sm shadow-sm transition-all cursor-pointer inline-flex items-center justify-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-studio-dark focus-visible:ring-offset-2"
                  >
                    {loading && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
                    <span>{loading ? "Đang gửi mã OTP..." : "Gửi mã OTP khôi phục"}</span>
                  </button>
                </form>
              )}

              {step === 2 && (
                <form onSubmit={handleResetPassword} className="space-y-4">
                  <div>
                    <label htmlFor="forgot-readonly-email" className="block text-xs font-semibold text-studio-text mb-1.5">
                      Email tài khoản
                    </label>
                    <input
                      id="forgot-readonly-email"
                      type="email"
                      value={email}
                      disabled
                      className="w-full min-h-[46px] px-4 py-2.5 rounded-xl border border-studio-border bg-studio-bg text-sm text-studio-muted cursor-not-allowed"
                    />
                  </div>

                  <div>
                    <label htmlFor="forgot-otp" className="block text-xs font-semibold text-studio-text mb-1.5">
                      Mã OTP 6 chữ số *
                    </label>
                    <input
                      id="forgot-otp"
                      type="text"
                      required
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      maxLength={6}
                      value={otp}
                      onChange={(e) => setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))}
                      placeholder="Nhập 6 chữ số từ email"
                      className="w-full min-h-[50px] px-4 py-3 rounded-xl border border-studio-border bg-studio-cream-soft focus:bg-studio-surface text-center font-mono text-lg font-bold tracking-[0.35em] tabular-nums text-studio-text placeholder:tracking-normal placeholder:font-sans placeholder:text-sm placeholder:font-normal placeholder:text-studio-muted/70 focus:outline-none focus-visible:ring-2 focus-visible:ring-studio-dark focus:border-studio-dark transition-colors"
                    />
                  </div>

                  <div>
                    <label htmlFor="forgot-new-password" className="block text-xs font-semibold text-studio-text mb-1.5">
                      Mật khẩu mới *
                    </label>
                    <div className="relative">
                      <input
                        id="forgot-new-password"
                        type={showNewPass ? "text" : "password"}
                        autoComplete="new-password"
                        required
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        placeholder="Ít nhất 8 ký tự (gồm chữ và số)"
                        className="w-full min-h-[46px] pl-4 pr-12 py-2.5 rounded-xl border border-studio-border bg-studio-cream-soft focus:bg-studio-surface text-sm text-studio-text placeholder:text-studio-muted/70 focus:outline-none focus-visible:ring-2 focus-visible:ring-studio-dark focus:border-studio-dark transition-colors"
                      />
                      <button
                        type="button"
                        onClick={() => setShowNewPass((p) => !p)}
                        aria-label={showNewPass ? "Ẩn mật khẩu mới" : "Hiện mật khẩu mới"}
                        className="absolute inset-y-0 right-0 min-w-[44px] flex items-center justify-center text-studio-muted hover:text-studio-dark cursor-pointer rounded-r-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-studio-dark"
                      >
                        {showNewPass ? (
                          <EyeOff className="w-4 h-4" aria-hidden="true" />
                        ) : (
                          <Eye className="w-4 h-4" aria-hidden="true" />
                        )}
                      </button>
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="forgot-confirm-password"
                      className="block text-xs font-semibold text-studio-text mb-1.5"
                    >
                      Xác nhận mật khẩu mới *
                    </label>
                    <div className="relative">
                      <input
                        id="forgot-confirm-password"
                        type={showConfirmPass ? "text" : "password"}
                        autoComplete="new-password"
                        required
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        placeholder="Nhập lại mật khẩu mới"
                        className="w-full min-h-[46px] pl-4 pr-12 py-2.5 rounded-xl border border-studio-border bg-studio-cream-soft focus:bg-studio-surface text-sm text-studio-text placeholder:text-studio-muted/70 focus:outline-none focus-visible:ring-2 focus-visible:ring-studio-dark focus:border-studio-dark transition-colors"
                      />
                      <button
                        type="button"
                        onClick={() => setShowConfirmPass((p) => !p)}
                        aria-label={showConfirmPass ? "Ẩn mật khẩu xác nhận" : "Hiện mật khẩu xác nhận"}
                        className="absolute inset-y-0 right-0 min-w-[44px] flex items-center justify-center text-studio-muted hover:text-studio-dark cursor-pointer rounded-r-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-studio-dark"
                      >
                        {showConfirmPass ? (
                          <EyeOff className="w-4 h-4" aria-hidden="true" />
                        ) : (
                          <Eye className="w-4 h-4" aria-hidden="true" />
                        )}
                      </button>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full min-h-[48px] py-3.5 px-6 rounded-full bg-studio-accent-dark hover:bg-studio-dark active:scale-[0.99] disabled:opacity-50 text-white font-semibold text-sm shadow-sm transition-all cursor-pointer inline-flex items-center justify-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-studio-dark focus-visible:ring-offset-2"
                  >
                    {loading && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
                    <span>{loading ? "Đang cập nhật mật khẩu..." : "Xác nhận đặt lại mật khẩu"}</span>
                  </button>

                  <div className="text-center pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        setStep(1);
                        setError("");
                        setOtp("");
                        setCaptchaRefreshKey((k) => k + 1);
                      }}
                      className="min-h-[40px] px-3 text-xs font-semibold text-studio-dark hover:text-studio-accent-dark hover:underline cursor-pointer transition-colors"
                    >
                      Chưa nhận được mã? Gửi lại mã OTP mới
                    </button>
                  </div>
                </form>
              )}

              {step === 3 && (
                <div className="py-4 text-center space-y-5 animate-fade-in">
                  <div className="w-16 h-16 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-700 flex items-center justify-center mx-auto">
                    <CheckCircle2 className="w-8 h-8" aria-hidden="true" />
                  </div>
                  <p className="text-sm text-studio-muted leading-relaxed">
                    {infoMsg || "Đặt lại mật khẩu thành công! Mời bạn đăng nhập bằng mật khẩu mới."}
                  </p>
                  <Link
                    to="/dang-nhap"
                    className="inline-flex items-center justify-center w-full min-h-[48px] py-3.5 px-6 rounded-full bg-studio-dark hover:bg-studio-primary-hover text-white font-semibold text-sm shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-studio-dark focus-visible:ring-offset-2"
                  >
                    Đăng nhập ngay
                  </Link>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
