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
    <div className="min-h-[calc(100vh-80px)] bg-[#F4F1EA] flex items-center py-12 lg:py-16">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 w-full">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-stretch">
          {/* Cột trái: Ảnh Editorial + Thông tin bảo mật */}
          <div className="hidden lg:flex lg:col-span-6 relative rounded-2xl overflow-hidden border border-[#DDD8CC] bg-[#3E5C3B] min-h-[540px]">
            <img
              src={STUDIO_IMAGES.loginEditorial}
              alt="Khôi phục mật khẩu an toàn tại Bơ Studio"
              className="absolute inset-0 w-full h-full object-cover object-center"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#1E231D]/90 via-[#1E231D]/35 to-transparent" />

            <div className="relative z-10 p-10 flex flex-col justify-between text-white w-full">
              <div className="inline-flex items-center gap-2.5 self-start px-3.5 py-2 rounded-full bg-white/15 backdrop-blur-sm border border-white/20">
                <Camera className="w-4 h-4" />
                <span className="text-xs font-semibold tracking-wider uppercase">Bơ Studio · Bảo Mật Tài Khoản</span>
              </div>

              <div className="space-y-5">
                <h2
                  className="text-3xl font-bold leading-snug text-white"
                  style={{ fontFamily: "'Playfair Display', serif" }}
                >
                  Khôi Phục Mật Khẩu An Toàn Qua Mã OTP Email
                </h2>
                <div className="space-y-2.5 text-xs text-[#FAF9F5]/90">
                  <div className="flex items-center gap-2.5">
                    <Mail className="w-4 h-4 text-[#E07A5F] shrink-0" />
                    <span>Mã OTP 6 chữ số có hiệu lực trong 15 phút và chỉ dùng đúng 1 lần</span>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <KeyRound className="w-4 h-4 text-[#E07A5F] shrink-0" />
                    <span>Mật khẩu mới tự động đăng xuất toàn bộ phiên cũ trên thiết bị khác</span>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <ShieldCheck className="w-4 h-4 text-[#E07A5F] shrink-0" />
                    <span>Tài khoản đăng ký bằng Google vẫn đăng nhập trực tiếp qua nút Google</span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Cột phải: Quy trình 2 bước khôi phục mật khẩu */}
          <div className="lg:col-span-6 bg-white rounded-2xl p-8 sm:p-10 lg:p-12 border border-[#DDD8CC] flex flex-col justify-center">
            <div className="max-w-md w-full mx-auto space-y-6">
              <div>
                <Link
                  to="/dang-nhap"
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#3E5C3B] hover:text-[#E07A5F] mb-4 transition-colors"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Quay lại đăng nhập</span>
                </Link>
                <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#3E5C3B] mb-2">
                  Khôi Phục Tài Khoản · Bước {Math.min(step, 2)}/2
                </p>
                <h1
                  className="text-3xl sm:text-4xl font-bold text-[#1E231D]"
                  style={{ fontFamily: "'Playfair Display', serif" }}
                >
                  Quên Mật Khẩu
                </h1>
                <p className="text-sm text-[#4F564D] mt-1.5">
                  {step === 1 && "Nhập email tài khoản của bạn để nhận mã OTP 6 số đặt lại mật khẩu."}
                  {step === 2 && "Kiểm tra hộp thư (kể cả mục Spam) và nhập mã OTP 6 chữ số kèm mật khẩu mới."}
                  {step === 3 && "Mật khẩu của bạn đã được cập nhật an toàn."}
                </p>
              </div>

              {error && (
                <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-medium flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              {infoMsg && step !== 3 && (
                <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-medium flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{infoMsg}</span>
                </div>
              )}

              {step === 1 && (
                <form onSubmit={handleRequestOtp} className="space-y-4">
                  <div>
                    <label className="block text-xs font-semibold text-[#1E231D] mb-1.5">
                      Email đã đăng ký *
                    </label>
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="VD: khachhang@gmail.com"
                      className="w-full px-4 py-3 rounded-xl border border-[#DDD8CC] bg-[#FAF9F5] focus:bg-white text-sm focus:outline-none focus:border-[#8B9E7B] transition-colors"
                    />
                  </div>

                  <CaptchaBox
                    value={captchaAnswer}
                    onChange={handleCaptchaChange}
                    refreshSignal={captchaRefreshKey}
                    label="Mã xác nhận bảo mật *"
                  />

                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full py-3.5 rounded-full bg-[#3E5C3B] hover:bg-[#2F462D] active:scale-[0.98] disabled:opacity-50 text-white font-semibold text-sm shadow-sm transition-all cursor-pointer"
                  >
                    {loading ? "Đang gửi mã OTP..." : "Gửi mã OTP khôi phục"}
                  </button>
                </form>
              )}

              {step === 2 && (
                <form onSubmit={handleResetPassword} className="space-y-4">
                  <div>
                    <label className="block text-xs font-semibold text-[#1E231D] mb-1.5">
                      Email tài khoản
                    </label>
                    <input
                      type="email"
                      value={email}
                      disabled
                      className="w-full px-4 py-2.5 rounded-xl border border-[#DDD8CC] bg-[#FAF9F5] text-sm text-[#8C9488]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#1E231D] mb-1.5">
                      Mã OTP 6 chữ số *
                    </label>
                    <input
                      type="text"
                      required
                      inputMode="numeric"
                      maxLength={6}
                      value={otp}
                      onChange={(e) => setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))}
                      placeholder="Nhập 6 chữ số từ email"
                      className="w-full px-4 py-3 rounded-xl border border-[#DDD8CC] bg-[#FAF9F5] focus:bg-white text-center font-mono text-lg font-bold tracking-[0.35em] focus:outline-none focus:border-[#8B9E7B] transition-colors"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#1E231D] mb-1.5">
                      Mật khẩu mới *
                    </label>
                    <div className="relative">
                      <input
                        type={showNewPass ? "text" : "password"}
                        required
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        placeholder="Ít nhất 8 ký tự (gồm chữ và số)"
                        className="w-full pl-4 pr-10 py-2.5 rounded-xl border border-[#DDD8CC] bg-[#FAF9F5] focus:bg-white text-sm focus:outline-none focus:border-[#8B9E7B] transition-colors"
                      />
                      <button
                        type="button"
                        onClick={() => setShowNewPass((p) => !p)}
                        aria-label={showNewPass ? "Ẩn mật khẩu mới" : "Hiện mật khẩu mới"}
                        className="absolute inset-y-0 right-0 px-3 flex items-center text-[#8C9488] hover:text-[#3E5C3B] cursor-pointer"
                      >
                        {showNewPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#1E231D] mb-1.5">
                      Xác nhận mật khẩu mới *
                    </label>
                    <div className="relative">
                      <input
                        type={showConfirmPass ? "text" : "password"}
                        required
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        placeholder="Nhập lại mật khẩu mới"
                        className="w-full pl-4 pr-10 py-2.5 rounded-xl border border-[#DDD8CC] bg-[#FAF9F5] focus:bg-white text-sm focus:outline-none focus:border-[#8B9E7B] transition-colors"
                      />
                      <button
                        type="button"
                        onClick={() => setShowConfirmPass((p) => !p)}
                        aria-label={showConfirmPass ? "Ẩn mật khẩu xác nhận" : "Hiện mật khẩu xác nhận"}
                        className="absolute inset-y-0 right-0 px-3 flex items-center text-[#8C9488] hover:text-[#3E5C3B] cursor-pointer"
                      >
                        {showConfirmPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full py-3.5 rounded-full bg-[#E07A5F] hover:bg-[#C8644A] active:scale-[0.98] disabled:opacity-50 text-white font-semibold text-sm shadow-sm transition-all cursor-pointer"
                  >
                    {loading ? "Đang cập nhật mật khẩu..." : "Xác nhận đặt lại mật khẩu"}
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
                      className="text-xs font-semibold text-[#3E5C3B] hover:text-[#E07A5F] hover:underline cursor-pointer"
                    >
                      Chưa nhận được mã? Gửi lại mã OTP mới
                    </button>
                  </div>
                </form>
              )}

              {step === 3 && (
                <div className="py-4 text-center space-y-5 animate-fade-in">
                  <div className="w-14 h-14 rounded-2xl bg-emerald-50 text-emerald-700 flex items-center justify-center mx-auto">
                    <CheckCircle2 className="w-8 h-8" />
                  </div>
                  <p className="text-sm text-[#4F564D] leading-relaxed">
                    {infoMsg || "Đặt lại mật khẩu thành công! Mời bạn đăng nhập bằng mật khẩu mới."}
                  </p>
                  <Link
                    to="/dang-nhap"
                    className="inline-flex items-center justify-center w-full py-3.5 rounded-full bg-[#3E5C3B] hover:bg-[#2F462D] text-white font-semibold text-sm shadow-sm transition-colors"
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
