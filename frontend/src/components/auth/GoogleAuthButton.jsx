import { useState, useRef, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { GoogleLogin } from "@react-oauth/google";
import { Loader2 } from "lucide-react";
import axiosClient from "../../api/axiosClient";
import { useAuth } from "../../context/AuthContext";

export default function GoogleAuthButton({ redirectTo = "/", text = "continue_with", onError }) {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const containerRef = useRef(null);
  const [btnWidth, setBtnWidth] = useState(300);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return undefined;
    const updateWidth = () => {
      const w = Math.floor(el.getBoundingClientRect().width);
      if (w > 0) setBtnWidth(Math.min(340, Math.max(220, w)));
    };
    updateWidth();
    if (typeof ResizeObserver === "undefined") return undefined;
    const ro = new ResizeObserver(updateWidth);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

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
    <div className="space-y-3.5">
      <div className="relative flex items-center justify-center">
        <div className="border-t border-studio-border w-full" />
        <span className="bg-studio-surface px-3.5 text-xs font-medium text-studio-muted whitespace-nowrap">
          hoặc tiếp tục bằng
        </span>
        <div className="border-t border-studio-border w-full" />
      </div>

      <div
        ref={containerRef}
        className={`w-full min-h-[44px] flex justify-center overflow-hidden ${
          loading ? "opacity-60 pointer-events-none" : ""
        }`}
      >
        <GoogleLogin
          onSuccess={handleSuccess}
          onError={() => onError?.("Không thể kết nối tới tài khoản Google. Vui lòng thử lại.")}
          text={text}
          shape="pill"
          size="large"
          width={String(btnWidth)}
          locale="vi"
        />
      </div>

      {loading && (
        <p
          role="status"
          aria-live="polite"
          className="inline-flex w-full items-center justify-center gap-2 text-xs text-studio-dark font-medium"
        >
          <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
          <span>Đang xác thực tài khoản Google...</span>
        </p>
      )}
    </div>
  );
}
