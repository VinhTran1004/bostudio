import { useState, useEffect } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { Camera, AlertCircle, ShieldCheck, Clock, Image as ImageIcon } from "lucide-react";
import axiosClient from "../../api/axiosClient";
import { useAuth } from "../../context/AuthContext";
import GoogleAuthButton from "../../components/auth/GoogleAuthButton";

export default function LoginPage() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const redirectTo = searchParams.get("redirect") || "/";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (user) {
      if (user.role === "ADMIN") navigate("/admin", { replace: true });
      else if (user.role === "PHOTOGRAPHER") navigate("/photographer", { replace: true });
      else navigate("/tai-khoan", { replace: true });
    }
  }, [user, navigate]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await axiosClient.post("/api/auth/login", { email, password });
      if (res.data?.success && res.data.token) {
        login(res.data.token, res.data.user);
        if (res.data.user.role === "ADMIN") {
          navigate("/admin", { replace: true });
        } else if (res.data.user.role === "PHOTOGRAPHER") {
          navigate("/photographer", { replace: true });
        } else {
          navigate(redirectTo, { replace: true });
        }
      }
    } catch (err) {
      setError(err?.response?.data?.error || "Đăng nhập thất bại. Vui lòng thử lại.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[calc(100vh-80px)] bg-[#F4F1EA] flex items-center py-12 lg:py-16">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 w-full">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-stretch">
          {/* Cột trái: Ảnh chân dung Editorial */}
          <div className="hidden lg:flex lg:col-span-6 relative rounded-2xl overflow-hidden border border-[#DDD8CC] bg-[#3E5C3B] min-h-[560px]">
            <img
              src="https://images.unsplash.com/photo-1524504388940-b1c1722653e1?auto=format&fit=crop&w=900&q=85"
              alt="Chân dung ánh sáng tự nhiên tại Bơ Studio"
              className="absolute inset-0 w-full h-full object-cover object-top"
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
                  Theo Dõi Lịch Chụp &amp; Duyệt Ảnh Trực Tuyến Mọi Lúc
                </h2>
                <div className="space-y-2.5 text-xs text-[#FAF9F5]/90">
                  <div className="flex items-center gap-2.5">
                    <Clock className="w-4 h-4 text-[#E07A5F] shrink-0" />
                    <span>Quản lý lịch hẹn, đổi lịch và nhận thông báo thời gian thực</span>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <ImageIcon className="w-4 h-4 text-[#E07A5F] shrink-0" />
                    <span>Chọn ảnh chỉnh sửa và so sánh song song Trước / Sau tại nhà</span>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <ShieldCheck className="w-4 h-4 text-[#E07A5F] shrink-0" />
                    <span>Kho ảnh gốc độ phân giải cao bảo mật riêng tư cho từng khách hàng</span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Cột phải: Form Đăng nhập */}
          <div className="lg:col-span-6 bg-white rounded-2xl p-8 sm:p-10 lg:p-12 border border-[#DDD8CC] flex flex-col justify-center">
            <div className="max-w-md w-full mx-auto space-y-6">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#3E5C3B] mb-2">
                  Cổng Thành Viên
                </p>
                <h1
                  className="text-3xl sm:text-4xl font-bold text-[#1E231D]"
                  style={{ fontFamily: "'Playfair Display', serif" }}
                >
                  Đăng Nhập
                </h1>
                <p className="text-sm text-[#4F564D] mt-1.5">
                  Chào mừng bạn quay lại với Bơ Studio.
                </p>
              </div>

              {error && (
                <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-medium flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-[#1E231D] mb-1.5">Email *</label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="khachhang@gmail.com"
                    className="w-full px-4 py-3 rounded-xl border border-[#DDD8CC] bg-[#FAF9F5] focus:bg-white text-sm focus:outline-none focus:border-[#8B9E7B] transition-colors"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#1E231D] mb-1.5">Mật khẩu *</label>
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Nhập mật khẩu của bạn"
                    className="w-full px-4 py-3 rounded-xl border border-[#DDD8CC] bg-[#FAF9F5] focus:bg-white text-sm focus:outline-none focus:border-[#8B9E7B] transition-colors"
                  />
                </div>
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-3.5 rounded-full bg-[#E07A5F] hover:bg-[#C8644A] active:scale-[0.98] disabled:opacity-50 text-white font-semibold text-sm shadow-sm transition-all cursor-pointer"
                >
                  {loading ? "Đang đăng nhập..." : "Đăng nhập"}
                </button>
              </form>

              <GoogleAuthButton redirectTo={redirectTo} text="signin_with" onError={setError} />

              <p className="text-center text-xs text-[#4F564D] pt-2">
                Chưa có tài khoản?{" "}
                <Link to="/dang-ky" className="text-[#3E5C3B] font-bold hover:underline">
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
