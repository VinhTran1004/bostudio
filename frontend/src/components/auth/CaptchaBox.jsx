/**
 * @file frontend/src/components/auth/CaptchaBox.jsx
 * @description Khung hiển thị mã xác nhận SVG tự sinh từ Backend (an toàn XSS qua data URI img, hỗ trợ đổi mã 1 chạm).
 */

import { useEffect, useState, useCallback } from "react";
import { RefreshCw, ShieldCheck } from "lucide-react";
import axiosClient from "../../api/axiosClient";

export default function CaptchaBox({ value = "", onChange, refreshSignal = 0, label = "Mã xác nhận *" }) {
  const [captchaId, setCaptchaId] = useState("");
  const [svg, setSvg] = useState("");
  const [loading, setLoading] = useState(false);

  const loadCaptcha = useCallback(async () => {
    setLoading(true);
    try {
      const res = await axiosClient.get("/api/auth/captcha");
      const nextId = res.data?.captchaId || "";
      setCaptchaId(nextId);
      setSvg(res.data?.svg || "");
      onChange?.({ captchaId: nextId, captchaAnswer: "" });
    } catch {
      setSvg("");
    } finally {
      setLoading(false);
    }
  }, [onChange]);

  useEffect(() => {
    loadCaptcha();
  }, [refreshSignal, loadCaptcha]);

  const svgDataUri = svg ? `data:image/svg+xml;utf8,${encodeURIComponent(svg)}` : "";

  return (
    <div className="p-3.5 rounded-xl bg-[#FAF9F5] border border-[#DDD8CC] space-y-2.5 animate-fade-in">
      <div className="flex items-center justify-between gap-2">
        <label className="text-xs font-semibold text-[#1E231D] inline-flex items-center gap-1.5">
          <ShieldCheck className="w-3.5 h-3.5 text-[#3E5C3B]" />
          <span>{label}</span>
        </label>
        <button
          type="button"
          onClick={loadCaptcha}
          disabled={loading}
          className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#3E5C3B] hover:text-[#E07A5F] disabled:opacity-50 cursor-pointer transition-colors"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
          <span>Đổi mã khác</span>
        </button>
      </div>

      <div className="flex items-center gap-2.5">
        <div className="w-[152px] h-[48px] rounded-xl border border-[#DDD8CC] bg-white overflow-hidden flex items-center justify-center shrink-0">
          {svgDataUri ? (
            <img
              src={svgDataUri}
              alt="Mã xác nhận bảo mật"
              className="w-full h-full object-contain select-none pointer-events-none"
              draggable={false}
            />
          ) : (
            <span className="text-[11px] text-[#8C9488]">Đang tải...</span>
          )}
        </div>

        <input
          type="text"
          required
          maxLength={6}
          autoComplete="off"
          value={value}
          onChange={(e) =>
            onChange?.({
              captchaId,
              captchaAnswer: e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""),
            })
          }
          placeholder="Nhập 5 ký tự"
          className="flex-1 min-w-0 px-3.5 py-2.5 rounded-xl border border-[#DDD8CC] bg-white text-sm font-mono font-bold tracking-[0.2em] uppercase focus:outline-none focus:border-[#8B9E7B] transition-colors"
        />
      </div>
    </div>
  );
}
