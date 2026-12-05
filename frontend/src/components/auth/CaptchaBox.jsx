/**
 * @file frontend/src/components/auth/CaptchaBox.jsx
 * @description Khung hiển thị mã xác nhận SVG tự sinh từ Backend (an toàn XSS qua data URI img, hỗ trợ đổi mã 1 chạm).
 */

import { useEffect, useState, useCallback, useId } from "react";
import { RefreshCw, ShieldCheck } from "lucide-react";
import axiosClient from "../../api/axiosClient";

export default function CaptchaBox({
  value = "",
  onChange,
  refreshSignal = 0,
  label = "Mã xác nhận *",
  error = "",
  inputId,
}) {
  const generatedId = useId();
  const fieldId = inputId || `captcha-input-${generatedId}`;
  const errorId = `${fieldId}-error`;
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
    <div
      className={`p-4 rounded-2xl bg-studio-cream-soft border space-y-3 animate-fade-in transition-colors ${
        error ? "border-red-400" : "border-studio-border"
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <label
          htmlFor={fieldId}
          className="text-xs font-semibold text-studio-text inline-flex items-center gap-1.5"
        >
          <ShieldCheck className="w-4 h-4 text-studio-dark shrink-0" aria-hidden="true" />
          <span>{label}</span>
        </label>
        <button
          type="button"
          onClick={loadCaptcha}
          disabled={loading}
          className="min-h-[36px] px-2.5 -mr-1.5 rounded-lg inline-flex items-center gap-1.5 text-xs font-semibold text-studio-dark hover:bg-studio-cream hover:text-studio-accent-dark disabled:opacity-50 cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-studio-dark"
        >
          <RefreshCw
            className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`}
            aria-hidden="true"
          />
          <span>Đổi mã khác</span>
        </button>
      </div>

      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
        <div className="w-full sm:w-[156px] h-[48px] rounded-xl border border-studio-border bg-studio-surface overflow-hidden flex items-center justify-center shrink-0">
          {svgDataUri ? (
            <img
              src={svgDataUri}
              alt="Mã xác nhận bảo mật"
              className="w-full h-full object-contain select-none pointer-events-none"
              draggable={false}
            />
          ) : (
            <span className="text-xs text-studio-muted">Đang tải mã...</span>
          )}
        </div>

        <input
          id={fieldId}
          type="text"
          required
          maxLength={6}
          autoComplete="off"
          aria-invalid={Boolean(error)}
          aria-describedby={error ? errorId : undefined}
          value={value}
          onChange={(e) =>
            onChange?.({
              captchaId,
              captchaAnswer: e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""),
            })
          }
          placeholder="Nhập 5 ký tự"
          className={`flex-1 min-w-0 min-h-[48px] px-3.5 py-2.5 rounded-xl border bg-studio-surface text-sm font-mono font-bold tracking-[0.2em] uppercase text-studio-text placeholder:text-studio-muted/70 placeholder:tracking-normal placeholder:font-sans placeholder:font-normal focus:outline-none focus-visible:ring-2 focus-visible:ring-studio-dark transition-colors ${
            error
              ? "border-red-500 focus:border-red-600"
              : "border-studio-border focus:border-studio-dark"
          }`}
        />
      </div>

      {error && (
        <p id={errorId} role="alert" className="text-xs font-medium text-red-700">
          {error}
        </p>
      )}
    </div>
  );
}
