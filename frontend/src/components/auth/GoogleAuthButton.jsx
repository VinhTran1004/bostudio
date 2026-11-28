import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { GoogleLogin } from "@react-oauth/google";
import axiosClient from "../../api/axiosClient";
import { useAuth } from "../../context/AuthContext";

export default function GoogleAuthButton({ redirectTo = "/", text = "continue_with", onError }) {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);

  const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID;
  if (!clientId) {
    return null;
  }

  const handleSuccess = async (credentialResponse) => {
    const credential = credentialResponse?.credential;
    if (!credential) {
      onError?.("Không nhận được mã xác thực từ Google.");
      return;
    }

    setLoading(true);
    onError?.("");
    try {
      const res = await axiosClient.post("/api/auth/google", { credential });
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
      onError?.(err?.response?.data?.error || "Đăng nhập bằng Google thất bại. Vui lòng thử lại.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-3">
      <div className="relative flex items-center justify-center">
        <div className="border-t border-[#DDD8CC] w-full" />
        <span className="bg-white px-3 text-xs text-[#8C9488] whitespace-nowrap">hoặc</span>
        <div className="border-t border-[#DDD8CC] w-full" />
      </div>

      <div className={`flex justify-center ${loading ? "opacity-60 pointer-events-none" : ""}`}>
        <GoogleLogin
          onSuccess={handleSuccess}
          onError={() => onError?.("Không thể kết nối tới tài khoản Google. Vui lòng thử lại.")}
          text={text}
          shape="pill"
          size="large"
          width="340"
          locale="vi"
        />
      </div>

      {loading && (
        <p className="text-center text-xs text-[#3E5C3B] font-medium">
          Đang xác thực tài khoản Google...
        </p>
      )}
    </div>
  );
}
